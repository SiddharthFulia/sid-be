// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const countOf = (text) => { const m = new Map(); for (const c of text) m.set(c, (m.get(c) ?? 0) + 1); return m }
const holds = (piece, letters) => { const has = countOf(piece); return [...countOf(letters)].every(([c, n]) => (has.get(c) ?? 0) >= n) }
export default {
  level: 'hard',
  sections: ['hashing', 'strings'],
  call: {
    name: 'smallestWindow',
    takes: {
      text: { type: 'string', label: 'Text', least: 0, upTo: 100000, most: 14 },
      letters: { type: 'string', label: 'Letters', least: 1, upTo: 100000, most: 6 },
    },
    gives: 'string',
  },
  examples: [
    { in: { text: 'teetotal', letters: 'ott' }, out: 'tot', why: '“teeto” has an o and two t as well, but “tot” is shorter. “to” is not enough, because one t is missing.' },
    { in: { text: 'plain', letters: 'pp' }, out: '', why: 'The word needs two p, and the whole text has only one.' },
    { in: { text: 'Mama', letters: 'am' }, out: 'am', why: '“ma” at the end would be right too. “Ma” would not: M is another letter than m.' },
  ],
  cases: [
    { name: 'Empty text', in: { text: '', letters: 'a' } },
    { name: 'One letter that fits', in: { text: 'k', letters: 'k' } },
    { name: 'The whole text is needed', in: { text: 'abcda', letters: 'aad' } },
    { name: 'A letter that never comes', in: { text: 'balloon', letters: 'box' } },
    { name: 'The word is longer than the text', in: { text: 'ab', letters: 'abab' } },
    { name: 'The best one comes last', in: { text: 'axxbxxab', letters: 'ab' } },
    { name: 'The best one comes first', in: { text: 'baxxabxxa', letters: 'aab' } },
    { name: 'A shorter one in the middle', in: { text: 'abxcabcxxa', letters: 'abc' } },
    { name: 'The same letter only', in: { text: 'aaaa', letters: 'aa' } },
    { name: 'Much to spare on the left', in: { text: 'aaaaaab', letters: 'ab' } },
  ],
  large: [1000, 100000],
  same: (got, want, { text, letters }) => got.length === want.length && (want === '' || (text.includes(got) && holds(got, letters))),
  random(r, n = r.int(0, 12)) {
    if (n > 12) return { text: r.word(n, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'), letters: r.word(r.int(20, 40), 'abcdefghijklmnopqrstuvwxyz') }
    const kinds = r.pick(['ab', 'abc', 'abcd'])
    return { text: r.word(n, kinds), letters: r.word(r.int(1, 4), kinds) }
  },
  worst: (n) => { const text = Array.from({ length: n }, (_, i) => 'abcdefghijklmnopqrstuvwxyz'[(i * 7) % 26]).join(''); return { text, letters: [...text].reverse().join('') } },
  approaches: [{ code: { js: `
function smallestWindow(text, letters) {
  const need = new Map();
  for (const c of letters) need.set(c, (need.get(c) ?? 0) + 1);   //@ count
  let missing = letters.length;                                   //@ count
  let left = 0, start = 0, size = text.length + 1;
  for (let right = 0; right < text.length; right++) {
    const n = need.get(text[right]) ?? 0;                         //@ take
    if (n > 0) missing--;                                         //@ take found
    need.set(text[right], n - 1);                                 //@ take
    while (missing === 0) {
      if (right - left + 1 < size) {                              //@ keep
        start = left;                                             //@ best
        size = right - left + 1;                                  //@ best
      }
      const out = need.get(text[left]) + 1;                       //@ drop
      need.set(text[left], out);                                  //@ drop
      if (out > 0) missing++;                                     //@ drop short
      left++;                                                     //@ drop
    }
  }
  return size <= text.length ? text.slice(start, start + size) : "";   //@ end
}
` } }],
}
