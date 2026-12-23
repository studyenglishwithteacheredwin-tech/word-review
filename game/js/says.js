// CAPTAIN SAYS: tap the picture only when you hear "Captain says".
import { WORDS, HEROES, LEVEL, lineText, near } from './data.js';
import { clock, rnd, pick, shuffle, say, sfx, music, save, audio, $ } from './core.js';
import { ui, heroArt, wordArt } from './ui.js';

const PACE = { easy: 1.5, normal: 1.1, fast: .8 }, SLIP = { easy: .24, normal: .14, fast: .07 };
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export function makeSays(players) {
  const heroes = players.map(p => ({ who: p.hero, human: p.human, hearts: 3, score: 0, right: 0, state: 'ok' })), root = $('#says'), humans = heroes.filter(h => h.human >= 0).sort((a, b) => a.human - b.human); let open = null, acts = []; const seen = new Set(), cheer = () => pick(['jump', 'clap', 'sing', 'wave', 'kick']);
  root.hidden = false; root.style.setProperty('--n', humans.length);
  root.innerHTML = `<div id="deck">${heroes.map((h, i) => `<div class="crew" data-i="${i}" style="--c:${HEROES[h.who].color}">${heroArt(h.who, 'stand')}<em>${h.human >= 0 ? 'You' : HEROES[h.who].name}</em></div>`).join('')}</div><div id="boards">${humans.map((h, i) => `<div class="board" data-h="${heroes.indexOf(h)}" style="--c:${HEROES[h.who].color}"></div>`).join('')}</div>`;
  const crew = i => root.querySelector(`.crew[data-i="${i}"]`);
  function pose(h, p, cls = '', secs = 1) { const el = crew(heroes.indexOf(h)); if (!el) return; el.querySelector('.art').outerHTML = heroArt(h.who, p); el.className = 'crew ' + cls + (h.hearts <= 0 ? ' out' : ''); clearTimeout(h.tm); h.tm = setTimeout(() => { if (h.hearts > 0 && crew(heroes.indexOf(h))) { el.querySelector('.art').outerHTML = heroArt(h.who, 'stand'); el.className = 'crew'; } }, secs * 1000); }
  function boards(list, read) { root.querySelectorAll('.board').forEach(b => { b.innerHTML = shuffle(list).map(a => `<button data-a="${a.i}" aria-label="${read ? '' : 'Picture'}">${read ? `<span>${esc(a.text)}</span>` : wordArt(a)}</button>`).join(''); b.classList.toggle('read', !!read); }); }
  // Words for the board: ones not used yet come first, and look-alikes stay apart.
  const deal = () => { const order = [...shuffle(WORDS.filter(w => !seen.has(w))), ...shuffle(WORDS.filter(w => seen.has(w)))], out = []; for (const w of order) if (out.length < 6 && !out.some(o => near(o, w))) out.push(w); for (const w of order) if (out.length < 6 && !out.includes(w)) out.push(w); return out; };
  function press(h, a) {
    if (!open || h.hearts <= 0 || h.done) return; h.did.push(a); const ok = open.real && open.list.includes(a);
    if (!ok) { h.done = 'bad'; pose(h, 'fall', 'oops', 1.4); if (h.human >= 0 && open.real) open.list.forEach(w => ui.missed(w)); sfx.bad(); lose(h); }
    else if (open.list.every(x => h.did.includes(x))) { h.done = 'ok'; open.n++; const p = open.n === 1 ? 3 : 2; h.score += p; h.right++; pose(h, cheer(), 'yes', 1.3); if (h.human >= 0) open.list.forEach(w => ui.sticker(w)); sfx.good(); ui.tag(crew(heroes.indexOf(h)), open.n === 1 ? 'First! +3' : '+2', 'good'); } else { pose(h, 'clap', 'yes', 1); sfx.tap(); }
    ui.score(heroes);
  }
  function lose(h) { h.hearts--; ui.tag(crew(heroes.indexOf(h)), h.hearts > 0 ? '−1 ♥' : 'Out!', 'bad'); if (h.hearts <= 0) { h.outAt = clock.t; h.state = 'gone'; clearTimeout(h.tm); setTimeout(() => crew(heroes.indexOf(h))?.classList.add('out'), 500); root.querySelector(`.board[data-h="${heroes.indexOf(h)}"]`)?.classList.add('off'); } ui.score(heroes); }
  const down = e => { const b = e.target.closest('button[data-a]'); if (!b) return; e.preventDefault(); audio.unlock(); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); press(heroes[+b.closest('.board').dataset.h], WORDS[+b.dataset.a]); };
  const key = e => { const n = +e.key; if (humans.length === 1 && n > 0) { const b = root.querySelectorAll('.board button')[n - 1]; if (b && !e.repeat) { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); press(humans[0], WORDS[+b.dataset.a]); } } };
  root.addEventListener('pointerdown', down); addEventListener('keydown', key);
  async function play() {
    ui.hud(heroes, 'hearts'); music.play('says'); acts = deal(); boards(acts.slice(0, 4)); ui.captain('shout', lineText('x:i_says')); await clock.wait(say('x:i_says') + .3); await ui.countdown(); let tricks = 0, last = '';
    for (let n = 0; n < 20; n++) {
      const live = heroes.filter(h => h.hearts > 0); if (live.length <= 1 || !live.some(h => h.human >= 0)) break;
      if (n && n % 4 === 0) { acts = deal(); if (n > 4) { ui.captain('laugh', lineText('x:faster')); await clock.wait(say('x:faster')); } boards(acts, n === 12 || (n === 8 && LEVEL.read > .4)); music.rate = 1 + n * .018; sfx.boing(); await clock.wait(1.3); }
      const set = n < 4 ? acts.slice(0, 4) : acts, trick = n > 1 && tricks < 2 && Math.random() < .4, two = n >= LEVEL.twoFrom && Math.random() < LEVEL.two; tricks = trick ? tricks + 1 : 0;
      const list = shuffle(set.filter(a => a !== last)).slice(0, two ? 2 : 1); last = list[0]; list.forEach(w => seen.add(w));
      const keys = [...(trick ? [] : ['x:csays']), ...list.map(w => 'w:' + w.i)], text = (trick ? '' : 'Captain says: ') + list.map(w => w.text).join(' + '), pace = PACE[save.speed] * LEVEL.pace * Math.max(.55, 1 - n * .028);
      heroes.forEach(h => { h.did = []; h.done = null; }); open = { real: !trick, list, n: 0 };
      ui.captain(trick ? pick(['shout', 'point', 'sneaky']) : pick(['shout', 'point']), save.words ? text + '!' : '👂', keys); const v = say(...keys), time = trick ? v + 1.35 * pace + .3 : v + (2.9 + (two ? 1.4 : 0)) * pace;
      for (const h of live) if (h.human < 0) { const slip = Math.random() < SLIP[save.speed] * LEVEL.cpu; if (trick ? slip : true) { const right = trick || !slip, at = v * .8 + rnd(.35, 1.25) * pace; if (right) list.forEach((a, i) => clock.after(Math.min(time - .1, at + i * .4), () => press(h, a))); else if (Math.random() < .6) clock.after(at, () => press(h, pick(set.filter(a => !list.includes(a))))); } }
      let t = time; while (t > 0 && (trick || live.some(h => !h.done))) { await clock.wait(.05); t -= .05; ui.timer(trick ? Math.max(0, t / time) : t / time); }
      const o = open; open = null; ui.timer(0); await clock.wait(.25);
      if (trick) { const got = live.filter(h => h.done === 'bad'); live.filter(h => !h.done).forEach(h => { h.score += 1; h.right++; pose(h, 'clap', 'yes', 1); ui.tag(crew(heroes.indexOf(h)), 'Clever! +1', 'good'); }); if (got.length) { ui.captain('laugh', lineText('x:trick')); await clock.wait(say('x:trick') + .2); } else { sfx.good(); ui.captain('angry', lineText('x:done')); await clock.wait(say('x:done') + .2); } }
      else { live.filter(h => !h.done).forEach(h => { ui.tag(crew(heroes.indexOf(h)), 'Too slow!', 'bad'); pose(h, 'sleep', 'oops', 1.2); lose(h); if (h.human >= 0) o.list.forEach(w => ui.missed(w)); }); if (live.some(h => h.human >= 0 && h.done !== 'ok')) sfx.bad(); else if (o.n) { ui.captain('thumb', lineText('x:good')); } await clock.wait(.75); }
      ui.score(heroes); await clock.wait(Math.max(.15, .5 - n * .02));
    }
    return heroes.map(h => ({ who: h.who, human: h.human, key: (h.hearts > 0 ? 1e6 + h.hearts * 1e4 : (h.outAt || 0) * 1e3) + h.score, score: h.score, hearts: Math.max(0, h.hearts) }));
  }
  return { play, update() {}, end() { root.removeEventListener('pointerdown', down); removeEventListener('keydown', key); heroes.forEach(h => clearTimeout(h.tm)); root.hidden = true; root.innerHTML = ''; }, heroes, peek: () => open && { real: open.real, list: open.list.map(w => w.i) } };
}
