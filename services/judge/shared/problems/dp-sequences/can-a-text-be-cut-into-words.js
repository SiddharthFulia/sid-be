// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'canBeCut',
    takes: {
      text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      words: { type: 'string[]', label: 'Words', least: 1, upTo: 100, most: 5 },
    },
    gives: 'bool',
    valid: ({ words }) => (words.some((w) => !/^[a-z]{1,20}$/.test(w)) ? 'Words: each needs 1 to 20 small letters from a to z.' : undefined),
  },
  examples: [
    { in: { text: 'seasonly', words: ['sea', 'season', 'son', 'seas', 'only'] }, out: true, why: '“seas” and “only”. After “season”, or after “sea” and “son”, there is “ly” left, and that is no word.' },
    { in: { text: 'tealeaf', words: ['teal', 'leaf'] }, out: false, why: 'Both words are in the text, but both need the same l. Behind “teal” only “eaf” is left.' },
    { in: { text: 'papaya', words: ['ya', 'pa'] }, out: true, why: '“pa”, “pa”, “ya”. The word “pa” is used twice.' },
  ],
  cases: [
    { name: 'One letter, one word', in: { text: 'a', words: ['a'] } },
    { name: 'The text is shorter than the word', in: { text: 'ma', words: ['map'] } },
    { name: 'The short word is the wrong one', in: { text: 'notebook', words: ['no', 'book', 'note'] } },
    { name: 'The long word is the wrong one', in: { text: 'bedside', words: ['bed', 'be', 'beds', 'side'] } },
    { name: 'A letter too many at the end', in: { text: 'treesx', words: ['tree', 'trees', 's'] } },
    { name: 'Two words that share letters', in: { text: 'banana', words: ['bana', 'nana'] } },
    { name: 'Two words that would close up', in: { text: 'noted', words: ['te', 'nod'] } },
    { name: 'The same word three times', in: { text: 'tototo', words: ['toto', 'to'] } },
    { name: 'A gap in the middle', in: { text: 'sunxday', words: ['sun', 'day', 'sund'] } },
    { name: 'Words that overlap in a chain', in: { text: 'abcde', words: ['abc', 'cde', 'bcd'] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    if (!n) {
      const words = [...new Set(r.list(r.int(1, 5), () => r.word(r.int(1, 3), 'ab')))], size = r.int(1, 9)
      let text = r.chance(0.3) ? r.word(size, 'ab') : ''
      while (!text) { const more = r.list(r.int(1, 4), () => r.pick(words)).join(''); if (more.length < 10) text = more }
      return { text, words }
    }
    // Many words that begin alike, and a text made of them. The last piece becomes a word too.
    const words = r.list(Math.min(99, 6 + (n >> 4)), () => r.word(r.int(2, 20), 'abc'))
    let text = ''
    while (text.length < n - 20) text += r.pick(words)
    const rest = r.word(Math.max(1, n - text.length), 'abc').slice(0, 20)
    return { text: (text + rest).slice(0, n), words: [...words, rest] }
  },
  worst: (n) => ({ text: `${'a'.repeat(n - 1)}b`, words: upTo(Math.min(20, n)).map((i) => 'a'.repeat(i + 1)) }),
  approaches: [{ code: { js: `
function canBeCut(text, words) {
  const trie = { next: new Map(), end: false };
  for (const word of words) {
    let node = trie;
    for (const letter of word) {
      if (!node.next.has(letter)) node.next.set(letter, { next: new Map(), end: false });   //@ build
      node = node.next.get(letter);
    }
    node.end = true;                                     //@ build
  }

  const can = new Array(text.length + 1).fill(false);
  can[0] = true;                                         //@ begin
  for (let start = 0; start < text.length; start++) {
    if (!can[start]) continue;                           //@ skip
    let node = trie;
    for (let end = start; end < text.length; end++) {
      node = node.next.get(text[end]);                   //@ walk
      if (!node) break;                                  //@ stop
      if (node.end) can[end + 1] = true;                 //@ mark
    }
  }
  return can[text.length];                               //@ end
}
` } }],
}
