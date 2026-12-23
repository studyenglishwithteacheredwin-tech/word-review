// Shared helpers: game clock, sound, touch and keyboard input, saved progress.
import { WORDS, VOICE, lineText } from './data.js';

export const $ = s => document.querySelector(s);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- clock: stops when the game is paused; stop() drops every wait ---------- */
export const clock = {
  t: 0, jobs: [],
  after(s, fn) { const j = { at: this.t + s, fn }; this.jobs.push(j); return j; },
  wait(s) { return new Promise(r => this.after(s, r)); },
  tick(dt) {
    this.t += dt;
    const due = this.jobs.filter(j => j.at <= this.t);
    if (due.length) { this.jobs = this.jobs.filter(j => j.at > this.t); due.sort((a, b) => a.at - b.at).forEach(j => j.fn()); }
  },
  stop() { this.jobs = []; }
};

/* ---------- saved on this device only ---------- */
const KEY = 'word-review-games';
export const save = Object.assign({ stickers: {}, heroes: [0, 1, 2, 3], speed: 'normal', words: true, music: true }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };

/* ---------- sound ---------- */
let ctx, master, musicBus, voiceBus, sfxBus, noiseBuf, cur, duckUntil = 0;
const clips = {};   // key: { buffer, gain, from, secs }
// Gets every spoken line ready: the captain's own lines, and the words in the book's own recordings.
export async function loadVoices() {
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!Off) return; const off = new Off(1, 24000, 24000);
  const decode = data => new Promise((ok, no) => { const p = off.decodeAudioData(data, ok, no); p?.then?.(ok, no); });
  const add = async (key, data) => {
    const buffer = await decode(data), d = buffer.getChannelData(0), r = buffer.sampleRate; let a = 0, b = d.length - 1; while (a < b && Math.abs(d[a]) < .012) a++; while (b > a && Math.abs(d[b]) < .012) b--;
    let sum = 0; for (let i = a; i < b; i++) sum += d[i] * d[i]; const from = Math.max(0, a / r - .03);
    clips[key] = { buffer, gain: clamp(.13 / Math.max(.01, Math.sqrt(sum / Math.max(1, b - a))), .3, 4), from, secs: Math.min(buffer.duration, b / r + .08) - from };
  };
  const bytes = uri => Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer;
  await Promise.all([
    fetch('assets/voice-2.mp3').then(r => { if (!r.ok) throw new Error('voice'); return r.arrayBuffer(); }).then(all => Promise.all(Object.entries(VOICE).map(([k, [at, n]]) => add('x:' + k, all.slice(at, at + n))))).catch(() => { /* the device's own voice reads instead */ }),
    ...WORDS.map(w => add('w:' + w.i, bytes(w.audio)).catch(() => {}))
  ]);
}

export const audio = {
  get ctx() { return ctx; },
  unlock() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);
      const bus = v => { const g = ctx.createGain(); g.gain.value = v; g.connect(master); return g; };
      musicBus = bus(save.music ? .22 : 0); voiceBus = bus(1.9); sfxBus = bus(.5);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  },
  setMusic(on) { save.music = on; store(); if (ctx) musicBus.gain.setTargetAtTime(on ? .22 : 0, ctx.currentTime, .05); },
  hold(on) { if (ctx) (on ? ctx.suspend() : ctx.resume()).catch(() => {}); }
};

// Speaks one line, or several in a row, and returns how long it all lasts, in seconds.
export function say(...keys) {
  hush(); const mine = cur = []; let t = 0;
  for (const key of keys) {
    const c = clips[key];
    if (!c) { try { const u = new SpeechSynthesisUtterance(lineText(key)); u.lang = 'en-GB'; u.rate = .9; speechSynthesis.speak(u); } catch { /* no voice here */ } t += 1.4; continue; }
    if (ctx) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = c.buffer; g.gain.value = c.gain; s.connect(g).connect(voiceBus); s.start(ctx.currentTime + t, c.from, c.secs); mine.push(s); }
    t += c.secs + (keys.length > 1 ? .06 : 0);
  }
  if (ctx && save.music) { duckUntil = ctx.currentTime + t; musicBus.gain.cancelScheduledValues(ctx.currentTime); musicBus.gain.setTargetAtTime(.07, ctx.currentTime, .04); musicBus.gain.setTargetAtTime(.22, duckUntil, .2); }
  return t;
}
export function hush() { for (const s of cur || []) try { s.stop(); } catch { /* already over */ } cur = null; try { speechSynthesis.cancel(); } catch { /* none */ } }

