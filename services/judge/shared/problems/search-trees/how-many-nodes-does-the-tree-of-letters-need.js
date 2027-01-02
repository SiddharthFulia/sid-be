// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (letters) => [...letters].join(', ')
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'easy',
  sections: ['strings', 'advanced-strings'],
  call: {
    name: 'countNodes',
    takes: { words: { type: 'string[]', label: 'Words', letters: 'a-z', least: 1, upTo: 10000, most: 6 } },
    gives: 'int',
    valid({ words }) {
      const odd = words.find((word) => !/^[a-z]{1,1000}$/.test(word))
      if (odd !== undefined) return `“${odd.slice(0, 12)}” is not allowed. Take 1 to 1,000 small letters from a to z for each word.`
      if (words.reduce((sum, word) => sum + word.length, 0) > 100000) return 'All words together may have 100,000 letters at most.'
    },
  },
  examples: [
    { in: { words: ['bean', 'bear', 'bee', 'owl', 'be'] }, out: 9, why: 'bean needs 4 nodes. bear shares b, e and a with it and needs one more, for r. bee needs one for its second e, and owl needs 3. be is the beginning of bean and needs nothing new. 4 + 1 + 1 + 3 = 9.' },
    { in: { words: ['tip', 'pit', 'tip'] }, out: 6, why: 'tip and pit have the same letters but not the same beginning, so they share nothing. The second tip goes along the way of the first one.' },
    { in: { words: ['o', 'oo', 'ooo'] }, out: 3, why: 'Each word is the beginning of the next one. All three lie on one way down with 3 nodes.' },
  ],
  hidden: [
    { name: 'A single letter', in: { words: ['x'] }, breaks: 'Counting the root as well. The tree has the root and one node, and only the one counts.' },
    { name: 'The same word three times', in: { words: ['lamp', 'lamp', 'lamp'] }, breaks: 'Counting all letters. The second and the third lamp need nothing new.', catches: ['Counts all letters'] },
    { name: 'The long word comes first', in: { words: ['teapot', 'tea', 'te'] }, breaks: 'Giving each word a node for its end. tea and te end on nodes that teapot has made.', catches: ['Shares nothing but equal words','Gives each word an extra node for its end'] },
    { name: 'The short word comes first', in: { words: ['sun', 'sunny', 'sunset'] }, breaks: 'Stopping where an earlier word ends. sunny goes on from the last node of sun with two new ones.', catches: ['Leaves out words that go on where another one ends'] },
    { name: 'Alike only at the end', in: { words: ['ring', 'king', 'wing'] }, breaks: 'Sharing equal endings. These words differ in the first letter, so each of them needs all four nodes.', catches: ['Joins equal letters at the same place'] },
    { name: 'Equal letters, different ways', in: { words: ['cat', 'cot', 'cut'] }, breaks: 'Keeping one node for t. There are three of them, because the ways part before it.', catches: ['Joins equal letters at the same place'] },
    { name: 'Another word in between', in: { words: ['map', 'pen', 'map', 'pen', 'mat'] }, breaks: 'Comparing a word only with the one before it in the list. map and pen take turns here.', catches: ['Compares neighbours without sorting'] },
    { name: 'The last one parts early', in: { words: ['abcd', 'abce', 'axcd'] }, breaks: 'Losing the rest of a word after the first new letter. x, c and d all need a node.', catches: ['Adds only one node for a new branch'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Any of the mistakes above. Short words share beginnings all the time.' },
    { name: 'Largest size, long words', size: 100000, make: 'worst', breaks: 'Sorting or comparing that is careless with long words. These 100 differ only in their last letters.', catches: ['Counts all letters'] },
    { name: 'Largest size, one behind the other', size: 100000, make: (r, n) => {
      const words = []
      for (let k = 1, left = n; k <= left && k <= 1000; left -= k++) words.push('z'.repeat(k))
      return { words: r.shuffle(words) }
    }, breaks: 'Expecting a new branch for each word. All 446 words lie on a single way.', catches: ['Counts all letters', 'Gives each word an extra node for its end'] },
  ],
  random(r, n) {
    if (n === undefined) return { words: r.list(r.int(1, 6), () => r.word(r.int(1, 5), r.pick(['ab', 'abc', 'ot']))) }
    return { words: r.list(Math.max(1, Math.floor(n / 10)), () => r.word(r.int(1, 10), LETTERS.slice(0, 6))) }
  },
  worst(n) {
    const long = Math.min(1000, Math.max(3, Math.floor(Math.sqrt(n) * 3.2))), many = Math.max(1, Math.floor(n / long))
    return { words: range(0, many).map((i) => 'q'.repeat(long - 2) + LETTERS[Math.floor(i / 26) % 26] + LETTERS[i % 26]) }
  },
  approaches: [{ code: { js: `
function countNodes(words) {
  let nodes = 0, before = '';
  for (const word of [...words].sort()) {    //@ sort
    let shared = 0;                          //@ compare
    while (shared < before.length && before[shared] === word[shared]) shared++;
    nodes += word.length - shared;           //@ add
    before = word;
  }
  return nodes;                              //@ done
}
` } }],
}
