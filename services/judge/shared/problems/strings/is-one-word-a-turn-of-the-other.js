// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['advanced-strings'],
  call: {
    name: 'isTurn',
    takes: {
      word: { type: 'string', label: 'Word', least: 1, upTo: 20000, most: 5 },
      other: { type: 'string', label: 'Other word', least: 1, upTo: 20000, most: 5 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { word: 'cacao', other: 'caoca' }, out: true, why: 'Move “ca” from the front of “cacao” to the back. Then “cao” comes first and “ca” follows.' },
    { in: { word: 'melon', other: 'lemon' }, out: false, why: 'Both have the same five letters. But around a ring e is followed by l in the first word and by m in the second.' },
    { in: { word: 'toto', other: 'ot' }, out: false, why: 'A turn keeps all letters, so both words must be equally long. “ot” is only a part of the ring.' },
  ],
  cases: [
    { name: 'The same word', in: { word: 'maple', other: 'maple' } },
    { name: 'One letter each', in: { word: 'q', other: 'q' } },
    { name: 'Turned by one', in: { word: 'stale', other: 'tales' } },
    { name: 'Turned by all but one', in: { word: 'trance', other: 'etranc' } },
    { name: 'Read backwards', in: { word: 'abcd', other: 'dcba' } },
    { name: 'One letter longer', in: { word: 'abab', other: 'ababa' } },
    { name: 'Two copies of the shorter one', in: { word: 'abc', other: 'abcabc' } },
    { name: 'Falling back more than once', in: { word: 'aabab', other: 'aaaba' } },
    { name: 'A seven letter ring, nearly the same', in: { word: 'aaabaab', other: 'aaabaaa' } },
    { name: 'Nearly the same ring', in: { word: 'aabbab', other: 'aababb' } },
    { name: 'The first letter is there three times', in: { word: 'banana', other: 'anaban' } },
    { name: 'Begins with the second e', in: { word: 'level', other: 'ellev' } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(1, 5)) {
    const a = r.chance(0.3) ? r.word(1 + (n >> 2), 'ab').repeat(4).slice(0, n) : r.word(n, r.pick(['ab', 'aab', 'abc'])), at = r.int(0, n - 1), b = [...a.slice(at) + a.slice(0, at)]
    if (r.chance(0.2)) b.pop()
    if (r.chance(0.4)) { const i = r.int(0, n - 1), j = r.int(0, n - 1); if (b[i] && b[j]) [b[i], b[j]] = [b[j], b[i]] }
    return { word: a, other: b.join('') || 'a' }
  },
  worst: (n) => ({ word: `${'a'.repeat(n - 1)}b`, other: `${'a'.repeat(n - 1)}c` }),
  approaches: [{ code: { js: `
function isTurn(word, other) {
  const n = word.length;
  if (n !== other.length) return false;        //@ length unequal
  const border = new Array(n).fill(0);
  for (let i = 1, k = 0; i < n; i++) {
    while (k > 0 && other[i] !== other[k]) k = border[k - 1];
    if (other[i] === other[k]) k++;
    border[i] = k;                             //@ table
  }
  let k = 0;
  for (let i = 0; i < 2 * n; i++) {
    const letter = word[i % n];
    while (k > 0 && letter !== other[k]) {     //@ back
      k = border[k - 1];                       //@ back
    }
    if (letter === other[k]) k++;              //@ match fit
    if (k === n) return true;                  //@ found
  }
  return false;                                //@ none
}
` } }],
}
