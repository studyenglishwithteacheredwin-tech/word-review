// HOT TILES: hear a word, run to its picture, the other tiles drop into the lava. One child, nobody to follow.
import { THREE, world, fit, Hero, tickStage, clearStage, burst, pop, shakeBy, wordPicture, wordLabel } from './stage.js';
import { WORDS, LEVEL, lineText, apart, short } from './data.js';
import { clock, rnd, pick, shuffle, say, sfx, music, input, save } from './core.js';
import { ui } from './ui.js';

const R = 1.27, COL = ['#29b6f6', '#ab63f5', '#ff7043', '#26c281', '#ffb300'], LAVA = ['#ff5a00', '#ffd000', '#ff2a00'];
// Rows of tiles: a wide floor, and a narrow one for a phone held upright.
const floor = rows => rows.flatMap((n, r) => Array.from({ length: n }, (_, i) => [Math.sqrt(3) * R * (i - (n - 1) / 2), 1.5 * R * (r - (rows.length - 1) / 2)]));
const WIDE = floor([4, 5, 4]), TALL = floor([3, 2, 3, 2, 3]);
const PACE = { easy: 1.45, normal: 1.08, fast: .8 };
const bodyG = new THREE.CylinderGeometry(R * .965, R * .9, .55, 6), topG = new THREE.CylinderGeometry(R * .86, R * .9, .06, 6), picG = new THREE.PlaneGeometry(1.6, 1.78); picG.rotateX(-Math.PI / 2);
const labels = {};
const label = t => labels[t] ||= wordLabel(t);