function tone(f0, f1, dur, type = 'sine', vol = .5, when = 0, bus = sfxBus) {
  if (!ctx) return;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .02);
}
function noise(dur, f0, f1, vol = .5, when = 0, type = 'bandpass', bus = sfxBus) {
  if (!ctx) return;
  const t = ctx.currentTime + when, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f).connect(g).connect(bus); s.start(t); s.stop(t + dur + .02);
}
export const sfx = {
  tap() { tone(520, 780, .09, 'triangle', .35); },
  tick() { tone(1150, 900, .05, 'square', .12); },
  good() { [660, 880, 1320].forEach((f, i) => tone(f, f, .16, 'triangle', .4, i * .07)); },
  bad() { tone(240, 90, .35, 'sawtooth', .3); },
  dash() { noise(.22, 500, 2600, .5); },
  bonk() { tone(190, 60, .2, 'sine', .9); noise(.08, 1500, 500, .5); },
  boing() { tone(160, 620, .22, 'sine', .5); },
  crumble() { for (let i = 0; i < 6; i++) noise(.25, 260, 80, .55, i * .06, 'lowpass'); },
  fall() { tone(1100, 160, .75, 'triangle', .3); },
  lava() { noise(.6, 900, 120, .8, 0, 'lowpass'); tone(110, 40, .5, 'sine', .6); },
  splash() { noise(.55, 2600, 420, .7); tone(320, 90, .25, 'sine', .4); },
  drum() { for (let i = 0; i < 14; i++) noise(.06, 700, 400, .12 + i * .02, i * .05); },
  power() { [440, 554, 659, 880, 1108].forEach((f, i) => tone(f, f * 1.02, .14, 'square', .16, i * .05)); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, i === 5 ? .7 : .17, 'square', .2, i * .13)); },
  crowd() { noise(1.6, 700, 1200, .3); noise(1.2, 1600, 1000, .15, .1); }
};

/* ---------- music: small step sequencer ---------- */
const N = s => s.split(' ').map(x => x === '.' ? 0 : +x);
const SONGS = {
  menu: { bpm: 112, bass: N('48 . . 55 . . 52 . 53 . . 57 . . 55 .'), lead: N('72 . 76 . 79 . 76 . 77 . 81 . 79 76 74 .'), lead2: N('72 . 76 . 79 . 84 . 83 . 79 . 77 74 71 .') },
  tiles: { bpm: 132, bass: N('45 . 45 . 45 . 52 . 41 . 41 . 43 . 47 .'), lead: N('69 . 72 76 . 72 . 69 65 . 69 72 71 . 74 .'), lead2: N('81 . 76 . 72 . 76 . 77 76 74 72 71 . 68 .') },
  bump: { bpm: 126, bass: N('43 . . 43 50 . 47 . 48 . . 48 50 . 42 .'), lead: N('67 71 74 . 71 . 74 79 76 . 72 . 74 . . .'), lead2: N('79 . 74 . 71 74 . 71 72 74 76 . 74 . 66 .') },
  says: { bpm: 118, bass: N('38 . 45 . 38 . 45 . 41 . 48 . 45 . 37 .'), lead: N('62 . 65 . 69 . . 65 65 . 69 . 69 67 64 .'), lead2: N('74 . 69 . 65 . 69 . 72 . 69 . 73 . 69 .') }
};
export const music = {
  song: null, step: 0, next: 0, rate: 1,
  play(name) { if (this.song === SONGS[name]) return; this.song = SONGS[name]; this.step = 0; this.rate = 1; this.next = 0; },
  stop() { this.song = null; },
  pump() {
    if (!ctx || !this.song || ctx.state !== 'running') return;
    if (this.next < ctx.currentTime - .3) this.next = ctx.currentTime + .05;
    while (this.next < ctx.currentTime + .18) {
      const s = this.song, i = this.step % 16, w = this.next - ctx.currentTime, hz = n => 440 * 2 ** ((n - 69) / 12), bar = Math.floor(this.step / 16) % 8;
      if (s.bass[i]) tone(hz(s.bass[i]), hz(s.bass[i]), .2, 'triangle', .9, w, musicBus);
      const l = (bar % 4 < 2 ? s.lead : s.lead2)[i]; if (l) tone(hz(l), hz(l), .15, 'square', bar < 4 ? .22 : .28, w, musicBus);
      if (bar > 3 && l && i % 4 === 0) tone(hz(l - 5), hz(l - 5), .2, 'triangle', .3, w, musicBus);
      if (i % 4 === 0) tone(150, 42, .14, 'sine', 1, w, musicBus);
      if (i % 8 === 4) noise(.13, 1900, 1200, .55, w, 'bandpass', musicBus);
      if (i % 2) noise(.03, 7000, 7500, .22, w, 'highpass', musicBus);
      this.next += 60 / (s.bpm * this.rate) / 4; this.step++;
    }
  }
};
setInterval(() => music.pump(), 50);

