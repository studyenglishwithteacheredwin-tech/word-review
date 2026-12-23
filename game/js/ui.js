// Everything drawn over the game: captain, scores, timer, stickers.
import { POSES, HEROES, WORDS } from './data.js';
import { $, clock, say, sfx, save, store, music } from './core.js';

const CAP = { shout: 0, point: 1, sneaky: 2, laugh: 3, angry: 4, thumb: 5 };
export const heroArt = (who, pose) => `<i class="art" style="--x:${POSES[pose] % 12};--y:${who}"></i>`;
export const wordArt = w => w.label ? `<b class="pic num" style="color:${w.color}">${w.label}</b>` : `<img class="pic" src="${w.img}" alt="">`;
let kind = 'stars', shown = '', said = [];
export const ui = {
  missedWords: new Set(), newStickers: new Set(),
  captain(face, text, keys = []) { const c = $('#cap'); c.hidden = false; $('#capart').style.cssText = `--x:${CAP[face] % 3};--y:${Math.floor(CAP[face] / 3)}`; c.classList.remove('talk', 'shows'); void c.offsetWidth; c.classList.add('talk'); c.classList.toggle('long', text.length > 34); $('#line').textContent = text; said = keys; },
  captainShows(face, w, name) { this.captain(face, '', name ? ['w:' + w.i] : []); $('#cap').classList.add('shows'); $('#line').innerHTML = wordArt(w); if (name) $('#line').append(w.text); },
  hud(heroes, k) { kind = k; shown = ''; $('#hud').hidden = false; $('#hud').innerHTML = heroes.filter(h => h.human >= 0).map((h, i) => `<div class="chip me" data-i="${i}" style="--c:${HEROES[h.who].color}">${heroArt(h.who, 'stand')}<b></b></div>`).join(''); this.score(heroes); },
  score(heroes) { const s = heroes.map(h => kind === 'hearts' ? h.hearts + ':' + h.score : h.score).join(); if (s === shown) return; shown = s; heroes.forEach((h, i) => { const c = $(`#hud [data-i="${i}"]`); if (!c) return; c.lastChild.innerHTML = kind === 'hearts' ? `<u>${'♥'.repeat(Math.max(0, h.hearts))}<s>${'♥'.repeat(3 - Math.max(0, h.hearts))}</s></u>` : `★ ${h.score}`; c.classList.toggle('dead', kind === 'hearts' && h.hearts <= 0); }); },
  timer(v) { $('#timer i').style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`; $('#timer').classList.toggle('low', v < .3); },
  banner(t) { const b = $('#banner'); b.textContent = t; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); },
  tag(el, t, cls) { if (!el) return; const d = document.createElement('div'); d.className = 'pop in ' + cls; d.textContent = t; el.append(d); setTimeout(() => d.remove(), 1100); },
  async countdown() { for (const [t, k] of [['3', 'three'], ['2', 'two'], ['1', 'one']]) { this.banner(t); say('x:' + k); sfx.tick(); await clock.wait(.72); } this.banner('Go!'); say('x:go'); sfx.good(); await clock.wait(.55); },
  sticker(w) { if (!save.stickers[w.key]) this.newStickers.add(w); save.stickers[w.key] = (save.stickers[w.key] || 0) + 1; store(); this.missedWords.delete(w); },
  missed(w) { this.missedWords.add(w); },
  reset() { this.missedWords.clear(); this.newStickers.clear(); },
  hide() { for (const s of ['#cap', '#hud']) $(s).hidden = true; this.timer(0); $('#banner').classList.remove('go'); },
  words: list => list.map(w => `<button data-w="${w.i}" class="${save.stickers[w.key] ? 'got' : ''}">${wordArt(w)}<span>${w.text.replace(/&/g, '&amp;')}</span></button>`).join(''),
  book() { $('#count').textContent = `${WORDS.filter(w => save.stickers[w.key]).length} of ${WORDS.length} stickers`; $('#stickers').innerHTML = this.words(WORDS); }
};
$('#bubble').addEventListener('click', () => { if (said.length) say(...said); });
