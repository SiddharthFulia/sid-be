// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['advanced-strings'],
  call: {
    name: 'isRepeated',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 100000, most: 10 } },
    gives: 'bool',
  },
  examples: [
    { in: { text: 'couscous' }, out: true, why: '“cous” stands there twice, and no letter is left over.' },
    { in: { text: 'onion' }, out: false, why: 'It starts with “on” and ends with “on”, but the i between them belongs to no copy.' },
    { in: { text: 'papapap' }, out: false, why: '“pa” fits three times, but then a single p is left. The last copy is not complete.' },
  ],
  cases: [
    { name: 'One letter', in: { text: 'x' } },
    { name: 'Three copies', in: { text: 'tamtamtam' } },
    { name: 'All letters equal', in: { text: 'zzzzz' } },
    { name: 'Only the last letter is different', in: { text: 'aaaaab' } },
    { name: 'One letter in the middle is different', in: { text: 'aaaabaaa' } },
    { name: 'The same from both sides', in: { text: 'noon' } },
    { name: 'Even counts, but cut off', in: { text: 'aabbaabbaa' } },
    { name: 'A piece with a repeat inside', in: { text: 'aabaabaab' } },
    { name: 'The third copy is cut off', in: { text: 'abcabcab' } },
    { name: 'Capital letters', in: { text: 'AaaA' } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 10)) {
    if (r.chance(0.2)) return { text: r.word(n, 'ab') }
    const sizes = range(1, (n >> 1) + 1).filter((d) => n % d === 0 && (n < 20 || d > 5)), size = sizes.length ? r.pick(sizes) : n
    const text = [...r.word(size, r.pick(['aab', 'abc'])).repeat(n / size)]
    if (r.chance(0.3)) text[r.int(0, n - 1)] = 'b'
    else if (n > 3 && r.chance(0.5)) text.pop()
    return { text: text.join('') }
  },
  worst: (n) => ({ text: `${'a'.repeat(n - 1)}b` }),
  approaches: [{ code: { js: `
function isRepeated(text) {
  const n = text.length;
  const border = new Array(n).fill(0);         //@ first
  let k = 0;                                   //@ first
  for (let i = 1; i < n; i++) {
    while (k > 0 && text[i] !== text[k]) {     //@ back
      k = border[k - 1];                       //@ back
    }
    if (text[i] === text[k]) k++;              //@ fit
    border[i] = k;                             //@ write
  }
  const piece = n - k;                         //@ piece
  return k > 0 && n % piece === 0;             //@ answer
}
` } }],
}
