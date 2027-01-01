// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const AZ = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'hard',
  sections: ['strings', 'greedy'],
  call: {
    name: 'smallestOnce',
    takes: { letters: { type: 'string', label: 'Letters on the shirts', least: 0, upTo: 100000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'string',
  },
  examples: [
    { in: { letters: 'cinnamon' }, out: 'ciamon', why: 'Only n is there more than once. With the first or second n the word is “cinamo”, with the last one “ciamon”. That comes earlier.' },
    { in: { letters: 'banana' }, out: 'ban', why: 'b is there only once and stands in front, so it stays in front. Behind it “an” is better than “na”.' },
    { in: { letters: 'tomato' }, out: 'mato', why: 'The first t and the first o step down. Both letters come again behind the a.' },
    { in: { letters: 'acorn' }, out: 'acorn', why: 'No letter is there twice, so everybody stays.' },
  ],
  cases: [
    { name: 'Empty stage', in: { letters: '' } },
    { name: 'One kind only', in: { letters: 'eeeee' } },
    { name: 'Everything can leave once', in: { letters: 'cbacba' } },
    { name: 'The old copy stands better', in: { letters: 'aba' } },
    { name: 'A letter in the middle has to stay', in: { letters: 'dcbdabd' } },
    { name: 'The smallest comes last', in: { letters: 'cbcba' } },
    { name: 'Leaves twice and comes back', in: { letters: 'dbdadc' } },
    { name: 'All letters, backwards', in: { letters: [...AZ].reverse().join('') } },
    { name: 'Backwards, then forwards', in: { letters: [...AZ].reverse().join('') + AZ } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 10)) {
    if (n <= 10) return { letters: r.word(n, r.pick(['abc', 'abcd', 'abcde'])) }
    const word = r.word(r.int(30, 80), AZ)
    return { letters: range(0, n).map((i) => word[Math.min(word.length - 1, Math.floor((i * word.length) / n) + r.int(0, 1))]).join('') }
  },
  worst: (n) => ({ letters: Array.from({ length: n }, (_, i) => AZ[25 - (i % 26)]).join('') }),
  approaches: [{ code: { js: `
function smallestOnce(letters) {
  const last = {}, word = [], inside = new Set();
  for (let i = 0; i < letters.length; i++) {       //@ begin
    last[letters[i]] = i;                          //@ begin
  }
  for (let i = 0; i < letters.length; i++) {
    const letter = letters[i];
    if (inside.has(letter)) continue;              //@ skip
    while (word.at(-1) > letter && last[word.at(-1)] > i) {
      inside.delete(word.pop());                   //@ leave
    }
    word.push(letter);                             //@ keep
    inside.add(letter);
  }
  return word.join("");                            //@ end
}
` } }],
}