/* ---------- moving: each player owns one column of the screen ---------- */
export const input = {
  n: 0, pads: [], keys: {}, on: false,
  start(n) {
    this.n = n; this.on = true; this.keys = {};
    this.pads = Array.from({ length: n }, () => ({ x: 0, y: 0, bump: false, id: null, ox: 0, oy: 0, t: 0, far: 0 }));
    $('#touch').hidden = false;
    $('#pads').innerHTML = this.pads.map((_, i) => `<div class="pad${n === 1 ? ' solo' : ''}" data-i="${i}" style="--i:${i};--k:${n}"><i></i><b></b></div>`).join('');
  },
  stop() { this.on = false; this.pads = []; $('#touch').hidden = true; $('#pads').innerHTML = ''; },
  color(i, c) { const p = $(`#pads [data-i="${i}"]`); p?.style.setProperty('--c', c); },
  read(i) {
    const p = this.pads[i]; if (!p) return { x: 0, y: 0, bump: false };
    let { x, y } = p; const k = this.keys;
    const sets = this.n === 1 ? [['KeyA', 'KeyD', 'KeyW', 'KeyS'], ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']] : i === 0 ? [['KeyA', 'KeyD', 'KeyW', 'KeyS']] : i === 1 ? [['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']] : [];
    for (const s of sets) { x += (k[s[1]] ? 1 : 0) - (k[s[0]] ? 1 : 0); y += (k[s[3]] ? 1 : 0) - (k[s[2]] ? 1 : 0); }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    const bump = p.bump; p.bump = false; return { x, y, bump };
  }
};
{
  const el = $('#touch');
  const draw = (i) => { const p = input.pads[i], d = $(`#pads [data-i="${i}"]`); if (!d) return; d.classList.toggle('held', p.id !== null); if (p.id !== null) { d.style.left = p.ox + 'px'; d.style.top = p.oy + 'px'; } else d.style.left = d.style.top = ''; d.lastChild.style.transform = `translate(${p.x * 38}px,${p.y * 38}px)`; };
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); audio.unlock(); if (!input.on) return;
    const i = clamp(Math.floor(e.clientX / innerWidth * input.n), 0, input.n - 1), p = input.pads[i];
    if (p.id !== null) { p.bump = true; return; }
    Object.assign(p, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, t: performance.now(), far: 0 });
    try { el.setPointerCapture(e.pointerId); } catch { /* fine */ } draw(i);
  });
  el.addEventListener('pointermove', e => {
    const i = input.pads.findIndex(p => p.id === e.pointerId); if (i < 0) return;
    const p = input.pads[i]; let dx = e.clientX - p.ox, dy = e.clientY - p.oy; const l = Math.hypot(dx, dy); p.far = Math.max(p.far, l);
    if (l > 80) { p.ox += dx * (1 - 80 / l); p.oy += dy * (1 - 80 / l); dx *= 80 / l; dy *= 80 / l; }
    const m = Math.hypot(dx, dy), s = m < 7 ? 0 : Math.min(1, m / 42) / (m || 1); p.x = dx * s; p.y = dy * s; draw(i);
  });
  const up = e => { const i = input.pads.findIndex(p => p.id === e.pointerId); if (i < 0) return; const p = input.pads[i]; if (e.type === 'pointerup' && performance.now() - p.t < 260 && p.far < 14) p.bump = true; p.id = null; p.x = p.y = 0; draw(i); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  addEventListener('keydown', e => {
    if (!input.on) return; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.repeat) return; input.keys[e.code] = true;
    if (e.code === 'Space' && input.pads[0]) input.pads[0].bump = true;
    if (e.code === 'Enter' && input.pads.length) input.pads[Math.min(1, input.n - 1)].bump = true;
  });
  addEventListener('keyup', e => { input.keys[e.code] = false; });
  addEventListener('blur', () => { input.keys = {}; });
}
