// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (letters) => [...letters].join(', ')
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'easy',
  sections: ['advanced-strings'],
  call: {
    name: 'countBeginnings',
    takes: {
      words: { type: 'string[]', label: 'Words', letters: 'a-z', least: 1, upTo: 50000, most: 6 },
      beginnings: { type: 'string[]', label: 'Beginnings', letters: 'a-z', least: 1, upTo: 50000, most: 5 },
    },
    gives: 'int[]',
    valid({ words, beginnings }) {
      const odd = [...words, ...beginnings].find((x) => !/^[a-z]{1,10}$/.test(x))
      return odd === undefined ? undefined : `“${odd}” is not allowed. Take 1 to 10 small letters from a to z.`
    },
  },
  examples: [
    { in: { words: ['sea', 'sun', 'seal', 'see', 'sea'], beginnings: ['se', 'sea', 'ea'] }, out: [4, 3, 0], why: 'With se begin sea, seal, see and the second sea. With sea begin sea, seal and sea again. ea stands inside of some words, but no word begins with it.' },
    { in: { words: ['a', 'ab', 'abc'], beginnings: ['abcd', 'abc', 'ab', 'a'] }, out: [0, 1, 2, 3], why: 'No word is long enough for abcd. The shorter the beginning, the more words fit.' },
    { in: { words: ['oak'], beginnings: ['o', 'o', 'b'] }, out: [1, 1, 0], why: 'The same question may come twice and gets the same answer.' },
  ],
  cases: [
    { name: 'One word, one letter', in: { words: ['x'], beginnings: ['x', 'y'] } },
    { name: 'All words the same', in: { words: ['bee', 'bee', 'bee'], beginnings: ['b', 'bee', 'bees'] } },
    { name: 'The beginning is the longest word', in: { words: ['go', 'gold', 'golden'], beginnings: ['golden', 'gold'] } },
    { name: 'First and last letter of the alphabet', in: { words: ['zz', 'a', 'z', 'aa', 'zebra'], beginnings: ['z', 'a', 'zz'] } },
    { name: 'Beginning inside of a word only', in: { words: ['banana', 'nab'], beginnings: ['ana', 'na', 'ban'] } },
    { name: 'Between two words', in: { words: ['ant', 'cat'], beginnings: ['b', 'c', 'an'] } },
    { name: 'Long words', in: { words: ['sunlight', 'sun', 'sunlight'], beginnings: ['sunlight', 'sunligh', 's'] } },
    { name: 'Words that end in z', in: { words: ['az', 'azz', 'b', 'ba'], beginnings: ['az', 'a', 'b'] } },
    { name: 'A single question', in: { words: ['oak', 'oat'], beginnings: ['oa'] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const big = n !== undefined, word = (long) => (big ? r.word(r.int(1, 10), 'aeinrst') : r.word(r.int(1, long), 'ab'))
    return { words: r.list(n ?? r.int(1, 6), () => word(4)), beginnings: r.list(n ?? r.int(1, 5), () => word(3)) }
  },
  worst(n) {
    const word = (i, long) => { let x = i * 7919, w = ''; while (w.length < long) { w += LETTERS[x % 26]; x = Math.floor(x / 26) } return w }
    return { words: range(0, n).map((i) => word(i, 10)), beginnings: range(0, n).map((i) => word(i * 3, 10 - (i % 3))) }
  },
  approaches: [{ code: { js: `
function countBeginnings(words, beginnings) {
  const root = { next: new Map(), passed: 0 };
  for (const word of words) {
    let node = root;
    for (const letter of word) {
      if (!node.next.has(letter)) node.next.set(letter, { next: new Map(), passed: 0 });   //@ new
      node = node.next.get(letter);                     //@ pass
      node.passed++;                                    //@ pass
    }
  }
  return beginnings.map((text) => ask(root, text));
}

function ask(node, text) {
  for (const letter of text) {
    if (!node.next.has(letter)) return 0;               //@ missing
    node = node.next.get(letter);                       //@ follow
  }
  return node.passed;                                   //@ read
}
` } }],
}