export function makeTiles(who) {
  clearStage(); const h = new Hero(who, 0), heroes = [h], used = [], back = []; let phase = 'idle', target = () => false, now = 0, left = 0, total = 1, streak = 0;
  const pics = {}; const pic = i => pics[i] ||= wordPicture(i);
  const tall = innerWidth < 700 && innerHeight > innerWidth * 1.3, tiles = (tall ? TALL : WIDE).map(([x, z], i) => {
    const g = new THREE.Group(), body = new THREE.Mesh(bodyG, new THREE.MeshStandardMaterial({ color: COL[i % 5], roughness: .45 })), top = new THREE.Mesh(topG, new THREE.MeshStandardMaterial({ color: '#fff8ea', roughness: .6 })), p = new THREE.Mesh(picG, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    body.position.y = -.31; top.position.y = -.03; p.position.y = .012; p.visible = false; g.add(body, top, p); g.position.set(x, 0, z); world.add(g); return { x, z, g, p, body, top, y: 0, up: true, word: null, drop: 0, wob: 0 };
  });
  if (tall) fit(R * 2.72, 178, 96, 1.9, R * 3.7); else fit(R * 4.4, innerHeight < 480 ? 74 : 128, 14, 1.9, R * 2.4);
  const at = (x, z) => { let b = null, d = 9; for (const t of tiles) { const e = Math.hypot(t.x - x, t.z - z); if (e < d) { d = e; b = t; } } return d < R * 1.02 ? b : null; };
  const face = (mode) => tiles.forEach(t => { t.p.visible = !!t.word; if (t.word) t.p.material.map = mode === 'words' ? label(t.word.text) : mode === 'hide' ? label('?') : pic(t.word.i); t.p.material.needsUpdate = true; });

  // What each round asks for. New twists come one at a time.
  const rounds = n => { const k = LEVEL.kinds[n]; return k === 'gap' && !WORDS.some(w => w.ex) ? 'look' : k; };
  function deal(kind, n) {
    const base = ['read', 'look', 'gap'].includes(kind) ? short(WORDS, 9, 7) : WORDS, gaps = base.filter(w => w.ex), can = kind === 'gap' ? (gaps.length ? gaps : WORDS.filter(w => w.ex)) : base, fresh = can.filter(w => !used.includes(w)), due = back.findIndex(b => b.at <= n && can.includes(b.w)), w = due >= 0 ? back.splice(due, 1)[0].w : pick(fresh.length ? fresh : can); used.push(w);
    const others = shuffle(apart(w, base, 5)).slice(0, kind === 'memory' ? 5 : 7), c = kind === 'dont' ? 6 : kind === 'memory' ? 3 : LEVEL.copies[n] ?? 1, list = Array(c).fill(w);
    while (list.length < tiles.length) list.push(others[list.length % others.length]);
    const ok = kind === 'dont' ? x => x !== w : x => x === w; shuffle(list).forEach((x, i) => { tiles[i].word = x; });
    // Standing still is never the answer.
    const here = at(h.x, h.z), other = pick(tiles.filter(t => !ok(t.word))); if (here && ok(here.word)) [here.word, other.word] = [other.word, here.word];
    return { ok, w };
  }
  async function play() {
    ui.hud(heroes, 'hearts'); music.play('tiles'); ui.captain('shout', lineText('x:i_tiles')); await clock.wait(say('x:i_tiles') + .3); await ui.countdown();
    for (let n = 0; n < LEVEL.kinds.length; n++) {
      const kind = rounds(n), d = deal(kind, n), pace = PACE[save.speed] * LEVEL.pace, text = kind === 'read' || kind === 'look' || kind === 'gap', word = 'w:' + d.w.i; music.rate = 1 + n * .025;
      face(text ? 'words' : 'pics'); tiles.forEach(t => { t.top.material.color.set('#fff8ea'); }); target = () => false;
      if (kind === 'memory') { ui.captain('sneaky', lineText('x:remember')); const s = say('x:remember'); await clock.wait(Math.max(s, 3.4 * pace)); face('hide'); sfx.boing(); await clock.wait(.35); }
      if (text) { ui.captain('point', lineText('x:' + kind)); await clock.wait(say('x:' + kind) + .15); }
      phase = 'run'; target = t => d.ok(t.word);
      // look: the captain shows a picture. gap: a sentence with a hole. The others: the captain says the word.
      let v = 1.4; if (kind === 'look') ui.captainShows('point', d.w); else if (kind === 'gap') { v = 4; ui.captain('point', d.w.ex.replace(/\[[^\]]+\]/, '_____')); } else { const keys = kind === 'dont' ? ['x:dont', word] : [word]; ui.captain(kind === 'dont' ? 'angry' : 'point', save.words && kind !== 'read' ? (kind === 'dont' ? `Don't stand on: ${d.w.text}` : d.w.text) : '👂', keys); v = say(...keys); }
      total = left = v * .75 + Math.max(2.1, 5.2 - n * .31) * pace; let beat = 4;
      while (left > 0) { await clock.wait(.05); left -= .05; ui.timer(left / total); if (left < beat * .5 && beat > 0) { beat--; sfx.tick(); } }
      ui.timer(0); phase = 'drop'; sfx.crumble(); shakeBy(.3); if (kind === 'memory' || text) face('pics'); if (text) { ui.captain('point', d.w.text, [word]); say(word); }
      tiles.forEach(t => { if (d.ok(t.word)) t.top.material.color.set('#c8ff9a'); else { t.up = false; t.drop = rnd(0, .3); } });
      await clock.wait(text ? 2.1 : 1.6); phase = 'idle';
      if (h.state === 'ok') {
        h.score++; h.right++; h.show('jump', 1); pop(h.x, 2, h.z, 'Yes!', 'good'); sfx.good(); if (kind !== 'dont') ui.sticker(d.w); ui.captain('thumb', lineText('x:great')); await clock.wait(say('x:great') + .3);
        if (++streak % 3 === 0 && h.hearts < 3) { h.hearts++; pop(h.x, 2.4, h.z, '+1 ♥', 'huge'); sfx.power(); ui.score(heroes); await clock.wait(.6); }
      } else {   // look and listen once more; the word comes back two rounds later
        streak = 0; ui.missed(d.w); back.push({ w: d.w, at: n + 2 }); await clock.wait(.4); ui.captainShows('point', d.w, true); await clock.wait((kind === 'dont' ? say('w:' + d.w.i) : say('x:this', 'w:' + d.w.i)) + 1.1);
      }
      if (h.hearts <= 0) { ui.captain('laugh', lineText('x:bye')); await clock.wait(say('x:bye') + .3); break; }
      tiles.forEach(t => { if (!t.up) { t.up = true; t.y = -7; } }); face('none'); tiles.forEach(t => { t.p.visible = false; }); sfx.boing(); await clock.wait(.55);
      if (h.state === 'wait') { h.state = 'ok'; h.x = h.z = 0; h.y = 7; h.vx = h.vy = h.vz = 0; h.drop = true; h.show('jump', .6); } if (n === 5 || n === 9) { ui.captain('laugh', lineText('x:faster')); await clock.wait(say('x:faster')); } await clock.wait(.6);
    }
    return { right: h.right, total: LEVEL.kinds.length };
  }
  function update(dt) {
    now += dt;
    for (const t of tiles) {
      if (!t.up) { t.drop -= dt; if (t.drop < 0) { t.y -= (4 - t.y * 3) * dt; t.g.rotation.z += dt * .7 * (t.x > 0 ? 1 : -1); } } else { t.y += (0 - t.y) * Math.min(1, dt * 9); t.g.rotation.z *= .8; }
      const wob = phase === 'run' && left < 1.1 ? Math.sin(now * 45 + t.x * 9) * .035 : 0; t.g.position.y = t.y + wob; t.g.visible = t.y > -9;
    }
    if (h.state === 'fall') {
      h.vy -= 22 * dt; h.y += h.vy * dt; h.x += h.vx * dt; h.z += h.vz * dt;
      if (h.y < -5) { burst(h.x, -2.5, h.z, LAVA, 22, 4, 11, .3); sfx.lava(); h.hearts--; h.state = 'wait'; h.y = -20; pop(h.x, 1, h.z, 'Hot! Hot!', 'bad'); }
    } else if (h.state === 'ok') {
      const i = input.read(0), ox = h.x, oz = h.z; h.move(i.x, i.y, dt, 5.6, 11);
      if (h.drop) { h.vy -= 26 * dt; h.y += h.vy * dt; if (h.y <= 0) { h.y = 0; h.drop = false; h.squash = .3; burst(h.x, .1, h.z, ['#fff'], 6, 3, 2, .14); } }
      const solid = t => t && (t.up || t.drop > 0);
      if (!solid(at(h.x, h.z))) { if (!solid(at(ox, oz))) h.fall(); else { const a = at(h.x, oz), b = at(ox, h.z); if (a && a.up) h.z = oz; else if (b && b.up) h.x = ox; else { h.x = ox; h.z = oz; } h.vx *= .5; h.vz *= .5; } }
    }
    tickStage(dt, heroes); ui.score(heroes);
  }
  return { play, update, end() { h.remove(); tiles.forEach(t => { world.remove(t.g); t.body.material.dispose(); t.top.material.dispose(); t.p.material.dispose(); }); Object.values(pics).forEach(p => p.dispose()); }, heroes, peek: () => ({ phase, left, good: tiles.filter(t => target(t)).map(t => [t.x, t.z]) }) };
}
