// HOT TILES: hear a word, run to its picture, the other tiles drop into the lava.
import { THREE, world, fit, Hero, shove, tickStage, clearStage, burst, pop, shakeBy, wordPicture, wordLabel } from './stage.js';
import { WORDS, LEVEL, lineText, apart, short } from './data.js';
import { clock, rnd, pick, shuffle, say, sfx, music, input, save } from './core.js';
import { ui } from './ui.js';

const R = 1.27, COL = ['#29b6f6', '#ab63f5', '#ff7043', '#26c281', '#ffb300'], LAVA = ['#ff5a00', '#ffd000', '#ff2a00'];
const WIDE = []; for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2) WIDE.push([Math.sqrt(3) * R * (q + r / 2), 1.5 * R * r]);
// A phone held upright gets a narrower floor with bigger tiles: rows of 4, 3, 4, 3, 4.
const TALL = [4, 3, 4, 3, 4].flatMap((n, r) => Array.from({ length: n }, (_, i) => [Math.sqrt(3) * R * (i - (n - 1) / 2), 1.5 * R * (r - 2)]));
const PACE = { easy: 1.45, normal: 1.08, fast: .8 }, SLIP = { easy: .34, normal: .2, fast: .1 };
const bodyG = new THREE.CylinderGeometry(R * .965, R * .9, .55, 6), topG = new THREE.CylinderGeometry(R * .86, R * .9, .06, 6), picG = new THREE.PlaneGeometry(1.6, 1.78); picG.rotateX(-Math.PI / 2);
const labels = {};
const label = t => labels[t] ||= wordLabel(t);

