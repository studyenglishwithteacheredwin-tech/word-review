// Menus, the party (three games and a winner), and the frame loop.
import { HEROES, WORDS, UNIT, leave } from './data.js';
import { $, clock, save, store, audio, say, hush, sfx, music, input, rnd, loadVoices } from './core.js';
import { initStage, loadTextures, render, clearStage } from './stage.js';
import { ui, heroArt } from './ui.js';
import { makeTiles } from './tiles.js';
import { makeBump } from './bump.js';
import { makeSays } from './says.js';

const GAMES = {
  tiles: { name: 'Hot Tiles', make: makeTiles, bg: 'lava', how: [['Listen to the captain.', 'Nghe thuyền trưởng nói.'], ['Run to the right picture.', 'Chạy đến tranh đúng.'], ['The other tiles fall!', 'Các ô khác sẽ rơi xuống!']], move: true },
  bump: { name: 'Bumper Bash', make: makeBump, bg: 'sea', how: [['Get the right picture. You grow!', 'Lấy tranh đúng để lớn hơn!'], ['Tap to bump your friends.', 'Chạm để húc các bạn.'], ['Don\'t fall in the sea!', 'Đừng rơi xuống biển!']], move: true },
  says: { name: 'Captain Says', make: makeSays, bg: 'ship', how: [['"Captain says: cat!" Tap the cat.', 'Có "Captain says" thì chạm vào tranh.'], ['Only "Cat!" Don\'t tap!', 'Không có "Captain says" thì đừng chạm!'], ['Be fast!', 'Nhanh lên nhé!']], move: false }
};
let game = null, paused = false, party = null, run = 0, current = 'tiles';
const screens = ['title', 'setup', 'how', 'result', 'book'];
// The child is the first hero. The computer plays the other three.
const cast = () => save.heroes;
function show(id) { screens.forEach(s => { $('#' + s).hidden = s !== id; }); $('#play').hidden = !!id; if (id) $('#pause').hidden = true; if (id === 'book') ui.book(); if (id === 'setup') setup(); }
const bg = n => { document.body.dataset.bg = n; };

