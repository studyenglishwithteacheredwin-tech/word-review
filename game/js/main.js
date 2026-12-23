// Menus, the party (three games, up to nine stars), and the frame loop.
import { HEROES, WORDS, UNIT, leave } from './data.js';
import { $, clock, save, store, audio, say, hush, sfx, music, input, rnd, loadVoices } from './core.js';
import { initStage, loadTextures, render, clearStage } from './stage.js';
import { ui, heroArt } from './ui.js';
import { makeTiles } from './tiles.js';
import { makeBump } from './bump.js';
import { makeSays } from './says.js';

const GAMES = {
  tiles: { name: 'Hot Tiles', make: makeTiles, bg: 'lava', how: [['Listen to the captain.', 'Nghe thuyền trưởng nói.'], ['Run to the right picture.', 'Chạy đến tranh đúng.'], ['The other tiles fall!', 'Các ô khác sẽ rơi xuống!']], move: true },
  bump: { name: 'Bumper Bash', make: makeBump, bg: 'sea', how: [['Get the right picture. You grow!', 'Lấy tranh đúng để lớn hơn!'], ['Look out for the bumper!', 'Cẩn thận, có bạn muốn húc em!'], ['Tap to bump. Don\'t fall in the sea!', 'Chạm để húc. Đừng rơi xuống biển!']], move: true },
  says: { name: 'Captain Says', make: makeSays, bg: 'ship', how: [['"Captain says: cat!" Tap the cat.', 'Có "Captain says" thì chạm vào tranh.'], ['Only "Cat!" Don\'t tap!', 'Không có "Captain says" thì đừng chạm!'], ['Be fast!', 'Nhanh lên nhé!']], move: false }
};
let game = null, paused = false, party = null, run = 0, current = 'tiles';
const screens = ['title', 'setup', 'how', 'result', 'book'];
// The child's hero comes first. Bumper Bash uses the second one too.
const cast = () => save.heroes;
function show(id) { screens.forEach(s => { $('#' + s).hidden = s !== id; }); $('#play').hidden = !!id; if (id) $('#pause').hidden = true; if (id === 'book') ui.book(); if (id === 'setup') setup(); }
const bg = n => { document.body.dataset.bg = n; };

/* ---------- who plays ---------- */
function setup() {
  $('#heroes').innerHTML = HEROES.map((h, i) => `<button class="pickhero" data-hero-pick="${i}" aria-pressed="${save.heroes[0] === i}" style="--c:${h.color}">${heroArt(i, save.heroes[0] === i ? 'wave' : 'stand')}<b>${h.name}</b></button>`).join('');
  for (const [k, v] of [['speed', save.speed], ['words', save.words]]) document.querySelectorAll(`[data-set="${k}"]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
}
$('#heroes').addEventListener('click', e => { const b = e.target.closest('[data-hero-pick]'); if (!b) return; const n = +b.dataset.heroPick; save.heroes = [n, ...save.heroes.filter(x => x !== n)]; store(); sfx.tap(); setup(); });

/* ---------- one game ---------- */
function how(id) { current = id; const g = GAMES[id]; bg(g.bg); $('#howname').textContent = g.name; $('#howgame').textContent = party ? `Game ${party.n + 1} of 3` : ''; $('#howlist').innerHTML = g.how.map(([en, vi]) => `<li>${en}<small>${vi}</small></li>`).join(''); $('#howmove').textContent = g.move ? 'Slide your finger to run. · Trượt ngón tay để chạy.' : ''; $('#howart').innerHTML = id === 'bump' ? heroArt(cast()[0], 'run') + heroArt(cast()[1], 'kick') : heroArt(cast()[0], id === 'tiles' ? 'run' : 'clap'); show('how'); }
async function start() {
  const id = current, me = ++run; await ready; if (me !== run) return; ui.reset(); clock.stop(); clearStage(); show(null); bg(GAMES[id].bg); $('#pause').hidden = false; $('#c').style.visibility = GAMES[id].move ? 'visible' : 'hidden';
  if (GAMES[id].move) { input.start(1); input.color(0, HEROES[save.heroes[0]].color); $('#bumpbtn').hidden = id !== 'bump'; }
  game = GAMES[id].make(...cast()); const res = await game.play(); if (me !== run) return; finish(res);
}
function quit() { run++; clock.stop(); hush(); game?.end(); game = null; paused = false; input.stop(); $('#bumpbtn').hidden = true; ui.hide(); clearStage(); }
// One to three stars, for how many were right the first time. A party adds up the three games.
function finish({ right, total }) {
  quit(); music.play('menu'); const part = right / total; let stars = part >= (current === 'bump' ? .75 : .85) ? 3 : part >= .6 ? 2 : right ? 1 : 0, max = 3, head = GAMES[current].name, last = false;
  const note = `${right} of ${total} right`; if (party) { party.n++; party.stars += stars; party.notes.push(`${head}: ${note}`); last = party.n >= 3; if (last) { head = 'Your party'; stars = party.stars; max = 9; } }
  const how = stars / max, [title, line] = how > .85 ? ['Amazing!', 'x:amazing'] : how > .5 ? ['Well done!', 'x:done'] : ['Good try!', 'x:try'];
  $('#reshead').textContent = head; $('#reswin').textContent = title; $('#podium').innerHTML = `${heroArt(cast()[0], how > .5 ? 'jump' : 'clap')}<div class="stars${max > 3 ? ' many' : ''}" role="img" aria-label="${stars} of ${max} stars">${Array.from({ length: max }, (_, i) => `<i class="${i < stars ? 'on' : ''}" style="--d:${i * .15}s">★</i>`).join('')}</div>${(last ? party.notes : [note]).map(t => `<p>${t}</p>`).join('')}`;
  const miss = [...ui.missedWords], got = [...ui.newStickers]; $('#review').innerHTML = (miss.length ? `<h3>Listen again · Nghe lại</h3><div class="row">${ui.words(miss.slice(0, 8))}</div>` : '') + (got.length ? `<h3>New stickers</h3><div class="row">${ui.words(got.slice(0, 10))}</div>` : '');
  $('#next').textContent = party && !last ? 'Next game' : last ? 'New party' : 'Play again'; $('#next').dataset.go = party && !last ? 'next' : last ? 'party' : 'again'; bg(GAMES[current].bg); show('result'); sfx.win(); clock.after(.9, () => say(line)); if (how > .5) { sfx.crowd(); confetti(); } if (last) party = null;
}
function confetti() { const f = $('#confetti'); f.innerHTML = Array.from({ length: 46 }, (_, i) => `<i style="left:${rnd(0, 100)}%;--d:${rnd(0, 1.2)}s;--t:${rnd(2.2, 4)}s;background:${['#ff5a3c', '#ffd21a', '#2f7bff', '#3ecf5a', '#fff', '#9a4bea'][i % 6]}"></i>`).join(''); setTimeout(() => { f.innerHTML = ''; }, 5500); }
function pause(on) { if (!game || paused === on) return; paused = on; $('#paused').hidden = !on; audio.hold(on); }

/* ---------- buttons ---------- */
const ORDER = ['tiles', 'bump', 'says'];
const go = {
  party() { party = { n: 0, stars: 0, notes: [] }; how(ORDER[0]); }, next() { how(ORDER[party.n]); }, again() { how(current); }, tiles() { party = null; how('tiles'); }, bump() { party = null; how('bump'); }, says() { party = null; how('says'); },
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
