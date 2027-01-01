// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const waysFor = (sign, word) => {
  const row = [1, ...Array(word.length).fill(0)]
  for (const x of sign) for (let k = word.length; k; k--) if (word[k - 1] === x) row[k] += row[k - 1]
  return row[word.length]
}
export default {
  level: 'hard',
  call: {
    name: 'waysToRead',
    takes: {
      sign: { type: 'string', label: 'Sign', least: 1, upTo: 1000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      word: { type: 'string', label: 'Word', least: 1, upTo: 900, most: 4, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'long',
    valid: ({ sign, word }) => (waysFor(sign, word) > 9e15 ? 'The answer may be 9,000,000,000,000,000 at most. For this sign and word it is larger.' : undefined),
  },
  examples: [
    { in: { sign: 'cocoa', word: 'coa' }, out: 3, why: 'The first c with the first or the second o, or the second c with the second o. The a is lit every time.' },
    { in: { sign: 'lolly', word: 'lly' }, out: 3, why: 'There are three l, and two of them have to be lit. Any two will do.' },
    { in: { sign: 'lamp', word: 'pal' }, out: 0, why: 'All three letters are there, but from left to right they never spell “pal”.' },
  ],
  cases: [
    { name: 'One letter, the right one', in: { sign: 'a', word: 'a' } },
    { name: 'One letter, the wrong one', in: { sign: 'a', word: 'b' } },
    { name: 'Everything has to be lit', in: { sign: 'melon', word: 'melon' } },
    { name: 'The word is longer than the sign', in: { sign: 'bar', word: 'bars' } },
    { name: 'One letter many times', in: { sign: 'eeeeee', word: 'eee' } },
    { name: 'The last letter comes too early', in: { sign: 'opens', word: 'nop' } },
    { name: 'Doubles at both ends', in: { sign: 'baaggs', word: 'bags' } },
    { name: 'The same letter at both ends', in: { sign: 'radar', word: 'rar' } },
    { name: 'Two letters in turns', in: { sign: 'nananana', word: 'nan' } },
    { name: 'Everything twice', in: { sign: 'tteeaa', word: 'tea' } },
  ],
  large: [300, 1000],
  random: (r, n) => {
    if (n) {
      const size = Math.max(1, Math.floor(n * 0.9)), word = r.word(size, 'abcdefghij'), twice = new Set(upTo(30).map(() => r.int(0, size - 1)))
      return { sign: [...word].map((x, i) => (twice.has(i) ? x + x : x)).join('').slice(0, n), word }
    }
    const pool = r.pick(['ab', 'abc', 'abcd']), sign = r.word(r.int(2, 8), pool), size = r.int(1, 4)
    return { sign, word: r.chance(0.6) && sign.length > size ? r.shuffle(upTo(sign.length)).slice(0, size).sort((a, b) => a - b).map((i) => sign[i]).join('') : r.word(size, pool) }
  },
  worst: (n) => { const tail = upTo(Math.floor(n * 0.9) - 25).map((i) => 'bcdefg'[i % 6]).join(''), end = 'h'.repeat(Math.max(0, n - 50 - tail.length)); return { sign: 'a'.repeat(50) + tail + end, word: 'a'.repeat(25) + tail } },
  approaches: [{ code: { js: `
function waysToRead(sign, word) {
  const ways = new Array(word.length + 1).fill(0);
  ways[0] = 1;                                   //@ begin
  for (const x of sign) {                        //@ letter
    for (let k = word.length; k > 0; k--) {
      if (word[k - 1] === x) ways[k] += ways[k - 1];   //@ add
    }
  }
  return ways[word.length];                      //@ end
}
` } }],
}
