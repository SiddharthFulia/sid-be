// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const letters = (n) => `${n} ${n === 1 ? 'letter' : 'letters'}`
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'canSpell',
    takes: {
      word: { type: 'string', label: 'Word', least: 0, upTo: 100000, most: 7, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      sign: { type: 'string', label: 'Sign', least: 0, upTo: 100000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'bool',
  },
  examples: [
    { in: { word: 'noon', sign: 'onion' }, out: false, why: 'All letters are there, two n and two o. But the word needs both o between the two n, and on the sign one o stands in front.' },
    { in: { word: 'lane', sign: 'lantern' }, out: true, why: 'Take off the t, the r and the last n. What stays is l, a, n, e, and it need not be in one piece.' },
    { in: { word: 'book', sign: 'broke' }, out: false, why: 'There is only one o on the sign, and the word needs two.' },
    { in: { word: 'abba', sign: 'babcba' }, out: true, why: 'Without the first b and the c the sign reads abba.' },
  ],
  cases: [
    { name: 'Empty word', in: { word: '', sign: 'door' } },
    { name: 'Empty sign', in: { word: 'a', sign: '' } },
    { name: 'Both empty', in: { word: '', sign: '' } },
    { name: 'The same word', in: { word: 'plum', sign: 'plum' } },
    { name: 'Word longer than the sign', in: { word: 'plums', sign: 'plum' } },
    { name: 'Letters in the wrong order', in: { word: 'ab', sign: 'ba' } },
    { name: 'One letter used twice', in: { word: 'see', sign: 'sled' } },
    { name: 'Its a comes too early', in: { word: 'rat', sign: 'cabaret' } },
    { name: 'First copy of a letter comes too early', in: { word: 'cab', sign: 'abcab' } },
    { name: 'A double letter behind each other', in: { word: 'too', sign: 'tomato' } },
  ],
  large: [1000, 100000],
  random(r, n) {
    if (n === undefined) {
      const sign = r.word(r.int(1, 9), 'abc')
      const word = r.chance(0.55) ? [...sign].filter(() => r.chance(0.6)).join('') : r.word(r.int(1, 5), 'abc')
      return { word: word.slice(0, 7), sign }
    }
    const sign = r.word(n, 'abcdefghijklmnopqrstuvwxyz')
    return { word: [...sign].filter(() => r.chance(0.4)).join(''), sign }
  },
  worst(n) {
    const sign = range(0, n).map((i) => 'abcde'[i % 5]).join('')
    return { word: `${sign.slice(0, n - 1)}z`, sign }
  },
  approaches: [{ code: { js: `
function canSpell(word, sign) {
  let i = 0;                                         //@ begin
  for (let j = 0; j < sign.length && i < word.length; j++) {
    if (sign[j] === word[i]) {                       //@ look
      i++;                                           //@ match
    }
  }
  return i === word.length;                          //@ end
}
` } }],
}
