// BUMPER BASH: grab the word you hear and grow. One computer player, the bumper, tries to push you into the sea.
// The bumper never goes for a picture, so there is nobody to copy.
import { THREE, world, fit, Hero, shove, tickStage, clearStage, burst, pop, shakeBy, wordPicture, wordLabel, canvasTex } from './stage.js';
import { WORDS, HEROES, LEVEL, lineText, near } from './data.js';
import { clock, rnd, pick, shuffle, say, sfx, music, input, save, clamp } from './core.js';
import { ui } from './ui.js';

const SEA = ['#fff', '#7fe9ff', '#19b7d8'], REST = { easy: 5, normal: 3.5, fast: 2.2 };
const POWERS = [['BIG!', '#ff7a1a'], ['FAST!', '#ffd21a'], ['STOP!', '#39b8ff']];
const bubble = canvasTex(256, 256, g => { let r = g.createRadialGradient(128, 128, 70, 128, 128, 124); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(.82, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,.95)'); g.fillStyle = r; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(82, 66, 27, 14, -.7, 0, 7); g.fill(); });
const boxTex = canvasTex(128, 128, g => { g.fillStyle = '#ffcf24'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#ff7a1a'; g.lineWidth = 14; g.strokeRect(7, 7, 114, 114); g.fillStyle = '#fff'; g.font = '700 92px "Lilita One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#8a3b00'; g.strokeText('?', 64, 70); g.fillText('?', 64, 70); });

export function makeBump(who, foe) {
  // On a phone held upright: a smaller floor, with bigger and fewer pictures.
  const tall = innerWidth < 700 && innerHeight > innerWidth * 1.3, RAD = tall ? 5.2 : 6.1, BIG = tall ? 1.32 : 1.08;
  clearStage(); const me = new Hero(who, 0), bad = new Hero(foe, -1), heroes = [me, bad], junk = [], called = new Map(), late = []; let now = 0, live = false, left = 90, want = null, double = false, box = null, boxAt = 9, lastWord = null, wantAt = 0, clean = true, told = 0, total = 0, chase = 0, rest = 5, tx = 0, tz = 0;
  const add = m => { world.add(m); junk.push(m); return m; };
  const disc = (r, h, y, c) => { const m = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r * .97, h, 64), new THREE.MeshStandardMaterial({ color: c, roughness: .5 }))); m.position.y = y; return m; };
  disc(RAD + .18, .5, -.4, '#ff5a3c'); disc(RAD + .1, .12, -.1, '#fff'); disc(RAD * .94, .1, -.055, '#ffc93c');
  const floor = add(new THREE.Mesh(new THREE.CircleGeometry(RAD * .94, 64), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, g => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffd65c' : '#ffc22e'; g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 256, i * Math.PI / 8, (i + 1) * Math.PI / 8); g.fill(); } g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(256, 256, 62, 0, 7); g.fill(); g.strokeStyle = '#ff8b2b'; g.lineWidth = 9; g.stroke(); }) }))); floor.rotation.x = -Math.PI / 2;
  const boxM = add(new THREE.Mesh(new THREE.BoxGeometry(.95, .95, .95), new THREE.MeshBasicMaterial({ map: boxTex }))); boxM.visible = false;
  heroes.forEach((h, i) => { h.x = i ? 3 : -2; h.z = i ? -2 : 1; h.bub = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: bubble, color: HEROES[h.who].color, transparent: true, depthWrite: false }))); h.bub.renderOrder = 4; h.scoreFrom = 0; });
  fit(RAD + .35, innerHeight < 480 ? 74 : innerWidth < 700 ? 178 : 128, input.n > 1 ? 62 : 14, 2.2);
  const pics = {}, pic = (w, read) => pics[w.i + (read ? 'r' : '')] ||= read ? wordLabel(w.text) : wordPicture(w.i), plate = canvasTex(128, 128, g => { g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = '#1d1440'; g.stroke(); });
  const items = Array.from({ length: Math.min(tall ? 5 : 6, WORDS.length - 1) }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })), b = new THREE.Sprite(new THREE.SpriteMaterial({ map: plate, transparent: true, depthWrite: false })); add(b); add(s); b.renderOrder = 2; s.renderOrder = 2.5; return { s, b, word: null, x: 0, z: 0, in: 0 }; });
  // The next word: not on the floor already, and nothing on the floor that is easy to mix up with it.
  let words = shuffle(WORDS); const nextWord = () => { while (late.length) { const w = late.shift(); words = [w, ...words.filter(x => x !== w)]; } const on = items.map(i => i.word).filter(Boolean), free = words.filter(w => !on.includes(w)), w = free.find(w => !on.some(o => near(o, w))) || free[0] || words[0]; words = [...words.filter(x => x !== w), w]; return w; };
  function place(it, w) { it.word = w; it.in = 0; it.age = 0; it.s.material.map = pic(w, !w.label && w.text.split(' ').every(p => p.length <= 8) && Math.random() < LEVEL.read); it.s.material.needsUpdate = true; for (let k = 0; k < 40; k++) { const a = rnd(0, 6.28), r = Math.sqrt(rnd(.03, 1)) * (RAD - 1.1); it.x = Math.cos(a) * r; it.z = Math.sin(a) * r; if (items.every(o => o === it || !o.word || Math.hypot(o.x - it.x, o.z - it.z) > 2.4) && heroes.every(h => Math.hypot(h.x - it.x, h.z - it.z) > 2)) break; } }
  function call() {   // words not asked yet come first; missed ones count as not asked
    const c = shuffle(items.filter(i => i.word && i.word !== lastWord)).sort((a, b) => (called.get(a.word) || 0) - (called.get(b.word) || 0)); want = lastWord = c[0].word; called.set(want, (called.get(want) || 0) + 1); wantAt = now; clean = true; told = 0; total++; ask();
  }
  const ask = () => { ui.captain('point', save.words ? want.text : '👂', ['w:' + want.i]); return say('w:' + want.i); };
  const miss = () => { if (!clean) return; clean = false; ui.missed(want); called.set(want, 0); late.push(want); };
  const pts = n => n * (double ? 2 : 1);
  function grab(h, it) {
    if (it.word === want) {
      h.score += pts(3); if (clean) { h.right++; ui.sticker(want); } h.big = Math.min(1.7, h.big + .12); h.show('jump', .5); pop(h.x, 2.2, h.z, '+' + pts(3), 'good'); sfx.good(); burst(it.x, 1, it.z, ['#ffe14d', '#7dff6b', '#fff'], 16, 4, 6);
      const line = clean && now - wantAt < 2.4 ? 'x:wow' : 'x:good'; want = null; place(it, nextWord()); ui.captain('thumb', lineText(line)); clock.after(say(line) + .1, () => { if (live && !want) call(); });
    } else {   // name the picture they took, then ask again
      h.score = Math.max(0, h.score - 1); h.big = Math.max(.8, h.big - .15); h.stun = 1; h.show('fall', .8); pop(h.x, 2.2, h.z, it.word.text, 'bad'); sfx.bad(); const w = want; if (w) { miss(); clock.after(.9, () => { if (live && want === w) ask(); }); } place(it, nextWord());
    }
    ui.score(heroes);
  }
  function power(h) {
    const [name, c] = pick(POWERS); sfx.power(); pop(h.x, 2.6, h.z, name, 'huge'); burst(h.x, 1, h.z, [c, '#fff'], 24, 5, 7);
    if (name === 'BIG!') { h.big = Math.min(2.3, h.big + .75); clock.after(7, () => { h.big = Math.max(1, h.big - .75); }); } if (name === 'FAST!') h.fast = 6; if (name === 'STOP!') heroes.forEach(o => { if (o !== h) { o.freeze = 2.2; o.vx = o.vz = 0; } });
    box = null; boxM.visible = false; boxAt = now + rnd(9, 14);
  }
  async function play() {
    ui.hud(heroes, 'stars'); items.forEach(i => place(i, nextWord())); music.play('bump'); ui.captain('shout', lineText('x:i_bump')); await clock.wait(say('x:i_bump') + .3); await ui.countdown(); live = true; call(); let beat = 5;
    while (left > 0) { await clock.wait(.1); left -= .1; ui.timer(left / 90); if (!double && left <= 22) { double = true; music.rate = 1.22; ui.banner('Double points!'); ui.captain('laugh', lineText('x:frenzy')); say('x:frenzy'); want = null; clock.after(1.5, () => { if (live && !want) call(); }); } if (left < beat) { beat--; sfx.tick(); } }
    if (want && clean) total--;   // the last word was cut off by the clock
    live = false; ui.banner('Stop!'); sfx.win(); await clock.wait(1.6); return { right: me.right, total: Math.max(total, 6) };
  }
  // The bumper: rests, then comes for the child, slowly enough to dodge. Close up, it dashes once.
  function brain(h, dt) {
    if (!live) return [0, 0]; const dx = me.x - h.x, dz = me.z - h.z, l = Math.hypot(dx, dz) || 1;
    if (chase > 0 && me.state === 'ok') { chase -= dt; if (l < 1.7 + h.r) { h.dx = dx; h.dz = dz; h.tryDash(); chase = 0; rest = REST[save.speed]; } return [dx / l * .62, dz / l * .62]; }
    rest -= dt; if (rest < 0) { chase = 4; rest = REST[save.speed]; } const a = now * .35; return [(Math.cos(a) * RAD * .8 - h.x) * .3, (Math.sin(a) * RAD * .8 - h.z) * .3];
  }
  function update(dt) {
    now += dt; let wx = 0, wz = 0;
    for (const h of heroes) {
      if (h.state === 'fall') { h.vy -= 22 * dt; h.y += h.vy * dt; h.x += h.vx * dt; h.z += h.vz * dt; if (h.y < -3) { burst(h.x, -1, h.z, SEA, 26, 4, 11, .28); sfx.splash(); h.state = 'gone'; const by = h.lastHit; if (live && by && now - h.hitAt < 3) { by.score += pts(2); pop(by.x, 2.4, by.z, 'Bump! +' + pts(2), 'good'); by.show('clap', .8); ui.score(heroes); } h.big = Math.max(.9, h.big - .3); clock.after(h === bad ? 4 : 1.2, () => { h.state = 'ok'; h.x = rnd(-1, 1); h.z = rnd(-1, 1); h.y = 8; h.vx = h.vz = h.vy = 0; h.drop = true; h.lastHit = null; h.show('jump', .6); }); } continue; }
      if (h.state !== 'ok') continue;
      const i = h.human >= 0 ? input.read(h.human) : null, [mx, mz] = !live ? [0, 0] : i ? [i.x, i.y] : brain(h, dt); if (live && i?.bump) h.tryDash(); h.move(mx, mz, dt, 6.2 / Math.sqrt(h.size), 3.4); h.vx += tx * 2.2 * dt; h.vz += tz * 2.2 * dt;
      if (h.drop) { h.vy -= 26 * dt; h.y += h.vy * dt; if (h.y <= 0) { h.y = 0; h.drop = false; h.squash = .3; shakeBy(.08); burst(h.x, .1, h.z, ['#fff'], 8, 3, 2, .15); } }
      const d = Math.hypot(h.x, h.z); if (d > RAD + .1) { if (h.knock > 0) h.fall(); else { h.x *= (RAD + .1) / d; h.z *= (RAD + .1) / d; const out = (h.vx * h.x + h.vz * h.z) / d; if (out > 0) { h.vx -= h.x / d * out; h.vz -= h.z / d * out; } } } wx += h.x * h.mass; wz += h.z * h.mass;
      if (h === me && live && want && !h.drop && h.knock <= 0 && h.stun <= 0 && h.freeze <= 0) { for (const it of items) if (it.in > .6 && it.word && Math.hypot(it.x - h.x, it.z - h.z) < h.r + .42 * BIG) { grab(h, it); break; } if (box && Math.hypot(box.x - h.x, box.z - h.z) < h.r + .6) power(h); }
    }
    // The floor leans towards the heavy side.
    tx += (clamp(wx * .012, -.5, .5) - tx) * dt * 2; tz += (clamp(wz * .012, -.5, .5) - tz) * dt * 2; world.rotation.set(tz * .22, 0, -tx * .22);
    if (live && !box && now > boxAt) { box = { x: rnd(-3, 3), z: rnd(-3, 3) }; boxM.visible = true; sfx.boing(); } if (box) { boxM.position.set(box.x, .85 + Math.sin(now * 4) * .15, box.z); boxM.rotation.set(.3, now * 2, 0); }
    // No answer yet: say it again, then make the right picture jump.
    if (live && want && now - wantAt > [6, 11][told]) { told++; ask(); if (told === 2) miss(); }
    items.forEach((it, k) => { it.in = Math.min(1, it.in + dt * 2.2); const s = it.in * (told === 2 && it.word === want ? 1.2 + Math.sin(now * 9) * .2 : 1 + Math.sin(now * 3 + k) * .04), y = .85 * BIG + Math.sin(now * 2.4 + k) * .08; it.b.position.set(it.x, y, it.z); it.s.position.set(it.x, y, it.z); it.b.scale.setScalar(1.55 * BIG * s || .001); it.s.scale.setScalar(1.12 * BIG * s || .001); });
    shove(heroes, 1.35, now); tickStage(dt, heroes); heroes.forEach(h => { h.bub.visible = h.spr.visible; const s = 2.05 * h.size; h.bub.scale.set(s, s, 1); h.bub.position.set(h.x, h.y + .82 * h.size, h.z); });
  }
  return { play, update, end() { heroes.forEach(h => h.remove()); junk.forEach(m => { world.remove(m); m.material.dispose(); }); Object.values(pics).forEach(p => p.dispose()); }, heroes, peek: () => ({ live, left, want: want && items.filter(i => i.word === want).map(i => [i.x, i.z]), items: items.map(i => [i.x, i.z]) }) };
}
