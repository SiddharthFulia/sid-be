// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (letters) => [...letters].join(', ').replace(/, (?=[^,]*$)/, ' and ')
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'medium',
  call: {
    name: 'shorten',
    takes: {
      stems: { type: 'string[]', label: 'Stems', least: 1, upTo: 1000, most: 4 },
      text: { type: 'string', label: 'Text, one space between words', least: 1, upTo: 100000, most: 32 },
    },
    gives: 'string',
    valid({ stems, text }) {
      const odd = stems.find((x) => !/^[a-z]{1,20}$/.test(x))
      if (odd !== undefined) return `Stem “${odd}” is not allowed. Take 1 to 20 small letters from a to z.`
      return /^[a-z]+( [a-z]+)*$/.test(text) ? undefined : 'Text: small letters from a to z only, one space between two words, none at the beginning or the end.'
    },
  },
  examples: [
    { in: { stems: ['bake', 'fl', 'bak', 'sug'], text: 'bakers sift flour and sugar' }, out: 'bak sift fl and sug', why: 'bakers begins with bake and with bak, and bak is shorter. No stem fits sift or and, so they stay.' },
    { in: { stems: ['art', 'arti', 'par'], text: 'smart artists party' }, out: 'smart art par', why: 'There is an art in smart, but smart does not begin with it.' },
    { in: { stems: ['tea', 'teapot'], text: 'tea te teas' }, out: 'tea te tea', why: 'tea begins with itself. te is shorter than each of the stems, so none can fit.' },
  ],
  cases: [
    { name: 'One word that is a stem', in: { stems: ['sun'], text: 'sun' } },
    { name: 'The stem is longer than the word', in: { stems: ['window'], text: 'win wind windows' } },
    { name: 'A single letter is a stem', in: { stems: ['ba', 'b', 'bab'], text: 'baby abba b' } },
    { name: 'No stem fits', in: { stems: ['x', 'yz'], text: 'the box is yellow' } },
    { name: 'Stem inside and at the end', in: { stems: ['on', 'to'], text: 'onion balloon button tonic' } },
    { name: 'The same word three times', in: { stems: ['gre', 'gree'], text: 'green green green' } },
    { name: 'The letters part at the very last one', in: { stems: ['abca', 'abcb'], text: 'abcc abcbb abc' } },
    { name: 'The same stem twice', in: { stems: ['no', 'no'], text: 'nobody knows' } },
    { name: 'A single letter', in: { stems: ['a'], text: 'a' } },
  ],
  large: [1000, 100000],
  random(r, n) {
    if (n === undefined) return { stems: r.list(r.int(1, 4), () => r.word(r.chance(0.2) ? 1 : r.int(2, 3), 'ab')), text: r.list(r.int(1, 5), () => r.word(r.int(1, 5), 'ab')).join(' ') }
    const words = []
    for (let left = n; left > 0; left -= words.at(-1).length + 1) words.push(r.word(Math.min(left, r.int(1, 9)), 'aeinrst'))
    return { stems: r.list(Math.min(1000, n), () => r.word(r.int(3, 8), 'aeinrst')), text: words.join(' ') }
  },
  worst(n) {
    const end = (i) => LETTERS[i % 26] + LETTERS[Math.floor(i / 26) % 26] + LETTERS[Math.floor(i / 676) % 26], close = 'a'.repeat(17)
    let text = ''
    for (let i = 0; text.length < n; i++) text += `${text && ' '}${close}${i % 5 ? 'zz' : end(i % 900)}${i % 3 ? 'z' : ''}`
    return { stems: range(0, Math.min(1000, Math.max(1, n))).map((i) => close + end(i)), text: text.slice(0, Math.max(1, n)).trim() }
  },
  approaches: [{ code: { js: `
function shorten(stems, text) {
  const root = { next: new Map(), end: false };
  for (const stem of stems) add(root, stem);
  return text.split(' ').map((word) => cut(root, word)).join(' ');
}

function add(root, stem) {
  let node = root;
  for (const letter of stem) {
    if (node.end) return;                        //@ stop
    if (!node.next.has(letter)) {
      node.next.set(letter, { next: new Map(), end: false });   //@ add
    }
    node = node.next.get(letter);                //@ step
  }
  node.end = true;                               //@ mark
}

function cut(root, word) {
  let node = root;
  for (let i = 0; i < word.length; i++) {
    if (!node.next.has(word[i])) return word;    //@ none
    node = node.next.get(word[i]);               //@ read
    if (node.end) return word.slice(0, i + 1);   //@ found
  }
  return word;                                   //@ none
}
` } }],
}
