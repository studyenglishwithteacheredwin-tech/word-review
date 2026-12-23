// CAPTAIN SAYS: tap the picture only when you hear "Captain says".
import { WORDS, HEROES, LEVEL, lineText, near } from './data.js';
import { clock, pick, shuffle, say, sfx, music, save, audio, $ } from './core.js';
import { ui, heroArt, wordArt } from './ui.js';

const PACE = { easy: 1.5, normal: 1.1, fast: .8 };
const ROUNDS = 16;
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export function makeSays(who) {
  const h = { who, human: 0, hearts: 3, score: 0, right: 0, state: 'ok' }, root = $('#says'), seen = new Set(), late = new Set(), cheer = () => pick(['jump', 'clap', 'sing', 'wave', 'kick']); let open = null, acts = [], tm = 0;
  root.hidden = false; root.innerHTML = `<div id="deck"><div class="crew" style="--c:${HEROES[who].color}">${heroArt(who, 'stand')}</div></div><div id="boards"><div class="board" style="--c:${HEROES[who].color}"></div></div>`;
  const crew = root.querySelector('.crew'), board = root.querySelector('.board'), card = w => board.querySelector(`[data-a="${w.i}"]`);
  function pose(p, cls = '', secs = 1) { const put = (p, c) => { crew.querySelector('.art').outerHTML = heroArt(who, p); crew.className = 'crew ' + c; }; put(p, cls); clearTimeout(tm); tm = setTimeout(() => put('stand', ''), secs * 1000); }
  function boards(list, read) { board.innerHTML = shuffle(list).map(a => `<button data-a="${a.i}" aria-label="${read ? '' : 'Picture'}">${read ? `<span>${esc(a.text)}</span>` : wordArt(a)}</button>`).join(''); board.classList.toggle('read', !!read); }
  // Words for the board: missed ones, then new ones. Look-alikes stay apart.
  const deal = () => { const rank = w => late.has(w) ? 0 : seen.has(w) ? 2 : 1, order = shuffle(WORDS).sort((a, b) => rank(a) - rank(b)), out = []; for (const w of order) if (out.length < 6 && !out.some(o => near(o, w))) out.push(w); for (const w of order) if (out.length < 6 && !out.includes(w)) out.push(w); return out; };
  function press(a) {
    if (!open || open.done) return;
    if (!open.real || !open.list.includes(a)) { open.done = 'bad'; pose('fall', 'oops', 1.4); sfx.bad(); return; }
    open.did.add(a); card(a).classList.add('right'); if (open.did.size === open.list.length) open.done = 'ok'; else { pose('clap', 'yes', 1); sfx.tap(); }
  }
  const tap = b => { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); press(WORDS[+b.dataset.a]); };
  const down = e => { const b = e.target.closest('button[data-a]'); if (b) { e.preventDefault(); audio.unlock(); tap(b); } }, key = e => { const b = +e.key > 0 && !e.repeat && board.querySelectorAll('button')[+e.key - 1]; if (b) tap(b); };
  root.addEventListener('pointerdown', down); addEventListener('keydown', key);
  async function play() {
    ui.hud([h], 'hearts'); music.play('says'); acts = deal(); boards(acts.slice(0, 4)); ui.captain('shout', lineText('x:i_says')); await clock.wait(say('x:i_says') + .3); await ui.countdown(); let tricks = 0, last = null, streak = 0;
    for (let n = 0; n < ROUNDS && h.hearts > 0; n++) {
      if (n && n % 4 === 0) { acts = deal(); if (n > 4) { ui.captain('laugh', lineText('x:faster')); await clock.wait(say('x:faster')); } boards(acts, n === 12 || (n === 8 && LEVEL.read > .4)); music.rate = 1 + n * .018; sfx.boing(); await clock.wait(1.3); }
      const set = (n < 4 ? acts.slice(0, 4) : acts).filter(a => a !== last), trick = n > 1 && tricks < 2 && Math.random() < .35, two = n >= LEVEL.twoFrom && Math.random() < LEVEL.two; tricks = trick ? tricks + 1 : 0;
      const rank = w => late.has(w) ? 0 : seen.has(w) ? 2 : 1, list = shuffle(set).sort((a, b) => rank(a) - rank(b)).slice(0, two ? 2 : 1); last = list[0]; list.forEach(w => seen.add(w));
      const keys = [...(trick ? [] : ['x:csays']), ...list.map(w => 'w:' + w.i)], text = (trick ? '' : 'Captain says: ') + list.map(w => w.text).join(' + '), pace = PACE[save.speed] * LEVEL.pace * Math.max(.55, 1 - n * .028);
      const o = open = { real: !trick, list, did: new Set(), done: null }; board.querySelectorAll('.right').forEach(b => b.classList.remove('right'));
      ui.captain(trick ? pick(['shout', 'point', 'sneaky']) : pick(['shout', 'point']), save.words ? text + '!' : '👂', keys); const v = say(...keys), time = trick ? v + 1.35 * pace + .3 : v + (2.9 + (two ? 1.4 : 0)) * pace;
      let t = time; while (t > 0 && !o.done) { await clock.wait(.05); t -= .05; ui.timer(t / time); }
      open = null; ui.timer(0); const ok = trick ? !o.done : o.done === 'ok';
      if (ok) {
        h.score++; h.right++; ui.tag(crew, trick ? 'Clever!' : 'Yes!', 'good'); pose(trick ? 'clap' : cheer(), 'yes', 1.2); sfx.good(); if (!trick) list.forEach(w => { ui.sticker(w); late.delete(w); });
        const line = trick ? 'x:done' : 'x:good'; ui.captain('thumb', lineText(line)); await clock.wait(say(line) + .25);
        if (++streak % 3 === 0 && h.hearts < 3) { h.hearts++; ui.tag(crew, '+1 ♥', 'huge'); sfx.power(); }
      } else {
        streak = 0; h.hearts--; ui.score([h]); ui.tag(crew, o.done ? 'Oh no!' : 'Too slow!', 'bad'); if (!o.done) { pose('sleep', 'oops', 1.4); sfx.bad(); } await clock.wait(.6);
        if (trick) { ui.captain('laugh', lineText('x:trick')); await clock.wait(say('x:trick') + .2); }
        else { list.forEach(w => { ui.missed(w); late.add(w); card(w).classList.add('right'); }); ui.captain('point', list.map(w => w.text).join(' + '), keys.slice(1)); await clock.wait(say('x:this', ...keys.slice(1)) + 1); }
      }
      ui.score([h]); await clock.wait(Math.max(.15, .5 - n * .02));
    }
    if (h.hearts <= 0) { ui.captain('laugh', lineText('x:bye')); await clock.wait(say('x:bye') + .3); }
    return { right: h.right, total: ROUNDS };
  }
  return { play, update() {}, end() { root.removeEventListener('pointerdown', down); removeEventListener('keydown', key); clearTimeout(tm); root.hidden = true; root.innerHTML = ''; }, heroes: [h], peek: () => open && { real: open.real, list: open.list.map(w => w.i) } };
}
