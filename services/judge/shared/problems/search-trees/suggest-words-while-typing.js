// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`)
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'medium',
  call: {
    name: 'suggest',
    takes: {
      words: { type: 'string[]', label: 'Words', letters: 'a-z', least: 1, upTo: 10000, most: 6 },
      typed: { type: 'string', label: 'What is typed', letters: 'a-z', least: 1, upTo: 20, most: 8 },
    },
    gives: 'string[][]',
    valid({ words, typed }) {
      const odd = [...words, typed].find((x) => !/^[a-z]{1,20}$/.test(x))
      if (odd !== undefined) return `“${odd}” is not allowed. Take 1 to 20 small letters from a to z.`
      const seen = new Set(), twice = words.find((w) => seen.has(w) || !seen.add(w))
      return twice === undefined ? undefined : `Words: ${twice} is in the list twice.`
    },
  },
  examples: [
    { in: { words: ['moss', 'mug', 'mop', 'milk', 'moon', 'mole'], typed: 'most' }, out: [['milk', 'mole', 'moon'], ['mole', 'moon', 'mop'], ['moss'], []], why: 'After m all six words fit, and the first three are shown. After mo there are four, after mos only one. No word begins with most.' },
    { in: { words: ['ocean', 'canoe', 'can'], typed: 'can' }, out: [['can', 'canoe'], ['can', 'canoe'], ['can', 'canoe']], why: 'There is a c in ocean, but it does not begin with it. can fits as well when it is typed to the end, and it comes before canoe.' },
    { in: { words: ['tea'], typed: 'xt' }, out: [[], []], why: 'Nothing begins with x, so nothing can begin with xt either.' },
  ],
  cases: [
    { name: 'One word, typed in full', in: { words: ['fig'], typed: 'fig' } },
    { name: 'More letters than the word has', in: { words: ['fig', 'figs'], typed: 'figsx' } },
    { name: 'Each word the beginning of the next', in: { words: ['abcd', 'abc', 'ab', 'a'], typed: 'abcd' } },
    { name: 'The first three stand last in the list', in: { words: ['rz', 'ry', 'rx', 'rc', 'rb', 'ra'], typed: 'r' } },
    { name: 'Nothing fits after the first letter', in: { words: ['lime', 'lemon', 'leek'], typed: 'lac' } },
    { name: 'Letters that occur later in a word', in: { words: ['bread', 'red', 'read', 'dare'], typed: 're' } },
    { name: 'Exactly three fit', in: { words: ['nut', 'nuts', 'nutmeg', 'kale'], typed: 'nut' } },
    { name: 'First and last letter of the alphabet', in: { words: ['za', 'zz', 'az', 'aa', 'zaz'], typed: 'za' } },
  ],
  large: [100, 10000],
  random(r, n) {
    const big = n !== undefined, letters = big ? 'aeinrst' : 'ab'
    const words = [...new Set(r.list(n ?? r.int(2, 6), () => r.word(r.int(1, big ? 20 : 4), letters)))]
    return { words, typed: (r.chance(0.7) ? r.pick(words) : r.word(r.int(1, 4), letters)) }
  },
  worst(n) {
    return { words: range(0, n).map((i) => { let x = (i * 7919) % 456976, end = ''; for (let k = 0; k < 4; k++) { end += LETTERS[x % 26]; x = Math.floor(x / 26) } return `${'a'.repeat(16)}${end}` }), typed: 'a'.repeat(20) }
  },
  approaches: [{ code: { js: `
function suggest(words, typed) {
  const root = { next: new Map(), kept: [] };
  for (const word of [...words].sort()) {               //@ sort
    let node = root;
    for (const letter of word) {
      if (!node.next.has(letter)) node.next.set(letter, { next: new Map(), kept: [] });   //@ insert
      node = node.next.get(letter);                     //@ insert
      if (node.kept.length < 3) node.kept.push(word);   //@ keep
    }
  }
  const answer = [];
  let node = root;
  for (const letter of typed) {
    node = node ? node.next.get(letter) : null;         //@ step
    answer.push(node ? node.kept : []);                 //@ missing
  }
  return answer;
}
` } }],
}
