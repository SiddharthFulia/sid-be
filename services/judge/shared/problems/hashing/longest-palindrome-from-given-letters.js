// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['greedy'],
  call: {
    name: 'longestMirrorRow',
    takes: { letters: { type: 'string', label: 'Letters', least: 1, upTo: 100000, most: 9, letters: 'a-zA-Z', lettersSay: 'only letters from a to z and A to Z' } },
    gives: 'int',
  },
  examples: [
    { in: { letters: 'bekabebe' }, out: 5, why: 'Such as ebkbe. There are three b and three e, but only two of each can stand opposite each other. One single letter fits in the middle.' },
    { in: { letters: 'otto' }, out: 4, why: 'All four letters can be used. No single one is left over, so there is none in the middle.' },
    { in: { letters: 'milk' }, out: 1, why: 'No letter comes twice. One letter alone reads the same from both sides.' },
    { in: { letters: 'Anna' }, out: 3, why: 'Such as nAn. A and a do not match, so only the two n can stand opposite each other.' },
  ],
  cases: [
    { name: 'One letter', in: { letters: 'q' } },
    { name: 'Two equal letters', in: { letters: 'zz' } },
    { name: 'One letter many times, odd', in: { letters: 'aaaaaaa' } },
    { name: 'Three letters, three times each', in: { letters: 'abcabcabc' } },
    { name: 'Everything has a partner', in: { letters: 'xyzzyx' } },
    { name: 'Small and capital', in: { letters: 'aAbB' } },
    { name: 'A capital in the middle', in: { letters: 'ZaazZ' } },
    { name: 'Five and three', in: { letters: 'sssssttt' } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 9)) => ({ letters: r.word(n, n > 9 ? 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ' : r.pick(['ab', 'abc', 'aAbB', 'abcdE'])) }),
  worst: (n) => ({ letters: 'x'.repeat(n) }),
  approaches: [{ code: { js: `
function longestMirrorRow(letters) {
  const waiting = new Set();         //@ begin
  for (const letter of letters) {
    if (waiting.has(letter)) {
      waiting.delete(letter);        //@ twin
    } else {
      waiting.add(letter);           //@ wait
    }
  }
  if (waiting.size === 0) {
    return letters.length;           //@ all
  }
  return letters.length - waiting.size + 1;   //@ middle
}
` } }],
}
