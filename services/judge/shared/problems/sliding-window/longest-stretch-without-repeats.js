// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'longestStretch',
    takes: { text: { type: 'string', label: 'Text', least: 0, upTo: 100000, most: 14 } },
    gives: 'int',
  },
  examples: [
    { in: { text: 'twilight' }, out: 5, why: 'The piece “light” has 5 letters and none of them twice. The 6 different letters of the word never stand together.' },
    { in: { text: 'aaaa' }, out: 1, why: 'Any piece of two letters already holds an a twice.' },
    { in: { text: 'tomato' }, out: 4, why: 'Both “toma” and “mato” have 4 letters. Only the length is asked for.' },
  ],
  cases: [
    { name: 'Empty text', in: { text: '' } },
    { name: 'One letter', in: { text: 'x' } },
    { name: 'All different', in: { text: 'planet' } },
    { name: 'The repeat lies outside', in: { text: 'abba' } },
    { name: 'One letter again and again', in: { text: 'abacada' } },
    { name: 'Upper and lower case', in: { text: 'aAbBaA' } },
    { name: 'Spaces and signs', in: { text: 'a b, c d' } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 14)) => ({ text: r.word(n, r.pick(['abc', 'abcdefgh', 'abcdefghijkl'])) }),
  worst: (n) => ({ text: Array.from({ length: n }, (_, i) => String.fromCharCode(32 + (i % 95))).join('') }),
  approaches: [{ code: { js: `
function longestStretch(text) {
  const last = new Map();                                  //@ begin
  let left = 0, best = 0;                                  //@ begin
  for (let right = 0; right < text.length; right++) {
    const before = last.get(text[right]) ?? -1;
    if (before >= left) left = before + 1;                 //@ jump
    last.set(text[right], right);                          //@ grow
    best = Math.max(best, right - left + 1);               //@ grow
  }
  return best;                                             //@ end
}
` } }],
}