export function makeTiles(players) {
  clearStage(); const heroes = players.map(p => new Hero(p.hero, p.human)); let over = false, phase = 'idle', target = () => false, now = 0, order = 99, first = null, left = 0, total = 1; const used = [];
  const pics = {}; const pic = i => pics[i] ||= wordPicture(i);
  const tall = innerWidth < 700 && innerHeight > innerWidth * 1.3, tiles = (tall ? TALL : WIDE).map(([x, z], i) => {
    const g = new THREE.Group(), body = new THREE.Mesh(bodyG, new THREE.MeshStandardMaterial({ color: COL[i % 5], roughness: .45 })), top = new THREE.Mesh(topG, new THREE.MeshStandardMaterial({ color: '#fff8ea', roughness: .6 })), p = new THREE.Mesh(picG, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    body.position.y = -.31; top.position.y = -.03; p.position.y = .012; p.visible = false; g.add(body, top, p); g.position.set(x, 0, z); world.add(g); return { x, z, g, p, body, top, y: 0, up: true, word: null, drop: 0, wob: 0 };
  });
  fit(R * (tall ? 3.62 : 4.35), innerHeight < 480 ? 74 : innerWidth < 700 ? 178 : 128, input.n > 1 ? 62 : 14);
  const spots = [[-2.2, 0], [2.2, 0], [0, -1.9], [0, 1.9]]; heroes.forEach((h, i) => { [h.x, h.z] = spots[i]; });
  const at = (x, z) => { let b = null, d = 9; for (const t of tiles) { const e = Math.hypot(t.x - x, t.z - z); if (e < d) { d = e; b = t; } } return d < R * 1.02 ? b : null; };
  const face = (mode) => tiles.forEach(t => { t.p.visible = !!t.word; if (t.word) t.p.material.map = mode === 'words' ? label(t.word.text) : mode === 'hide' ? label('?') : pic(t.word.i); t.p.material.needsUpdate = true; });
  const alive = () => heroes.filter(h => h.state !== 'gone' && h.hearts > 0);

  // What each round asks for. New twists come one at a time.
  const rounds = n => { const k = LEVEL.kinds[n]; return k === 'gap' && !WORDS.some(w => w.ex) ? 'look' : k; };
  function deal(kind, n) {
    const base = ['read', 'look', 'gap'].includes(kind) ? short(WORDS, 9, 7) : WORDS, gaps = base.filter(w => w.ex), can = kind === 'gap' ? (gaps.length ? gaps : WORDS.filter(w => w.ex)) : base, fresh = can.filter(w => !used.includes(w)), w = pick(fresh.length ? fresh : can); used.push(w);
    const others = shuffle(apart(w, base, 5)).slice(0, kind === 'memory' ? 5 : 7), c = kind === 'dont' ? 8 : kind === 'memory' ? 3 : LEVEL.copies[n] ?? 1, list = Array(c).fill(w);
    while (list.length < tiles.length) list.push(others[list.length % others.length]);
    shuffle(list).forEach((x, i) => { tiles[i].word = x; }); return { ok: kind === 'dont' ? x => x !== w : x => x === w, w };
  }
  async function play() {
    ui.hud(heroes, 'hearts'); music.play('tiles'); ui.captain('shout', lineText('x:i_tiles')); await clock.wait(say('x:i_tiles') + .3); await ui.countdown();
    for (let n = 0; n < LEVEL.kinds.length && !over; n++) {
      const kind = rounds(n), d = deal(kind, n), pace = PACE[save.speed] * LEVEL.pace, text = kind === 'read' || kind === 'look' || kind === 'gap', word = 'w:' + d.w.i; music.rate = 1 + n * .025;
      face(text ? 'words' : 'pics'); tiles.forEach(t => { t.top.material.color.set('#fff8ea'); }); target = () => false; first = null;
      if (kind === 'memory') { ui.captain('sneaky', lineText('x:remember')); const s = say('x:remember'); await clock.wait(Math.max(s, 3.4 * pace)); face('hide'); sfx.boing(); await clock.wait(.35); }
      if (text) { ui.captain('point', lineText('x:' + kind)); await clock.wait(say('x:' + kind) + .15); }
      phase = 'run'; target = t => d.ok(t.word); heroes.forEach(h => { h.think = rnd(.35, .95) * pace + (kind === 'gap' ? 1.6 : 0); h.goal = null; });
      // look: the captain shows a picture. gap: a sentence with a hole. The others: the captain says the word.
      let v = 1.4; if (kind === 'look') ui.captainShows('point', d.w); else if (kind === 'gap') { v = 4; ui.captain('point', d.w.ex.replace(/\[[^\]]+\]/, '_____')); } else { const keys = kind === 'dont' ? ['x:dont', word] : [word]; ui.captain(kind === 'dont' ? 'angry' : 'point', save.words && kind !== 'read' ? (kind === 'dont' ? `Don't stand on: ${d.w.text}` : d.w.text) : '👂', keys); v = say(...keys); }
      total = left = v * .75 + Math.max(2.1, 5.2 - n * .31) * pace; let beat = 4;
      while (left > 0) { await clock.wait(.05); left -= .05; ui.timer(left / total); if (left < beat * .5 && beat > 0) { beat--; sfx.tick(); } }
      ui.timer(0); phase = 'drop'; sfx.crumble(); shakeBy(.3); if (kind === 'memory' || text) face('pics'); if (text) { ui.captain('point', d.w.text, [word]); say(word); }
      tiles.forEach(t => { if (d.ok(t.word)) t.top.material.color.set('#c8ff9a'); else { t.up = false; t.drop = rnd(0, .3); } });
      await clock.wait(2.1); phase = 'idle'; const safe = alive().filter(h => h.state === 'ok');
      safe.forEach(h => { h.score++; h.right++; h.show('jump', 1); pop(h.x, 2, h.z, h === first ? 'First! +2' : '+1', 'good'); if (h === first) h.score++; if (h.human >= 0 && kind !== 'dont') ui.sticker(d.w); }); if (safe.length) sfx.good();
      heroes.filter(h => h.human >= 0 && h.state !== 'ok' && h.hearts >= 0 && h.justFell).forEach(() => ui.missed(d.w)); heroes.forEach(h => { h.justFell = false; });
      ui.captain(safe.length ? 'thumb' : 'laugh', safe.length ? lineText('x:' + (safe.length === alive().length ? 'great' : 'good')) : lineText('x:ohno')); if (safe.length) say(safe.length === alive().length ? 'x:great' : 'x:good'); else say('x:ohno');
      await clock.wait(.9); const live = alive(), humans = live.filter(h => h.human >= 0); if (live.length <= 1 || !humans.length) break;
      tiles.forEach(t => { if (!t.up) { t.up = true; t.y = -7; } }); face('none'); tiles.forEach(t => { t.p.visible = false; }); sfx.boing(); await clock.wait(.55);
      heroes.forEach((h, i) => { if (h.state === 'wait') { h.state = 'ok'; [h.x, h.z] = spots[i]; h.y = 7; h.vy = 0; h.vx = h.vz = 0; h.drop = true; h.show('jump', .6); } }); if (n === 5 || n === 9) { ui.captain('laugh', lineText('x:faster')); await clock.wait(say('x:faster')); } await clock.wait(.6);
    }
    over = true; return heroes.map(h => ({ who: h.who, human: h.human, key: (h.hearts > 0 ? 1e6 + h.hearts * 1e4 : (h.outAt || 0) * 1e3) + h.score, score: h.score, hearts: Math.max(0, h.hearts) }));
  }
  function brain(h, dt) {
    if (phase === 'run') {
      h.think -= dt; if (h.think > 0) return [0, 0];
      if (!h.goal) { const good = tiles.filter(t => target(t)), slip = Math.random() < SLIP[save.speed] * LEVEL.cpu, list = slip ? tiles : good; h.goal = list.reduce((a, b) => Math.hypot(b.x - h.x, b.z - h.z) + rnd(0, 1.5) < Math.hypot(a.x - h.x, a.z - h.z) ? b : a, pick(list)); h.gx = rnd(-.45, .45); h.gz = rnd(-.45, .45); if (slip && Math.random() < .45) h.fix = rnd(.8, 1.7); }
      if (h.fix && (h.fix -= dt) <= 0) { h.fix = 0; h.goal = pick(tiles.filter(t => target(t))); }
      const dx = h.goal.x + h.gx - h.x, dz = h.goal.z + h.gz - h.z, l = Math.hypot(dx, dz); if (l < .18) { if (Math.random() < dt * .35) { const o = heroes.find(o => o !== h && o.state === 'ok' && Math.hypot(o.x - h.x, o.z - h.z) < 1.3); if (o) { h.dx = o.x - h.x; h.dz = o.z - h.z; h.tryDash(); } } return [0, 0]; } return [dx / Math.max(l, .5), dz / Math.max(l, .5)];
    }
    if (phase === 'idle') { h.wait = (h.wait || 0) - dt; if (h.wait < 0) { h.wait = rnd(.5, 1.6); h.wx = rnd(-1, 1) - h.x * .25; h.wz = rnd(-1, 1) - h.z * .25; } return Math.random() < .999 ? [h.wx * .5 || 0, h.wz * .5 || 0] : [0, 0]; } return [0, 0];
  }
  function update(dt) {
    now += dt;
    for (const t of tiles) {
      if (!t.up) { t.drop -= dt; if (t.drop < 0) { t.y -= (4 - t.y * 3) * dt; t.g.rotation.z += dt * .7 * (t.x > 0 ? 1 : -1); } } else { t.y += (0 - t.y) * Math.min(1, dt * 9); t.g.rotation.z *= .8; }
      const wob = phase === 'run' && left < 1.1 ? Math.sin(now * 45 + t.x * 9) * .035 : 0; t.g.position.y = t.y + wob; t.g.visible = t.y > -9;
    }
    for (const h of heroes) {
      if (h.state === 'gone' || h.state === 'wait') continue;
      if (h.state === 'fall') { h.vy -= 22 * dt; h.y += h.vy * dt; h.x += h.vx * dt; h.z += h.vz * dt; if (h.y < -5) { burst(h.x, -2.5, h.z, LAVA, 22, 4, 11, .3); sfx.lava(); h.hearts--; h.justFell = true; if (h.hearts <= 0) { h.outAt = now; h.state = 'gone'; h.y = -20; pop(h.x, 1, h.z, 'Out!', 'bad'); say('x:bye'); } else { h.state = 'wait'; h.y = -20; pop(h.x, 1, h.z, 'Hot! Hot!', 'bad'); } ui.score(heroes); } continue; }
      const i = h.human >= 0 ? input.read(h.human) : null, [mx, mz] = i ? [i.x, i.y] : brain(h, dt); if (i?.bump) h.tryDash(); const ox = h.x, oz = h.z; h.move(mx, mz, dt, 5.6, 11);
      if (h.drop) { h.vy -= 26 * dt; h.y += h.vy * dt; if (h.y <= 0) { h.y = 0; h.drop = false; h.squash = .3; burst(h.x, .1, h.z, ['#fff'], 6, 3, 2, .14); } }
      const t = at(h.x, h.z), solid = t && (t.up || t.drop > 0);
      if (!solid) { const old = at(ox, oz), was = old && (old.up || old.drop > 0); if (h.knock > 0 || !was) h.fall(); else { const a = at(h.x, oz), b = at(ox, h.z); if (a && a.up) h.z = oz; else if (b && b.up) h.x = ox; else { h.x = ox; h.z = oz; } h.vx *= .5; h.vz *= .5; } }
      else if (phase === 'run' && !first && target(t) && h.goal !== null) first = h;
      else if (phase === 'run' && !first && h.human >= 0 && target(t)) first = h;
    }
    shove(heroes, 1.05, now, (hit) => { hit.squash = .2; }); tickStage(dt, heroes); ui.score(heroes);
  }
  return { play, update, end() { heroes.forEach(h => h.remove()); tiles.forEach(t => { world.remove(t.g); t.body.material.dispose(); t.top.material.dispose(); t.p.material.dispose(); }); Object.values(pics).forEach(p => p.dispose()); }, heroes, peek: () => ({ phase, left, good: tiles.filter(t => target(t)).map(t => [t.x, t.z]) }) };
}
