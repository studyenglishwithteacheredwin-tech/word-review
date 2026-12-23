// BUMPER BASH: grab the word you hear and grow. Then bump everyone into the sea.
import { THREE, world, fit, Hero, shove, tickStage, clearStage, burst, pop, shakeBy, wordPicture, wordLabel, canvasTex } from './stage.js';
import { WORDS, HEROES, LEVEL, lineText, near } from './data.js';
import { clock, rnd, pick, shuffle, say, sfx, music, input, save, clamp } from './core.js';
import { ui } from './ui.js';

const SEA = ['#fff', '#7fe9ff', '#19b7d8'], SLIP = { easy: .42, normal: .25, fast: .12 }, SMART = { easy: 1.5, normal: .9, fast: .45 };
const POWERS = [['BIG!', '#ff7a1a'], ['FAST!', '#ffd21a'], ['STOP!', '#39b8ff']];
const bubble = canvasTex(256, 256, g => { let r = g.createRadialGradient(128, 128, 70, 128, 128, 124); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(.82, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,.95)'); g.fillStyle = r; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(82, 66, 27, 14, -.7, 0, 7); g.fill(); });
const boxTex = canvasTex(128, 128, g => { g.fillStyle = '#ffcf24'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#ff7a1a'; g.lineWidth = 14; g.strokeRect(7, 7, 114, 114); g.fillStyle = '#fff'; g.font = '700 92px "Lilita One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#8a3b00'; g.strokeText('?', 64, 70); g.fillText('?', 64, 70); });

export function makeBump(players) {
  // On a phone held upright: a smaller floor, with bigger and fewer pictures.
  const tall = innerWidth < 700 && innerHeight > innerWidth * 1.3, RAD = tall ? 5.2 : 6.1, BIG = tall ? 1.32 : 1.08;
  clearStage(); const heroes = players.map(p => new Hero(p.hero, p.human)), junk = []; let now = 0, live = false, left = 90, want = null, double = false, box = null, boxAt = 9, lastWord = null, wantAt = 0, tx = 0, tz = 0;
  const add = m => { world.add(m); junk.push(m); return m; };
  const disc = (r, h, y, c) => { const m = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r * .97, h, 64), new THREE.MeshStandardMaterial({ color: c, roughness: .5 }))); m.position.y = y; return m; };
  disc(RAD + .18, .5, -.4, '#ff5a3c'); disc(RAD + .1, .12, -.1, '#fff'); disc(RAD * .94, .1, -.055, '#ffc93c');
  const floor = add(new THREE.Mesh(new THREE.CircleGeometry(RAD * .94, 64), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, g => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffd65c' : '#ffc22e'; g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 256, i * Math.PI / 8, (i + 1) * Math.PI / 8); g.fill(); } g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(256, 256, 62, 0, 7); g.fill(); g.strokeStyle = '#ff8b2b'; g.lineWidth = 9; g.stroke(); }) }))); floor.rotation.x = -Math.PI / 2;
  const boxM = add(new THREE.Mesh(new THREE.BoxGeometry(.95, .95, .95), new THREE.MeshBasicMaterial({ map: boxTex }))); boxM.visible = false;
  heroes.forEach((h, i) => { const a = i / 4 * 6.283 + .8; h.x = Math.cos(a) * 3.4; h.z = Math.sin(a) * 3.4; h.bub = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: bubble, color: HEROES[h.who].color, transparent: true, depthWrite: false }))); h.bub.renderOrder = 4; h.scoreFrom = 0; });
  fit(RAD + .35, innerHeight < 480 ? 74 : innerWidth < 700 ? 178 : 128, input.n > 1 ? 62 : 14, 2.2);
  const pics = {}, pic = (w, read) => pics[w.i + (read ? 'r' : '')] ||= read ? wordLabel(w.text) : wordPicture(w.i), plate = canvasTex(128, 128, g => { g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = '#1d1440'; g.stroke(); });
  const items = Array.from({ length: Math.min(tall ? 6 : 7, WORDS.length - 1) }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })), b = new THREE.Sprite(new THREE.SpriteMaterial({ map: plate, transparent: true, depthWrite: false })); add(b); add(s); b.renderOrder = 2; s.renderOrder = 2.5; return { s, b, word: null, x: 0, z: 0, in: 0 }; });
  // The next word: not on the floor already, and nothing on the floor that is easy to mix up with it.
  let words = shuffle(WORDS); const nextWord = () => { const on = items.map(i => i.word).filter(Boolean), free = words.filter(w => !on.includes(w)), w = free.find(w => !on.some(o => near(o, w))) || free[0] || words[0]; words = [...words.filter(x => x !== w), w]; return w; };
  function place(it, w) { it.word = w; it.in = 0; it.age = 0; it.s.material.map = pic(w, !w.label && w.text.split(' ').every(p => p.length <= 8) && Math.random() < LEVEL.read); it.s.material.needsUpdate = true; for (let k = 0; k < 40; k++) { const a = rnd(0, 6.28), r = Math.sqrt(rnd(.03, 1)) * (RAD - 1.1); it.x = Math.cos(a) * r; it.z = Math.sin(a) * r; if (items.every(o => o === it || !o.word || Math.hypot(o.x - it.x, o.z - it.z) > 1.9) && heroes.every(h => Math.hypot(h.x - it.x, h.z - it.z) > 1.7)) break; } }
  function call() {
    const c = items.filter(i => i.word && i.word !== lastWord); want = pick(c).word; lastWord = want; wantAt = now; const line = 'w:' + want.i;
    ui.captain('point', save.words ? want.text : '👂', [line]); say(line); heroes.forEach(h => { h.think = rnd(.5, 1.3) * SMART[save.speed] + .5; h.goal = null; });
  }
  const pts = n => n * (double ? 2 : 1);
  function grab(h, it) {
    if (it.word === want) { h.score += pts(3); h.right++; h.big = Math.min(1.95, h.big + .17); h.show('jump', .5); pop(h.x, 2.2, h.z, '+' + pts(3), 'good'); sfx.good(); burst(it.x, 1, it.z, ['#ffe14d', '#7dff6b', '#fff'], 16, 4, 6); if (h.human >= 0) ui.sticker(it.word); const quick = now - wantAt < 2.4 && h.human >= 0; want = null; place(it, nextWord()); ui.captain('thumb', lineText(quick ? 'x:wow' : 'x:good')); const s = say(quick ? 'x:wow' : 'x:good'); clock.after(s + .1, () => { if (live && !want) call(); }); }
    else { h.score = Math.max(0, h.score - 1); h.big = Math.max(.8, h.big - .15); h.stun = .7; h.show('fall', .6); pop(h.x, 2.2, h.z, it.word.text, 'bad'); sfx.bad(); if (h.human >= 0 && want) ui.missed(want); place(it, nextWord()); }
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
    live = false; ui.banner('Stop!'); sfx.win(); await clock.wait(1.6); return heroes.map(h => ({ who: h.who, human: h.human, key: h.score, score: h.score }));
  }
  function brain(h, dt) {
    if (!live) return [0, 0]; h.think -= dt; const edge = Math.hypot(h.x, h.z), away = [-h.x * .5, -h.z * .5];
    if (h.foe) { h.foeT -= dt; const o = h.foe, dx = o.x - h.x, dz = o.z - h.z, l = Math.hypot(dx, dz); if (h.foeT < 0 || o.state !== 'ok') h.foe = null; else { if (l < 1.9 + h.r) { h.dx = dx; h.dz = dz; h.tryDash(); } return [dx / l, dz / l]; } }
    if (Math.random() < dt * .16) { const o = heroes.filter(o => o !== h && o.state === 'ok' && Math.hypot(o.x, o.z) > 2.6 && Math.hypot(o.x - h.x, o.z - h.z) < 3.4); if (o.length) { h.foe = pick(o); h.foeT = 1.5; } }
    if (box && !h.goal && Math.random() < dt * .8) h.goal = box; if (h.think < 0 && want && (!h.goal || (h.goal.word && !h.wrong && h.goal.word !== want))) { h.wrong = Math.random() < SLIP[save.speed] * LEVEL.cpu; h.goal = h.wrong ? pick(items) : items.find(i => i.word === want); if (h.wrong) clock.after(rnd(.8, 1.8), () => { h.wrong = false; h.goal = null; }); }
    if (h.goal && (h.goal === box || h.goal.word)) { let dx = h.goal.x - h.x, dz = h.goal.z - h.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; for (const i of items) if (i !== h.goal) { const ix = i.x - h.x, iz = i.z - h.z, d = Math.hypot(ix, iz); if (d < 1.7 && ix * dx + iz * dz > 0) { const k = (1.7 - d) * .9 / d; dx -= ix * k; dz -= iz * k; } } const m = Math.hypot(dx, dz) || 1; return [dx / m, dz / m]; }
    h.goal = null; return edge > 3 ? away : [Math.sin(now + h.who * 2) * .4, Math.cos(now * .8 + h.who) * .4];
  }
  function update(dt) {
    now += dt; let wx = 0, wz = 0;
    for (const h of heroes) {
      if (h.state === 'fall') { h.vy -= 22 * dt; h.y += h.vy * dt; h.x += h.vx * dt; h.z += h.vz * dt; if (h.y < -3) { burst(h.x, -1, h.z, SEA, 26, 4, 11, .28); sfx.splash(); h.state = 'gone'; const by = h.lastHit; if (live && by && now - h.hitAt < 3) { by.score += pts(2); pop(by.x, 2.4, by.z, 'Bump! +' + pts(2), 'good'); by.show('clap', .8); ui.score(heroes); } h.big = Math.max(.9, h.big - .3); clock.after(1.5, () => { h.state = 'ok'; h.x = rnd(-1, 1); h.z = rnd(-1, 1); h.y = 8; h.vx = h.vz = h.vy = 0; h.drop = true; h.lastHit = null; h.show('jump', .6); }); } continue; }
      if (h.state !== 'ok') continue;
      const i = h.human >= 0 ? input.read(h.human) : null, [mx, mz] = !live ? [0, 0] : i ? [i.x, i.y] : brain(h, dt); if (live && i?.bump) h.tryDash(); h.move(mx, mz, dt, 6.2 / Math.sqrt(h.size), 3.4); h.vx += tx * 2.2 * dt; h.vz += tz * 2.2 * dt;
      if (h.drop) { h.vy -= 26 * dt; h.y += h.vy * dt; if (h.y <= 0) { h.y = 0; h.drop = false; h.squash = .3; shakeBy(.08); burst(h.x, .1, h.z, ['#fff'], 8, 3, 2, .15); } }
      const d = Math.hypot(h.x, h.z); if (d > RAD + .1) { if (h.knock > 0) h.fall(); else { h.x *= (RAD + .1) / d; h.z *= (RAD + .1) / d; const out = (h.vx * h.x + h.vz * h.z) / d; if (out > 0) { h.vx -= h.x / d * out; h.vz -= h.z / d * out; } } } wx += h.x * h.mass; wz += h.z * h.mass;
      if (live && !h.drop && h.stun <= 0 && h.freeze <= 0) { for (const it of items) if (it.in > .6 && it.word && Math.hypot(it.x - h.x, it.z - h.z) < h.r + .42 * BIG) { grab(h, it); break; } if (box && Math.hypot(box.x - h.x, box.z - h.z) < h.r + .6) power(h); }
    }
    // The floor leans towards the heavy side.
    tx += (clamp(wx * .012, -.5, .5) - tx) * dt * 2; tz += (clamp(wz * .012, -.5, .5) - tz) * dt * 2; world.rotation.set(tz * .22, 0, -tx * .22);
    if (live && !box && now > boxAt) { box = { x: rnd(-3, 3), z: rnd(-3, 3) }; boxM.visible = true; sfx.boing(); } if (box) { boxM.position.set(box.x, .85 + Math.sin(now * 4) * .15, box.z); boxM.rotation.set(.3, now * 2, 0); }
    if (live && want && now - wantAt > 9 && !items.some(i => i.word === want)) want = null;
    items.forEach((it, k) => { it.in = Math.min(1, it.in + dt * 2.2); const s = it.in * (1 + Math.sin(now * 3 + k) * .04), y = .85 * BIG + Math.sin(now * 2.4 + k) * .08; it.b.position.set(it.x, y, it.z); it.s.position.set(it.x, y, it.z); it.b.scale.setScalar(1.55 * BIG * s || .001); it.s.scale.setScalar(1.12 * BIG * s || .001); });
    shove(heroes, 1.35, now); tickStage(dt, heroes); heroes.forEach(h => { h.bub.visible = h.spr.visible; const s = 2.05 * h.size; h.bub.scale.set(s, s, 1); h.bub.position.set(h.x, h.y + .82 * h.size, h.z); });
  }
  return { play, update, end() { heroes.forEach(h => h.remove()); junk.forEach(m => { world.remove(m); m.material.dispose(); }); Object.values(pics).forEach(p => p.dispose()); }, heroes, peek: () => ({ live, left, want: want && items.filter(i => i.word === want).map(i => [i.x, i.z]), items: items.map(i => [i.x, i.z]) }) };
}
