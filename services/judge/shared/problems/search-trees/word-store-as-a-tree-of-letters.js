// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const list = (letters) => [...letters].join(', ')
export default {
  level: 'medium',
  sections: ['advanced-strings', 'design'],
  call: {
    kind: 'class',
    name: 'WordStore',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', least: 1, upTo: 50000, most: 10 } },
    does: { add: { takes: { word: 'string' } }, has: { takes: { word: 'string' }, gives: 'bool' }, begins: { takes: { text: 'string' }, gives: 'bool' } },
    valid: ({ calls }) => (calls.some(([, x]) => !/^[a-z]{1,10}$/.test(x)) ? 'Each word needs 1 to 10 small letters from a to z.' : undefined),
  },
  examples: [
    { in: { calls: [['add', 'pear'], ['has', 'pea'], ['begins', 'pea'], ['add', 'pea'], ['has', 'pea'], ['add', 'plum'], ['begins', 'pl'], ['has', 'plums']] }, out: [null, false, true, null, true, null, true, false], why: 'After `pear` was added, `pea` is only a beginning. It becomes a word when it is added itself. No stored word is as long as `plums`.' },
    { in: { calls: [['add', 'sand'], ['add', 'sandal'], ['has', 'sand'], ['begins', 'sandal'], ['begins', 'and']] }, out: [null, null, true, true, false], why: 'The longer word does not push out the shorter one. `sandal` begins with itself. `and` stands inside of both words, but not at the beginning.' },
    { in: { calls: [['has', 'a'], ['begins', 'a'], ['add', 'a'], ['has', 'a']] }, out: [false, false, null, true], why: 'An empty store knows no word and no beginning.' },
  ],
  cases: [
    { name: 'Questions to an empty store', in: { calls: [['begins', 'x'], ['has', 'xy']] } },
    { name: 'The same word twice', in: { calls: [['add', 'oak'], ['add', 'oak'], ['has', 'oak'], ['begins', 'oa'], ['has', 'oa']] } },
    { name: 'Short word after the long one', in: { calls: [['add', 'fern'], ['add', 'fe'], ['has', 'fe'], ['has', 'fern'], ['has', 'fer']] } },
    { name: 'Long word after the short one', in: { calls: [['add', 'fe'], ['add', 'fern'], ['has', 'fe'], ['has', 'fern'], ['has', 'fer']] } },
    { name: 'A word is its own beginning', in: { calls: [['add', 'elm'], ['begins', 'elm'], ['begins', 'elms'], ['has', 'elm']] } },
    { name: 'Same end, other beginning', in: { calls: [['add', 'rose'], ['begins', 'ose'], ['has', 'ose'], ['begins', 'r']] } },
    { name: 'One letter ten times', in: { calls: [['add', 'zzzzzzzzzz'], ['has', 'z'], ['has', 'zzzzzzzzzz'], ['begins', 'zzzzzzzzz'], ['has', 'zzzzzzzzz']] } },
    { name: 'All words with two letters', in: { calls: [['add', 'aa'], ['add', 'ba'], ['add', 'bb'], ['has', 'ab'], ['begins', 'a'], ['has', 'ba'], ['begins', 'ab']] } },
    { name: 'One question to an empty store', in: { calls: [['has', 'a']] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 10)) {
    const big = n > 10, word = () => (big ? r.word(r.int(1, 10), 'aeinrst') : r.word(r.int(1, 4), r.chance(0.6) ? 'ab' : 'abc'))
    return { calls: r.list(n, () => [r.pick(['add', 'has', 'begins']), word()]) }
  },
  worst: (n) => ({ calls: Array.from({ length: n }, (_, i) => { let x = i * 7919, word = ''; while (word.length < 10) { word += LETTERS[x % 26]; x = Math.floor(x / 26) } return [i < n / 2 ? 'add' : i % 2 ? 'has' : 'begins', word] }) }),
  approaches: [{ code: { js: `
class Node {
  constructor() {
    this.next = new Map();
    this.ends = false;
  }
}

class WordStore {
  constructor() {
    this.root = new Node();                             //@ begin
  }
  add(word) {
    let node = this.root;
    for (const letter of word) {                        //@ shared
      if (!node.next.has(letter)) node.next.set(letter, new Node());   //@ new
      node = node.next.get(letter);                     //@ shared
    }
    node.ends = true;                                   //@ end
  }
  has(word) {
    const node = this.follow(word);
    return node !== null && node.ends;                  //@ has
  }
  begins(text) {
    return this.follow(text) !== null;                  //@ begins
  }
  follow(text) {
    let node = this.root;
    for (const letter of text) {                        //@ follow
      node = node.next.get(letter);                     //@ follow
      if (!node) return null;                           //@ missing
    }
    return node;
  }
}
` } }],
}