/* ---------- who plays ---------- */
function setup() {
  $('#heroes').innerHTML = save.heroes.map((h, i) => i ? `<div class="pickhero cpu" style="--c:${HEROES[h].color}"><em>Computer</em>${heroArt(h, 'stand')}<b>${HEROES[h].name}</b></div>` : `<button class="pickhero" data-slot="0" style="--c:${HEROES[h].color}"><em>You</em>${heroArt(h, 'wave')}<b>${HEROES[h].name}</b></button>`).join('');
  for (const [k, v] of [['speed', save.speed], ['words', save.words]]) document.querySelectorAll(`[data-set="${k}"]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
}
// Tap your hero to swap to the next one.
$('#heroes').addEventListener('click', e => { const b = e.target.closest('[data-slot]'); if (!b) return; const i = +b.dataset.slot, h = save.heroes, j = h.indexOf((h[i] + 1) % 4); [h[i], h[j]] = [h[j], h[i]]; store(); sfx.tap(); setup(); });

/* ---------- one game ---------- */
function how(id) { current = id; const g = GAMES[id]; bg(g.bg); $('#howname').textContent = g.name; $('#howgame').textContent = party ? `Game ${party.n + 1} of 3` : ''; $('#howlist').innerHTML = g.how.map(([en, vi]) => `<li>${en}<small>${vi}</small></li>`).join(''); $('#howmove').textContent = g.move ? 'Slide your finger to run. Tap to bump. · Trượt ngón tay để chạy.' : ''; $('#howart').innerHTML = [0, 1, 2, 3].map(i => heroArt(cast()[i], { tiles: ['run', 'run', 'jump', 'fall'], bump: ['jump', 'fall', 'run', 'kick'], says: ['jump', 'clap', 'sing', 'wave'] }[id][i])).join(''); show('how'); }
async function start() {
  const id = current, me = ++run; await ready; if (me !== run) return; ui.reset(); clock.stop(); clearStage(); show(null); bg(GAMES[id].bg); $('#pause').hidden = false; $('#c').style.visibility = GAMES[id].move ? 'visible' : 'hidden';
  if (GAMES[id].move) { input.start(1); input.color(0, HEROES[save.heroes[0]].color); $('#bumpbtn').hidden = false; }
  game = GAMES[id].make(cast().map((hero, i) => ({ hero, human: i ? -1 : 0 }))); const res = await game.play(); if (me !== run) return; finish(res);
}
function quit() { run++; clock.stop(); hush(); game?.end(); game = null; paused = false; input.stop(); $('#bumpbtn').hidden = true; ui.hide(); clearStage(); }
function finish(res) {
  quit(); music.play('menu'); res.sort((a, b) => b.key - a.key); res.forEach((r, i) => { r.place = i && r.key === res[i - 1].key ? res[i - 1].place : i; r.cups = [3, 2, 1, 0][r.place]; }); let head = GAMES[current].name, list = res, last = false;
  if (party) { party.n++; res.forEach(r => { party.cups[r.who] = (party.cups[r.who] || 0) + r.cups; }); last = party.n >= 3; if (last) { head = 'Party winner'; list = res.map(r => ({ ...r, cups: party.cups[r.who] })).sort((a, b) => b.cups - a.cups || a.place - b.place); list.forEach((r, i) => { r.place = i; }); } }
  const win = list[0], meWin = win.human >= 0; $('#reshead').textContent = head; $('#reswin').textContent = meWin ? 'You win!' : `${HEROES[win.who].name} wins!`;
  const ord = [list[1], list[0], list[2], list[3]]; $('#podium').innerHTML = ord.map(r => `<div class="step p${list.indexOf(r) + 1}" style="--c:${HEROES[r.who].color}">${heroArt(r.who, list.indexOf(r) === 0 ? 'jump' : list.indexOf(r) === 3 ? 'sit' : 'clap')}<div><b>${list.indexOf(r) + 1}</b><span>${party ? `${party.cups[r.who]} ${party.cups[r.who] === 1 ? 'cup' : 'cups'}` : `${r.hearts !== undefined ? `♥${r.hearts} ` : ''}★${r.score}`}</span></div></div>`).join('');
  const miss = [...ui.missedWords], got = [...ui.newStickers]; $('#review').innerHTML = (got.length ? `<h3>New stickers</h3><div class="row">${ui.words(got.slice(0, 10))}</div>` : '') + (miss.length ? `<h3>Listen again · Nghe lại</h3><div class="row">${ui.words(miss.slice(0, 8))}</div>` : '');
  $('#next').textContent = party && !last ? 'Next game' : last ? 'New party' : 'Play again'; $('#next').dataset.go = party && !last ? 'next' : last ? 'party' : 'again'; bg(GAMES[current].bg); show('result'); sfx.win(); sfx.crowd(); clock.after(.9, () => say('x:win' + win.who)); confetti(); if (last) party = null;
}
function confetti() { const f = $('#confetti'); f.innerHTML = Array.from({ length: 46 }, (_, i) => `<i style="left:${rnd(0, 100)}%;--d:${rnd(0, 1.2)}s;--t:${rnd(2.2, 4)}s;background:${['#ff5a3c', '#ffd21a', '#2f7bff', '#3ecf5a', '#fff', '#9a4bea'][i % 6]}"></i>`).join(''); setTimeout(() => { f.innerHTML = ''; }, 5500); }
function pause(on) { if (!game || paused === on) return; paused = on; $('#paused').hidden = !on; audio.hold(on); }

/* ---------- buttons ---------- */
const ORDER = ['tiles', 'bump', 'says'];
const go = {
  party() { party = { n: 0, cups: {} }; how(ORDER[0]); }, next() { how(ORDER[party.n]); }, again() { how(current); }, tiles() { party = null; how('tiles'); }, bump() { party = null; how('bump'); }, says() { party = null; how('says'); },
  setupok() { go.home(); }, back() { go.home(); }, exit() { quit(); music.stop(); audio.hold(true); leave(); },
  setup() { show('setup'); }, book() { show('book'); }, home() { party = null; quit(); music.play('menu'); bg('poster'); show('title'); }, start() { start(); }, pause() { pause(true); }, resume() { pause(false); }, leave() { pause(false); $('#paused').hidden = true; go.home(); }, restart() { pause(false); $('#paused').hidden = true; quit(); start(); },
  music() { audio.setMusic(!save.music); musicLabel(); }, full() { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else d.documentElement.requestFullscreen?.().catch(() => {}); }
};
const musicLabel = () => document.querySelectorAll('[data-go="music"]').forEach(b => { b.textContent = save.music ? 'Music on' : 'Music off'; });
document.addEventListener('click', e => {
  audio.unlock(); const s = e.target.closest('[data-set]'); if (s) { const v = s.dataset.v; save[s.dataset.set] = s.dataset.set === 'words' ? v === 'true' : v; store(); sfx.tap(); setup(); return; }
  const w = e.target.closest('[data-w]'); if (w) { say('w:' + w.dataset.w); w.classList.remove('hit'); void w.offsetWidth; w.classList.add('hit'); return; }
  const b = e.target.closest('[data-go]'); if (b) { sfx.tap(); go[b.dataset.go](); }
});
document.addEventListener('pointerdown', () => { audio.unlock(); if (!music.song) music.play('menu'); }, { once: true });
$('#bumpbtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (input.pads[0]) input.pads[0].bump = true; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); }); document.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (e.code === 'Escape') { if (game) pause(!paused); else if (!$('#title').hidden) go.exit(); } });
document.querySelectorAll('[data-hero]').forEach(e => { e.innerHTML = heroArt(...e.dataset.hero.split(',').map((v, i) => i ? v : +v)); });

/* ---------- loop ---------- */
let prev = performance.now();
function frame(t) { const dt = Math.min(.05, (t - prev) / 1000); prev = t; if (!paused) step(dt); requestAnimationFrame(frame); }
function step(dt) { clock.tick(dt); if (game) { game.update(dt); if (GAMES[current].move) render(dt); } }
const ready = loadVoices().catch(() => {});
(async () => {
  if (!UNIT) { leave(); return; }
  $('#unitname').textContent = `Unit ${UNIT.unit} · ${UNIT.title}`;
  try { await Promise.all([loadTextures(), document.fonts.load('700 40px Andika'), document.fonts.load('40px "Lilita One"')]); initStage(); musicLabel(); $('#loading').remove(); $('#titlebtns').hidden = false; requestAnimationFrame(frame); }
  catch (err) { console.error(err); $('#loading').innerHTML = 'The game didn\'t load. Check the internet and try again.<br>Không tải được. Kiểm tra mạng và thử lại.'; }
})();
window.partyDebug = { get game() { return game; }, clock, save, step, input, get current() { return current; }, start(id) { party = null; current = id; start(); } };
try { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}); } catch { /* fine */ }
