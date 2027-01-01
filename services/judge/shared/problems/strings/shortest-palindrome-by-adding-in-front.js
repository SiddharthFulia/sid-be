// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const turned = (text) => [...text].reverse().join('')
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'hard',
  sections: ['advanced-strings'],
  call: {
    name: 'mirrorInFront',
    takes: { word: { type: 'string', label: 'Word', least: 1, upTo: 100000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'string',
  },
  examples: [
    { in: { word: 'pepper' }, out: 'reppepper', why: '“pep” at the beginning mirrors itself. Only “per” still needs its mirror image, so “rep” comes in front.' },
    { in: { word: 'ananas' }, out: 'sananas', why: '“anana” reads the same from both sides, so one letter is enough.' },
    { in: { word: 'level' }, out: 'level', why: 'The word is a palindrome already. Nothing is added.' },
  ],
  cases: [
    { name: 'One letter', in: { word: 'k' } },
    { name: 'Two different letters', in: { word: 'no' } },
    { name: 'All letters equal', in: { word: 'aaaaa' } },
    { name: 'Only the last letter is in the way', in: { word: 'aaaab' } },
    { name: 'No letter comes twice', in: { word: 'cable' } },
    { name: 'The long palindrome is further back', in: { word: 'xabcdcba' } },
    { name: 'A short and a long beginning', in: { word: 'abacabad' } },
    { name: 'An even beginning', in: { word: 'abbaz' } },
    { name: 'Falling back twice at one letter', in: { word: 'abbabbababba' } },
    { name: 'The same in the table and in the walk', in: { word: 'aaabaabaabaa' } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 8)) {
    const half = r.word(Math.max(1, Math.floor(n * (0.2 + 0.05 * r.int(0, 6)))), r.pick(['ab', 'aab', 'abc']))
    if (r.chance(0.3)) return { word: r.word(n, 'ab') }
    return { word: (half + (r.chance(0.5) ? 'c' : '') + turned(half) + r.word(n, 'abc')).slice(0, n) }
  },
  worst: (n) => ({ word: `${'a'.repeat(n >> 1)}${'b'.repeat(n > 1 ? 1 : 0)}${'a'.repeat(Math.max(1, n - (n >> 1) - 1))}`.slice(0, n) }),
  approaches: [{ code: { js: `
function mirrorInFront(word) {
  const n = word.length;
  const border = new Array(n).fill(0);
  for (let i = 1, k = 0; i < n; i++) {
    while (k > 0 && word[i] !== word[k]) k = border[k - 1];
    if (word[i] === word[k]) k++;
    border[i] = k;                                      //@ table
  }
  let k = 0;
  for (let i = n - 1; i >= 0; i--) {
    while (k > 0 && word[i] !== word[k]) {              //@ back
      k = border[k - 1];                                //@ back
    }
    if (word[i] === word[k]) k++;                       //@ fit grow
  }
  const rest = [...word.slice(k)].reverse().join('');
  return rest + word;                                   //@ end
}
` } }],
}
