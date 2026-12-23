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
  i_tiles: 'Hot Tiles! Listen, and run to the right picture!', i_bump: 'Bumper Bash! Get the right pictures. And look out for the bumper!', i_says: 'Captain Says! Tap the picture only when I say, Captain says!',
  ready: 'Ready?', go: 'Go!', three: 'Three!', two: 'Two!', one: 'One!', slow: 'Too slow!', trick: "Ha ha! I didn't say, Captain says!", done: 'Well done!', good: 'Good!', great: 'Great!', wow: 'Wow!', remember: 'Look! Remember the pictures!', read: 'Now, read the words!', faster: 'Faster!', frenzy: 'Double points!', ohno: 'Oh no!', bye: 'Bye bye!',
  this: "It's this one!", try: 'Good try!', amazing: 'Amazing!', party: 'Welcome to my word party!', csays: 'Captain says:', dont: "Don't stand on this one!", look: 'Look! Find the word!', gap: 'Read, and find the missing word!'
};
// The text of a spoken line: x:good is the captain's own, w:3 is word 3 of the unit.
export const lineText = key => key[0] === 'x' ? EXTRA[key.slice(2)] : WORDS[+key.slice(2)].text;
// Where the captain's lines sit in assets/voice-2.mp3: [first byte, bytes, seconds].
export const VOICE = {"i_tiles":[0,17040,3.34],"ready":[17040,3960,0.73],"go":[21000,4080,0.75],"three":[25080,3960,0.74],"two":[29040,3840,0.71],"one":[32880,3600,0.66],"slow":[36480,5400,1.02],"trick":[41880,12600,2.46],"done":[54480,4800,0.91],"good":[59280,3480,0.65],"great":[62760,4080,0.76],"wow":[66840,3960,0.74],"remember":[70800,9000,1.73],"read":[79800,8280,1.6],"faster":[88080,4800,0.9],"frenzy":[92880,5400,1.02],"ohno":[98280,4680,0.87],"bye":[102960,4920,0.94],"party":[107880,10920,2.14],"i_bump":[118800,19560,3.85],"this":[138360,6120,1.15],"try":[144480,5280,0.99],"amazing":[149760,5160,0.97],"csays":[154920,5880,1.12],"dont":[160800,9120,1.75],"look":[169920,7560,1.44],"gap":[177480,10920,2.12],"i_says":[188400,19680,3.88]};

// Drawings in assets/heroes.webp, left to right.
export const POSES = { stand: 0, run: 1, jump: 2, clap: 3, sit: 4, fall: 5, wave: 6, kick: 7, sing: 8, sleep: 9, swim: 10, eat: 11 };
export const HEROES = [
  { name: 'Tiger', color: '#2f7bff' }, { name: 'Frog', color: '#ffc21a' },
  { name: 'Elephant', color: '#f0312f' }, { name: 'Duck', color: '#9a4bea' }
];

// How each book plays. kinds: the rounds of Hot Tiles, then what follows. copies: how many right tiles, by round. pace: time to think.
// read: how many of the words in Bumper Bash are written, not drawn. two: chance of two words in Captain Says, from round twoFrom.
const HARD = { kinds: ['find', 'read', 'look', 'dont', 'gap', 'memory', 'look', 'read', 'gap', 'dont', 'memory', 'gap'], copies: [3, 2, 2, 1], pace: .95, read: .5, two: .55, twoFrom: 4 };
export const LEVEL = {
  starters: { kinds: ['find', 'find', 'find', 'dont', 'read', 'find', 'look', 'memory', 'find', 'read', 'dont', 'memory'], copies: [3, 3, 2, 2, 2, 2, 1], pace: 1, read: 0, two: .45, twoFrom: 9 },
  movers: { kinds: ['find', 'find', 'read', 'dont', 'look', 'memory', 'find', 'read', 'look', 'dont', 'memory', 'look'], copies: [3, 2, 2, 2, 1], pace: .96, read: .3, two: .55, twoFrom: 6 },
  flyers: HARD, ket: HARD
}[BOOK];
