// All four Word Review apps (Starters, Movers, Flyers, KET) run this file. Each index.html sets window.BOOK first.
(() => {
  const app = document.getElementById('app');
  const BOOK = window.BOOK, BASE = 'data/' + BOOK.id + '/', KEY = BOOK.key;   // set in each book's index.html
  let INDEX = null, THUMBS = {}, cache = {};
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const known = u => store.get(KEY + 'known-u' + u, []);
  // Words missed in Listen, Spell or Test, from any unit. A word leaves the list after two right answers.
  const tricky = () => store.get(KEY + 'tricky', {});
  function mark(w, u, ok) {
    const t = tricky(), k = u + '|' + w.en;
    if (!ok) t[k] = 2; else if (t[k] > 1) t[k]--; else if (t[k]) delete t[k]; else return;
    store.set(KEY + 'tricky', t);
  }
  let turn = 0;   // goes up when the child leaves a screen, so a round left behind can't go on or speak
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = n => String(n).padStart(2, '0');

  // ---------- audio ----------
  let player = null;
  function play(src) {
    return new Promise(res => {
      try { if (player) { player.pause(); } } catch (e) {}
      player = new Audio(src);
      player.onended = () => res(true);
      player.onerror = () => res(false);
      const p = player.play();
      if (p && p.catch) p.catch(() => res(false));
    });
  }
  // ---------- sound of the week: each spelling + a word from this unit, tap to hear it ----------
  function soundMatch(w, p, loose) {
    const s = w.en.toLowerCase(), t = w.tricky;
    if (/^[a-z]_e$/.test(p)) {   // magic e: the highlighted vowel, then one consonant, then e
      const re = new RegExp(p[0] + '[^aeiou ]e', 'g'); let m;
      while ((m = re.exec(s))) if (loose || (t && t[0] === m.index)) return [m.index, 1, m.index + 2];
      return null;
    }
    if (/·$/.test(p)) return t && t[1] === 1 && s[t[0]] === p[0] ? [t[0], 1] : null;   // open syllable, e.g. o· in "open"
    if (t && s.substr(t[0], t[1]) === p) return [t[0], p.length];
    if (loose) { const i = s.indexOf(p); if (i >= 0) return [i, p.length]; }
    return null;
  }
  function soundExamples() {
    const used = new Set();
    return U.sound.map(p => {
      let best = null;
      for (const pass of [0, 1]) {
        for (const w of U.words) {
          if (used.has(w.en)) continue;
          const m = soundMatch(w, p, pass === 1);
          if (m) { best = { w, m }; break; }
        }
        if (best) break;
      }
      if (best) used.add(best.w.en);
      return { p, ex: best };
    });
  }
  function hl(en, m) {
    const parts = [[0, m[0], 0], [m[0], m[0] + m[1], 1]];
    if (m[2] != null) parts.push([m[0] + m[1], m[2], 0], [m[2], m[2] + 1, 1], [m[2] + 1, en.length, 0]);
    else parts.push([m[0] + m[1], en.length, 0]);
    return parts.map(([a, b, on]) => on ? `<b>${esc(en.slice(a, b))}</b>` : esc(en.slice(a, b))).join('');
  }
  function soundBox() {
    if (!U.sound || !U.sound.length) return '';
    const ex = soundExamples();
    const chips = ex.map((e, i) => e.ex
      ? `<button class="chip" data-i="${i}" aria-label="Hear ${esc(e.ex.w.en)}"><span class="l">${esc(e.p.replace('_', '–').replace('·', ''))}</span><span class="w">${hl(e.ex.w.en, e.ex.m)}</span>🔊</button>`
      : `<span class="chip"><span class="l">${esc(e.p.replace('_', '–').replace('·', ''))}</span></span>`).join('');
    setTimeout(() => app.querySelectorAll('.sound .chip[data-i]').forEach(b => b.onclick = async () => {
      const w = ex[+b.dataset.i].ex.w;
      app.querySelectorAll('.sound .chip').forEach(x => x.classList.remove('on')); b.classList.add('on');
      await play(w.slow || w.audio); b.classList.remove('on');
    }));
    return `<div class="sound"><span class="k">Sound of the week · Âm của tuần</span><span class="nm">${esc(U.sound_name)}</span>
      <div class="chips">${chips}</div>
      <span class="hint">Tap a word to hear the sound. Say it with the pink letters. · Chạm vào từ để nghe âm. Đọc to phần chữ màu hồng.</span></div>`;
  }
  function stop() { turn++; try { if (player) player.pause(); } catch (e) {} }

  // ---------- data ----------
  async function getJSON(path) {
    const r = await fetch(BASE + path);
    if (!r.ok) throw new Error(path + ' ' + r.status);
    return r.json();
  }
  async function unitData(u) {
    if (!cache[u]) cache[u] = await getJSON('u' + pad(u) + '.json');
    return cache[u];
  }

  // ---------- helpers ----------
  function wordHTML(w) {
    const en = w.en.split('/')[0];
    const all = w.en.includes('/') ? w.en.replace('/', ' / ') : w.en;
    if (!w.tricky || w.en.includes('/')) return esc(all);
    const [a, n] = w.tricky;
    return esc(en.slice(0, a)) + '<span class="tr">' + esc(en.slice(a, a + n)) + '</span>' + esc(en.slice(a + n));
  }
  function picHTML(w, cls = 'pic') {
    if (w.label) return `<div class="${cls}"><div class="num" style="color:${w.color}">${esc(w.label)}</div></div>`;
    return `<div class="${cls}"><img src="${w.img}" alt=""></div>`;
  }
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function topBar(title, sub, back) {
    return `<div class="top">${back ? `<button class="back" id="back" aria-label="Back to units">‹</button>` : ''}
      <div><h1>${esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div></div>`;
  }

  // ---------- home ----------
  function home() {
    stop();
    const units = INDEX.units;
    const totK = units.reduce((a, x) => a + known(x.unit).length, 0), totN = units.reduce((a, x) => a + x.n, 0);
    app.innerHTML = `
      <div class="top"></div>
      <div class="hero"><b>${esc(BOOK.name)}</b><span>Look · Listen · Say · Test yourself<br>Nhìn · Nghe · Nói · Tự kiểm tra</span></div>
      <div class="total"><span>${units.length} units · ${totN} words</span><span class="stars">★ ${totK}/${totN} known · đã thuộc</span></div>
      ${Object.keys(tricky()).length ? `<button class="tricky" id="tricky"><span class="c">${Object.keys(tricky()).length}</span><span><b>My tricky words</b><span>Practise the words you missed · Luyện lại các từ sai</span></span><span class="go">▶</span></button>` : ''}
      <div class="units">
        ${units.map(x => {
          const k = known(x.unit).length;
          const t = THUMBS[x.unit] ? `<img src="${THUMBS[x.unit]}" alt="">` : `<div class="ph">${BOOK.labels[x.unit] || x.unit}</div>`;
          return `<button class="unit" data-u="${x.unit}">${t}
            <div><div class="t">Unit ${x.unit} · ${esc(x.title)}</div><div class="n">${x.n} words · ${x.n} từ</div>
            <div class="bar"><i style="width:${Math.round(100 * k / x.n)}%"></i></div></div>
            <div class="stars">★ ${k}/${x.n}</div></button>`;
        }).join('')}
      </div>
      <div class="foot">Tap a unit to start · Chạm vào một bài để bắt đầu</div>`;
    const last = app.querySelector(`.unit[data-u="${store.get(KEY + 'lastUnit', 0)}"]`);
    if (last) last.scrollIntoView({ block: 'center' }); else window.scrollTo(0, 0);
    const tr = app.querySelector('#tricky'); if (tr) tr.onclick = () => { location.hash = 'tricky'; };
    app.querySelectorAll('.unit').forEach(el => el.onclick = () => { location.hash = 'u' + pad(el.dataset.u); });
  }

  // ---------- unit shell ----------
  let U = null, mode = 'learn';
  async function openUnit(u, m) {
    stop();
    app.innerHTML = topBar('Unit ' + u, '', true) + `<div class="loading">Loading… · Đang tải…</div>`;
    app.querySelector('#back').onclick = () => { location.hash = 'home'; };
    try { U = await unitData(u); } catch (e) {
      app.innerHTML = topBar('Unit ' + u, '', true) + `<div class="loading">This unit didn't load. Check the internet and tap the unit again.<br>Không tải được. Kiểm tra mạng và thử lại.</div>`;
      app.querySelector('#back').onclick = () => { location.hash = 'home'; };
      return;
    }
    mode = m || 'learn';
    renderUnit();
  }
  const gamesHTML = () => `<button class="playgames" id="playgames"><img src="${BOOK.root}game/icon.png" alt=""><span>Play the word games<small>Chơi game với các từ trong bài</small></span><span class="go">▶</span></button>`;
  function bindGames() { const b = app.querySelector('#playgames'); if (b) b.onclick = () => { fromUnit = true; location.hash = 'u' + pad(U.unit) + '-play'; }; }
  function renderUnit() {
    window.scrollTo(0, 0);
    const k = known(U.unit).length, first = mode === 'learn';   // the games, sounds and phrases stay off the practice screens, so the answers fit on a phone
    app.innerHTML = topBar(`Unit ${U.unit} · ${U.title}`, `★ ${k}/${U.words.length} known · đã thuộc`, true) + `
      ${first ? gamesHTML() : ''}
      <div class="modes" role="group" aria-label="Mode">
        <button data-m="learn" aria-pressed="${mode === 'learn'}">Learn<small>Học từ</small></button>
        <button data-m="listen" aria-pressed="${mode === 'listen'}">Listen<small>Nghe, chọn</small></button>
        <button data-m="spell" aria-pressed="${mode === 'spell'}">Spell<small>Đánh vần</small></button>
        <button data-m="test" aria-pressed="${mode === 'test'}">Test<small>Kiểm tra</small></button>
      </div>
      <div id="stage"></div>
      ${first ? soundBox() : ''}
      ${first && U.phrases && U.phrases.length ? `<div class="phr"><span class="k">Useful phrases · Cụm từ hay dùng</span>${U.phrases.map(p => `<div><b>${esc(p[0])}</b> <span>${esc(p[1])}</span></div>`).join('')}</div>` : ''}`;
    app.querySelector('#back').onclick = () => { location.hash = 'home'; };
    bindGames();
    app.querySelectorAll('.modes button').forEach(el => el.onclick = () => { stop(); mode = el.dataset.m; renderUnit(); });
    ({ learn, listen, spell, test })[mode](app.querySelector('#stage'));
  }

  // ---------- learn ----------
  function learn(st) {
    let i = 0, auto = false;
    function draw() {
      const w = U.words[i];
      st.innerHTML = `<div class="card">
        ${picHTML(w)}
        <div class="word">${wordHTML(w)}</div>
        ${w.ipa ? `<div class="ipa">${esc(w.ipa)}</div>` : ''}
        ${w.syl ? `<div class="syl">${esc(w.syl.replace(/·/g, ' · '))}</div>` : ''}
        <div class="vi">${esc(w.vi)}</div>
        ${w.ex ? `<div class="ex">${esc(w.ex).replace(/\[([^\]]+)\]/g, '<b>$1</b>')}</div>` : ''}
        <div class="row"><button class="btn play" id="say">🔊 Listen</button>
          <button class="btn turtle" id="slow" aria-label="Listen slowly">🐢 Slow</button></div>
        <div class="nav"><button class="arrow" id="prev" aria-label="Previous word" ${i === 0 ? 'disabled' : ''}>‹</button>
          <button class="btn ghost" id="all" style="min-height:44px;font-size:16px">${auto ? '■ Stop' : '▶ Play all'} <span class="count">${i + 1} / ${U.words.length}</span></button>
          <button class="arrow" id="next" aria-label="Next word" ${i === U.words.length - 1 ? 'disabled' : ''}>›</button></div>
        <div class="hint">Listen, say it, then write it in your book. · Nghe, nói, rồi viết vào sách.</div></div>`;
      st.querySelector('#say').onclick = () => play(w.audio);
      st.querySelector('#slow').onclick = () => play(w.slow || w.audio);
      st.querySelector('#prev').onclick = () => { stop(); auto = false; i--; draw(); play(U.words[i].audio); };
      st.querySelector('#next').onclick = () => { stop(); auto = false; i++; draw(); play(U.words[i].audio); };
      st.querySelector('#all').onclick = () => { if (auto) { auto = false; stop(); draw(); } else { stop(); auto = true; i = 0; run(); } };
    }
    async function run() {
      const me = turn;
      while (auto && i < U.words.length) {
        draw();
        const ok = await play(U.words[i].audio);
        if (!auto || me !== turn) return;
        if (!ok) { auto = false; draw(); return; }
        await new Promise(r => setTimeout(r, 700));
        if (!auto || me !== turn) return;
        if (i < U.words.length - 1) i++; else { auto = false; draw(); return; }
      }
    }
    draw();
  }

  // ---------- practice rounds: Listen, Spell and My tricky words ----------
  // A task is { w, u, all, kind }: the word, its unit, that unit's words, and 'listen' or 'spell'.
  // A missed word is shown and said, then comes back a little later until it is right (at most twice more).
  const tasks = (d, kind) => d.words.map(w => ({ w, u: d.unit, all: d.words, kind }));
  const sameMeaning = (a, b) => { const p = s => s.toLowerCase().split(/[,;/]/).map(x => x.trim()); return p(a.vi).some(x => p(b.vi).includes(x)); };
  const sameSound = (a, b) => a.audio === b.audio;   // "practise" and "practice"
  function practice(st, list, end) {
    const me = ++turn, queue = list.map((t, n) => ({ ...t, n, back: 0 })), marks = list.map(() => ''), missed = [];
    let pos = 0;
    const live = () => me === turn && st.isConnected;
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const head = t => `<div class="steps" role="img" aria-label="Word ${t.n + 1} of ${list.length}">${marks.map((m, k) => `<i class="${k === t.n ? 'now' : m}"></i>`).join('')}</div>
      ${t.back ? '<div class="again-note">Try this one again · Thử lại từ này</div>' : ''}`;
    function finished(t, ok) {
      if (!t.back) { mark(t.w, t.u, ok); marks[t.n] = ok ? 'ok' : 'back'; if (!ok) missed.push(t.w); }
      if (!ok && t.back < 2) queue.splice(Math.min(queue.length, pos + 3), 0, { ...t, back: t.back + 1 });
      pos++; next();
    }
    function next() {
      if (!live()) return;
      if (pos < queue.length) { (queue[pos].kind === 'spell' ? askSpell : askListen)(queue[pos]); return; }
      const right = marks.filter(m => m === 'ok').length;
      st.innerHTML = `<div class="card done"><div class="big">${right} / ${list.length}</div>
        <div>${right === list.length ? 'Perfect! · Tuyệt vời!' : 'Good work! · Làm tốt lắm!'}</div>
        <div class="hint">Right on the first try · Đúng ngay lần đầu</div>
        ${missed.length ? `<div>Listen to these again: · Nghe lại các từ này:</div><div class="wordlist">${missed.map((w, k) => `<button data-k="${k}">🔊 ${esc(w.en)}</button>`).join('')}</div>` : ''}
        <div class="row"><button class="btn blue" id="again">Play again · Chơi lại</button></div>${end.games ? gamesHTML() : ''}</div>`;
      st.querySelectorAll('.wordlist button').forEach(b => b.onclick = () => play(missed[+b.dataset.k].audio));
      st.querySelector('#again').onclick = end.again;
      if (end.games) bindGames();
    }
    function askListen(t) {
      const near = shuffle(t.all.filter(x => x !== t.w && !sameMeaning(x, t.w) && !sameSound(x, t.w)));   // never two right pictures, such as "kid" and "child"
      const opts = shuffle([t.w, ...near.slice(0, 3)]);
      let ok = true, over = false;
      st.innerHTML = `<div class="card">${head(t)}
        <div class="row"><button class="btn play" id="hear">🔊 Listen again</button><button class="btn turtle" id="hslow" aria-label="Listen slowly">🐢</button></div>
        <div class="hint">Tap the right picture · Chạm vào tranh đúng</div>
        <div class="choices">${opts.map((w, k) => `<button class="choice" data-k="${k}" aria-label="Picture ${k + 1}">${w.label ? `<div class="num" style="color:${w.color}">${esc(w.label)}</div>` : `<img src="${w.img}" alt="">`}</button>`).join('')}</div></div>`;
      st.querySelector('#hear').onclick = () => { if (!over) play(t.w.audio); };
      st.querySelector('#hslow').onclick = () => { if (!over) play(t.w.slow || t.w.audio); };
      st.querySelectorAll('.choice').forEach(el => el.onclick = async () => {
        if (over) return;
        const w = opts[+el.dataset.k];
        el.insertAdjacentHTML('beforeend', `<span class="cap">${esc(w.en)}</span>`);   // the written word, for the picture they tapped
        if (w !== t.w) { ok = false; el.classList.add('no'); el.disabled = true; play(t.w.audio); return; }
        over = true; el.classList.add('ok');
        await Promise.all([Promise.race([play(t.w.audio), wait(2500)]), wait(900)]);
        if (live()) finished(t, ok);
      });
      play(t.w.audio);
    }
    function askSpell(t) {
      const w = t.w, chars = [...w.en.split('/')[0]], isLetter = c => /\p{L}/u.test(c);
      const tiles = shuffle(chars.map((c, i) => ({ c, i })).filter(x => isLetter(x.c)));
      if (tiles.length > 1 && tiles.every((x, k) => k === 0 || x.i > tiles[k - 1].i)) tiles.reverse();   // never show it already in order
      let at = chars.findIndex(isLetter), wrong = 0, slips = 0;
      st.innerHTML = `<div class="card">${head(t)}
        <div class="row" style="align-items:center;flex-wrap:nowrap">${picHTML(w, 'pic small')}<div style="display:grid;gap:8px;justify-items:center"><div class="vi">${esc(w.vi)}</div><div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn ghost" id="hear" aria-label="Listen">🔊</button><button class="btn turtle" id="hslow" aria-label="Listen slowly">🐢</button></div></div></div>
        <div class="slots" style="--s:${Math.max(16, Math.min(36, Math.floor(((st.clientWidth || 300) - 36) / chars.length) - 4))}px">${chars.map((c, i) => isLetter(c) ? `<div class="slot" data-i="${i}"></div>` : c === ' ' ? '<div class="slot gap"></div>' : `<div class="slot fixed">${esc(c)}</div>`).join('')}</div>
        <div class="tiles" style="--t:${tiles.length > 8 ? 38 : 46}px">${tiles.map((x, k) => `<button class="tile" data-k="${k}" aria-label="letter ${esc(x.c)}">${esc(x.c)}</button>`).join('')}</div>
        <div class="hint">Tap the letters in order · Chạm các chữ cái theo thứ tự</div></div>`;
      st.querySelector('#hear').onclick = () => play(w.audio);
      st.querySelector('#hslow').onclick = () => play(w.slow || w.audio);
      const buttons = [...st.querySelectorAll('.tile')], same = (a, b) => a.toLowerCase() === b.toLowerCase();
      buttons.forEach((el, k) => el.onclick = async () => {
        if (at >= chars.length) return;
        if (!same(tiles[k].c, chars[at])) {
          wrong++; slips++;
          el.classList.remove('no'); void el.offsetWidth; el.classList.add('no');
          if (slips >= 2) buttons.find((b, j) => !b.disabled && same(tiles[j].c, chars[at])).classList.add('help');   // stuck: show the next letter
          return;
        }
        const slot = st.querySelector(`.slot[data-i="${at}"]`);
        slot.textContent = chars[at]; slot.classList.add('fill');
        el.disabled = true; slips = 0; buttons.forEach(b => b.classList.remove('help', 'no'));
        at++; while (at < chars.length && !isLetter(chars[at])) at++;
        if (at < chars.length) return;
        await Promise.all([Promise.race([play(w.audio), wait(2500)]), wait(1100)]);
        if (live()) finished(t, wrong < 2);   // one slip of the finger is fine
      });
      play(w.audio);
    }
    next();
  }
  // the first sound needs a tap (phone browsers)
  function ready(st, html, go) { st.innerHTML = `<div class="card"><div class="hint">${html}</div><button class="btn play" id="go">▶ Start · Bắt đầu</button></div>`; st.querySelector('#go').onclick = go; }
  // words on the tricky list come first, then the rest in a new order each time
  function chosen(kind, n) { const t = tricky(); return shuffle(shuffle(tasks(U, kind)).sort((a, b) => ((b.u + '|' + b.w.en) in t) - ((a.u + '|' + a.w.en) in t)).slice(0, n)); }
  function listen(st) {
    const go = () => practice(st, chosen('listen', 10), { again: go, games: true });
    ready(st, 'You will hear a word. Tap its picture.<br>Em sẽ nghe một từ. Chạm vào tranh đúng.', go);
  }
  function spell(st) {
    const go = () => practice(st, chosen('spell', 8), { again: go, games: true });
    ready(st, 'Look, listen, then spell the word with the letters.<br>Nhìn, nghe, rồi ghép chữ cái thành từ.', go);
  }

  // ---------- my tricky words: up to 6 words from any unit, heard first, then spelled ----------
  async function openTricky() {
    stop();
    const me = turn, bar = topBar('My tricky words', 'Words you missed · Các từ em làm sai', true), back = () => { app.querySelector('#back').onclick = () => { location.hash = 'home'; }; };
    app.innerHTML = bar + '<div class="loading">Loading… · Đang tải…</div>'; back();
    const list = Object.keys(tricky()).map(k => { const i = k.indexOf('|'); return { u: +k.slice(0, i), en: k.slice(i + 1), k }; });
    const units = shuffle([...new Set(list.map(x => x.u))]).slice(0, 3), words = [];   // units are big files, so three at most
    try {
      for (const u of units) {
        const d = await unitData(u);
        for (const x of list.filter(x => x.u === u)) { const w = d.words.find(w => w.en === x.en); if (w) words.push({ w, u, all: d.words }); else { const t = tricky(); delete t[x.k]; store.set(KEY + 'tricky', t); } }
      }
    } catch (e) {
      if (me === turn) { app.innerHTML = bar + `<div class="loading">These words didn't load. Check the internet and try again.<br>Không tải được. Kiểm tra mạng và thử lại.</div>`; back(); }
      return;
    }
    if (me !== turn) return;
    if (!words.length) { location.hash = 'home'; return; }
    const six = shuffle(words).slice(0, 6);
    app.innerHTML = bar + '<div id="stage"></div>'; back();
    const st = app.querySelector('#stage');
    ready(st, `${six.length === 1 ? '1 word' : six.length + ' words'}: listen first, then spell.<br>Nghe trước, rồi đánh vần.`, () =>
      practice(st, [...six.map(x => ({ ...x, kind: 'listen' })), ...shuffle(six).map(x => ({ ...x, kind: 'spell' }))], { again: () => { if (Object.keys(tricky()).length) openTricky(); else location.hash = 'home'; } }));
  }

  // ---------- test ----------
  function test(st, only) {
    let order = only || shuffle(U.words.map((_, k) => k));
    let i = 0; const got = [], miss = [];
    // each answer is saved at once, so stopping halfway keeps it
    function answer(ok) {
      const w = U.words[order[i]], kn = new Set(known(U.unit));
      if (ok) kn.add(w.en); else kn.delete(w.en);
      store.set(KEY + 'known-u' + U.unit, [...kn]); mark(w, U.unit, ok);
      (ok ? got : miss).push(order[i]); i++; stop(); draw(false);
      app.querySelector('.top .sub').textContent = `★ ${kn.size}/${U.words.length} known · đã thuộc`;
    }
    function draw(shown) {
      if (i >= order.length) {
        st.innerHTML = `<div class="card done"><div class="big">${got.length} / ${order.length}</div>
          <div>${miss.length === 0 ? 'You know them all! · Em thuộc hết rồi!' : 'Practise these again: · Luyện lại các từ này:'}</div>
          ${miss.length ? `<div class="row" style="gap:6px">${miss.map(k => `<span class="btn ghost" style="min-height:40px;font-size:16px">${esc(U.words[k].en)}</span>`).join('')}</div>` : ''}
          <div class="row">${miss.length ? `<button class="btn again" id="redo">Practise again · Luyện lại</button>` : ''}
          <button class="btn blue" id="restart">New test · Làm lại</button></div>${gamesHTML()}</div>`;
        bindGames();
        if (miss.length) st.querySelector('#redo').onclick = () => test(st, miss.slice());
        st.querySelector('#restart').onclick = () => test(st);
        return;
      }
      const w = U.words[order[i]];
      st.innerHTML = `<div class="card">
        <div class="score">Word ${i + 1} of ${order.length} · ✓ ${got.length}</div>
        ${picHTML(w)}
        <div class="vi">${esc(w.vi)}</div>
        ${shown ? `<div class="word">${wordHTML(w)}</div>` : `<div class="hidden-word">? ? ?</div>`}
        ${shown
          ? `<div class="hint">Were you right? · Em nói/viết đúng không?</div>
             <div class="row"><button class="btn again" id="no">✗ Not yet · Chưa</button><button class="btn good" id="yes">✓ I knew it · Đúng</button></div>
             <div class="row"><button class="btn ghost" id="say">🔊 Listen</button><button class="btn turtle" id="tslow" aria-label="Listen slowly">🐢 Slow</button></div>`
          : `<div class="hint">Say or write the word, then check. · Nói hoặc viết từ, rồi kiểm tra.</div>
             <div class="row"><button class="btn blue" id="show">Check · Xem đáp án</button></div>`}
      </div>`;
      if (shown) {
        st.querySelector('#yes').onclick = () => answer(true);
        st.querySelector('#no').onclick = () => answer(false);
        st.querySelector('#say').onclick = () => play(w.audio);
        st.querySelector('#tslow').onclick = () => play(w.slow || w.audio);
      } else st.querySelector('#show').onclick = () => { draw(true); play(w.audio); };
    }
    draw(false);
  }

  // ---------- word games: the pages in game/, played with this unit's words ----------
  let fromUnit = false;
  function closeGame() { const g = document.getElementById('game'); if (g) g.remove(); window.WORDGAME = null; document.documentElement.style.overflow = ''; }
  async function openGame(u) {
    stop();
    try { U = await unitData(u); } catch (e) { openUnit(u); return; }
    if (location.hash !== '#u' + pad(u) + '-play') return;   // left again while it was loading
    window.WORDGAME = { book: BOOK.id, unit: U, close() { if (fromUnit) history.back(); else location.hash = 'u' + pad(u); } };   // not replace(): called from the game's frame, it would resolve there
    const g = document.createElement('div'); g.id = 'game';
    g.innerHTML = '<iframe src="' + BOOK.root + 'game/index.html" title="Word games" allow="autoplay; fullscreen"></iframe>';
    document.body.append(g); document.documentElement.style.overflow = 'hidden';
    g.firstChild.onload = () => g.firstChild.contentWindow.focus();
  }

  // ---------- routing ----------
  function route() {
    closeGame();
    const h = location.hash.replace('#', '');
    const p = /^u(\d\d)-play$/.exec(h);
    if (p && INDEX.units.some(x => x.unit === +p[1])) { openGame(+p[1]); return; }
    fromUnit = false;
    if (h === 'tricky' && Object.keys(tricky()).length) { openTricky(); return; }
    const m = /^u(\d\d)$/.exec(h);
    if (m && INDEX.units.some(x => x.unit === +m[1])) {
      const u = +m[1];
      store.set(KEY + 'lastUnit', u);
      openUnit(u);
    } else home();
  }
  async function start() {
    try {
      INDEX = await getJSON('index.json');
      try { THUMBS = await getJSON('thumbs.json'); } catch (e) { THUMBS = {}; }
    } catch (e) {
      app.innerHTML = `<div class="loading">The app didn't load. Check the internet and refresh the page.<br>Không tải được. Kiểm tra mạng và tải lại trang.</div>`;
      return;
    }
    window.addEventListener('hashchange', route);
    route();
  }
  // offline cache when hosted on its own site (not inside a sandboxed preview)
  try { if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) { const had = !!navigator.serviceWorker.controller; let done = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done) { done = true; location.reload(); } });   // new version: reload once
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}); } } catch (e) {}
  start();
})();
