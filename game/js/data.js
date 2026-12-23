// What the games play with: the unit the child has open in the Word Review app. The app passes it in as parent.WORDGAME.
const app = (() => { try { return window.parent !== window ? window.parent.WORDGAME : null; } catch { return null; } })();
export const BOOK = app?.book || 'starters', UNIT = app?.unit || null, LAST = app?.last !== false;
export const leave = () => { if (app) app.close(); else location.replace('../'); };
export const shown = en => en.replaceAll('/', ' / ');
export const WORDS = (UNIT?.words || []).map((w, i) => ({ ...w, i, w: w.en, key: `${BOOK}/${UNIT.unit}/${w.en}`, text: shown(w.en) }));
// Words that look or sound alike (quick, quickly) are kept apart. Numbers are fine: 33 and 35 look different.
const alike = (a, b) => { if (a.label || b.label) return false; const x = a.w.toLowerCase(), y = b.w.toLowerCase(), n = Math.min(x.length, y.length); let k = 0; while (k < n && x[k] === y[k]) k++; return x.includes(y) || y.includes(x) || (k >= 4 && k / n >= .6); };
export const apart = (w, list, least) => { const far = list.filter(x => x !== w && !alike(w, x)); return far.length >= least ? far : [...far, ...list.filter(x => x !== w && !far.includes(x))].slice(0, least); };
export const near = alike;
// Written words must be readable on a small tile, so very long ones stay as pictures where there are enough others.
export const short = (list, longest, least) => { const s = list.filter(w => !w.label && Math.max(...w.text.split(' ').map(p => p.length)) <= longest); return s.length >= least ? s : list; };

const EXTRA = {
  i_tiles: 'Hot Tiles! Listen, and run to the right picture!', i_bump: 'Bumper Bash! Get the right words. Bump your friends into the sea!', i_says: 'Captain Says! Tap the picture only when I say, Captain says!',
  ready: 'Ready?', go: 'Go!', three: 'Three!', two: 'Two!', one: 'One!', slow: 'Too slow!', trick: "Ha ha! I didn't say, Captain says!", done: 'Well done!', good: 'Good!', great: 'Great!', wow: 'Wow!', remember: 'Look! Remember the pictures!', read: 'Now, read the words!', faster: 'Faster!', frenzy: 'Double points!', ohno: 'Oh no!', bye: 'Bye bye!',
  win0: 'The winner is, Tiger!', win1: 'The winner is, Frog!', win2: 'The winner is, Elephant!', win3: 'The winner is, Duck!', party: 'Welcome to my word party!', csays: 'Captain says:', dont: "Don't stand on this one!", look: 'Look! Find the word!', gap: 'Read, and find the missing word!'
};
// The text of a spoken line: x:good is the captain's own, w:3 is word 3 of the unit.
export const lineText = key => key[0] === 'x' ? EXTRA[key.slice(2)] : WORDS[+key.slice(2)].text;
// Where the captain's lines sit in assets/voice.mp3: [first byte, bytes, seconds].
export const VOICE = {"i_tiles":[0,17040,3.34],"i_bump":[17040,19560,3.86],"ready":[36600,3960,0.73],"go":[40560,4080,0.75],"three":[44640,3960,0.74],"two":[48600,3840,0.71],"one":[52440,3600,0.66],"slow":[56040,5400,1.02],"trick":[61440,12600,2.46],"done":[74040,4800,0.91],"good":[78840,3480,0.65],"great":[82320,4080,0.76],"wow":[86400,3960,0.74],"remember":[90360,9000,1.73],"read":[99360,8280,1.6],"faster":[107640,4800,0.9],"frenzy":[112440,5400,1.02],"ohno":[117840,4680,0.87],"bye":[122520,4920,0.94],"win0":[127440,9120,1.77],"win1":[136560,8400,1.62],"win2":[144960,9720,1.88],"win3":[154680,8520,1.65],"party":[163200,10920,2.14],"csays":[174120,5880,1.12],"dont":[180000,9120,1.75],"look":[189120,7560,1.44],"gap":[196680,10920,2.12],"i_says":[207600,19680,3.88]};

// Drawings in assets/heroes.webp, left to right.
export const POSES = { stand: 0, run: 1, jump: 2, clap: 3, sit: 4, fall: 5, wave: 6, kick: 7, sing: 8, sleep: 9, swim: 10, eat: 11 };
export const HEROES = [
  { name: 'Tiger', color: '#2f7bff' }, { name: 'Frog', color: '#ffc21a' },
  { name: 'Elephant', color: '#f0312f' }, { name: 'Duck', color: '#9a4bea' }
];

// How each book plays. kinds: the rounds of Hot Tiles, then what follows. copies: how many right tiles, by round. pace: time to think.
// read: how many of the words in Bumper Bash are written, not drawn. two: chance of two words in Captain Says, from round twoFrom. cpu: how often the computer players slip.
const HARD = { kinds: ['find', 'read', 'look', 'dont', 'gap', 'memory', 'look', 'read', 'gap', 'dont', 'memory', 'gap'], copies: [3, 2, 2, 1], pace: .95, read: .5, two: .55, twoFrom: 4, cpu: .75 };
export const LEVEL = {
  starters: { kinds: ['find', 'find', 'find', 'dont', 'read', 'find', 'look', 'memory', 'find', 'read', 'dont', 'memory'], copies: [3, 3, 2, 2, 2, 2, 1], pace: 1, read: 0, two: .45, twoFrom: 9, cpu: 1 },
  movers: { kinds: ['find', 'find', 'read', 'dont', 'look', 'memory', 'find', 'read', 'look', 'dont', 'memory', 'look'], copies: [3, 2, 2, 2, 1], pace: .96, read: .3, two: .55, twoFrom: 6, cpu: .85 },
  flyers: HARD, ket: HARD
}[BOOK];
