// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const fibonacci = (n) => { let a = 'a', b = 'ab'; while (b.length < n) [a, b] = [b, b + a]; return b.slice(0, n) }
const QUICK = `
function mirrorsInView(text, k) {
  const n = text.length;
  const size = new Int32Array(n + 2), link = new Int32Array(n + 2);  //@ begin
  const last = new Int32Array(n + 2), way = new Int32Array(n + 2);  //@ begin
  const go = new Int32Array(26 * (n + 2));                //@ begin
  const noted = new Int32Array(n).fill(1);                //@ begin
  size[0] = -1;                                           //@ begin
  const answer = [];
  let cards = 2, found = 0, left = 0, best = 1;

  for (let i = 0; i < n; i++) {
    if (i >= k) {
      const out = noted[left], inner = link[out];         //@ leave
      const p = left + size[out] - size[inner];           //@ hand
      if (size[inner] > 0) {                              //@ hand
        last[inner] = Math.max(last[inner], p);           //@ hand
        if (size[noted[p]] < size[inner]) noted[p] = inner;  //@ hand
      }
      if (last[out] === left) {                           //@ out
        go[way[out]] = 0;
        found--;
      }
      left++;
    }

    const x = text.charCodeAt(i) - 97;
    while (i - size[best] - 1 < left || text[i - size[best] - 1] !== text[i]) {  //@ search
      best = link[best];                                  //@ search
    }
    if (go[26 * best + x] === 0) {
      const card = cards++;                               //@ new
      let inner = 1;                                      //@ new
      if (best > 0) {                                     //@ new
        inner = link[best];
        while (text[i - size[inner] - 1] !== text[i]) inner = link[inner];
        inner = go[26 * inner + x];
      }
      size[card] = size[best] + 2;                        //@ new
      link[card] = inner;                                 //@ new
      way[card] = 26 * best + x;                          //@ new
      go[way[card]] = card;                               //@ new
      found++;                                            //@ new
    }
    best = go[26 * best + x];                             //@ note
    last[best] = i - size[best] + 1;                      //@ note
    noted[last[best]] = best;                             //@ note
    if (i >= k - 1) answer.push(found);                   //@ count
  }
  return answer;                                          //@ end
}
`
export default {
  level: 'very hard',
  sections: ['sliding-window', 'strings'],
  call: {
    name: 'mirrorsInView',
    takes: {
      text: { type: 'string', label: 'Text', least: 1, upTo: 200000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      k: { type: 'int', label: 'Letters in view', min: 1, max: 200000 },
    },
    gives: 'int[]',
    valid({ text, k }) {
      if (k > text.length) return `Letters in view: the text has only ${text.length}, so k can be ${text.length} at most.`
    },
  },
  examples: [
    { in: { text: 'rotortot', k: 5 }, out: [5, 4, 3, 4], why: 'In “rotor” there are r, o, t, oto and rotor itself. In “otort” rotor is gone, in “torto” oto too. In “ortot” there are o, r, t and tot.' },
    { in: { text: 'eeee', k: 3 }, out: [3, 3], why: 'Both views show “eee”, with e, ee and eee.' },
    { in: { text: 'sugar', k: 2 }, out: [2, 2, 2, 2], why: 'No two neighbours are equal, so only the two single letters count in each view.' },
  ],
  hidden: [
    { name: 'One letter', in: { text: 'q', k: 1 }, breaks: 'Code that takes it for granted that the board moves at least once.' },
    { name: 'One letter in view', in: { text: 'otto', k: 1 }, breaks: 'Letting a new letter in before the old one is gone. For a moment nothing at all is in view.', catches: ['Never takes a palindrome out'] },
    { name: 'The whole text in view', in: { text: 'noonoon', k: 7 }, breaks: 'Moving the board on although it shows everything. There is one view and one number.', catches: ['Looks only for palindromes with a letter in the middle'] },
    { name: 'Six equal letters', in: { text: 'ssssss', k: 4 }, breaks: 'Counting places. Each view has ten places with a palindrome, but only four different ones.', catches: ['Counts a palindrome again at each place where it stands', 'Looks only for palindromes with a letter in the middle'] },
    { name: 'It still stands further right', in: { text: 'otoxyotoz', k: 8 }, breaks: 'Taking “oto” out with the first o. It can still be read at the right.', catches: ['Takes the longest one at the left out in any case'] },
    { name: 'Out and in again', in: { text: 'noonoonoo', k: 5 }, breaks: 'Keeping what has left. “noon” goes out, comes in again and goes out once more.', catches: ['Never takes a palindrome out', 'Leaves the way to a card that is gone'] },
    { name: 'Only single letters', in: { text: 'abcabcabcabc', k: 4 }, breaks: 'Taking a letter out as soon as its first place is gone. The same letter came in again at the right.' },
    { name: '40 letters by chance, 15 in view', size: 40, make: (r, n) => ({ text: r.word(n, 'ab'), k: Math.max(1, Math.round(n * 0.375)) }), breaks: 'Forgetting a place that only the next shorter palindrome still has, after the longer one has left.', catches: ['Does not hand the place on', 'Takes the longest one at the left out in any case', 'Leaves the way to a card that is gone'] },
    { name: '60 letters in runs, 25 in view', size: 60, make: (r, n) => { let text = ''; while (text.length < n) text += r.pick(['a', 'b', 'c']).repeat(r.int(1, 5)); return { text: text.slice(0, n), k: Math.max(1, Math.round(n * 0.4)) } }, breaks: 'Losing sight of the shorter palindromes. In a run of equal letters many end at the same place.', catches: ['Does not hand the place on', 'Leaves the way to a card that is gone', 'Takes the longest one at the left out in any case'] },
    { name: 'Largest size, one letter in view', size: 200000, make: (r, n) => ({ text: r.word(n, 'abc'), k: 1 }), want: ({ text }) => Array(text.length).fill(1), breaks: 'Shortening the text with every step. Cutting off one letter 200,000 times copies the rest each time.' },
    { name: 'Largest size, one letter over and over', size: 200000, make: (r, n) => ({ text: 'a'.repeat(n), k: Math.max(1, n >> 1) }), want: ({ text, k }) => Array(text.length - k + 1).fill(k), breaks: 'Going through all palindromes that end at a letter. Here up to 100,000 end at each one.', catches: ['every-view-anew'] },
    { name: 'Largest size, words of Fibonacci', size: 200000, make: (r, n) => ({ text: fibonacci(n), k: Math.max(1, n >> 2) }), breaks: 'Reading each view again. Here every letter of a view brings a new palindrome.', catches: ['every-view-anew'] },
    { name: 'Largest size, runs with one other letter', size: 200000, make: (r, n) => ({ text: `${'a'.repeat(499)}b`.repeat(Math.ceil(n / 500)).slice(0, n), k: Math.max(1, n >> 1) }), breaks: 'Long chains of shorter palindromes. At each b the search goes down almost 500 of them.', catches: ['every-view-anew'] },
    { name: 'Largest size, two letters by chance', size: 200000, make: (r, n) => ({ text: r.word(n, 'ab'), k: Math.max(1, n >> 2) }), breaks: 'Giving up after long palindromes only. Here they are short, and many of them go and come back.', catches: ['every-view-anew', 'Does not hand the place on'] },
    { name: 'Largest size, everything in view', size: 200000, make: (r, n) => ({ text: fibonacci(n), k: n }), breaks: 'Comparing palindromes letter by letter. Almost all of the 200,000 are longer than a thousand letters.' },
  ],
  random(r, n = r.int(1, 9)) {
    return { text: r.word(n, r.pick(['ab', 'ab', 'abc'])), k: r.int(1, n) }
  },
  worst: (n) => ({ text: 'a'.repeat(n), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: QUICK } }],
}
