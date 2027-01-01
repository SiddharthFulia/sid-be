// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const LETTERS = { letters: 'a-z', lettersSay: 'only small letters from a to z' }
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'sameScript',
    takes: {
      plain: { type: 'string', label: 'Plain word', ...LETTERS, least: 1, upTo: 50000, most: 9 },
      secret: { type: 'string', label: 'Secret word', ...LETTERS, least: 1, upTo: 50000, most: 9 },
    },
    gives: 'bool',
    valid: ({ plain, secret }) => (plain.length !== secret.length ? 'Both words need the same number of letters.' : undefined),
  },
  examples: [
    { in: { plain: 'pepper', secret: 'kokkot' }, out: true, why: 'The table is p to k, e to o and r to t. It fits all six places.' },
    { in: { plain: 'bird', secret: 'meek' }, out: false, why: 'i and r would both become e. Whoever reads the e could not tell which one is meant.' },
    { in: { plain: 'look', secret: 'lamp' }, out: false, why: 'The first o becomes a, the second one m. One letter cannot have two signs.' },
    { in: { plain: 'otto', secret: 'toot' }, out: true, why: 'o becomes t and t becomes o. Letters may trade places in the table.' },
  ],
  cases: [
    { name: 'One letter', in: { plain: 'q', secret: 'q' } },
    { name: 'The same word twice', in: { plain: 'river', secret: 'river' } },
    { name: 'One letter stays, the others change', in: { plain: 'toast', secret: 'taunt' } },
    { name: 'Two letters become one at the end', in: { plain: 'abcd', secret: 'xyzx' } },
    { name: 'One letter gets two signs at the end', in: { plain: 'abca', secret: 'wxyz' } },
    { name: 'Equally many of each, other places', in: { plain: 'aabb', secret: 'cdcd' } },
    { name: 'A sign is also a letter', in: { plain: 'abc', secret: 'bca' } },
    { name: 'A sign is taken by its own letter', in: { plain: 'badc', secret: 'baba' } },
    { name: 'All 26 letters moved by one', in: { plain: 'abcdefghijklmnopqrstuvwxyz', secret: 'bcdefghijklmnopqrstuvwxyza' } },
    { name: 'As many letters, the pairs differ', in: { plain: 'bab', secret: 'eec' } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 9)) {
    const abc = 'abcdefghijklmnopqrstuvwxyz', few = n > 9 ? abc : abc.slice(0, r.int(2, 5))
    const plain = r.word(n, few), signs = r.shuffle([...(n > 9 ? abc : abc.slice(0, 6))])
    const secret = [...plain].map((c) => signs[abc.indexOf(c)])
    // Often one place is spoilt, by a sign that may be new or known
    if (r.chance(0.5)) secret[r.int(0, n - 1)] = r.pick(n > 9 ? secret : signs)
    return { plain, secret: secret.join('') }
  },
  worst(n) {
    const abc = 'abcdefghijklmnopqrstuvwxyz'
    return { plain: range(0, n).map((i) => abc[i % 26]).join(''), secret: range(0, n).map((i) => abc[(i + 3) % 26]).join('') }
  },
  approaches: [{ code: { js: `
function sameScript(plain, secret) {
  const signOf = new Map(), letterOf = new Map();
  for (let i = 0; i < plain.length; i++) {
    const letter = plain[i], sign = secret[i];
    if (!signOf.has(letter) && !letterOf.has(sign)) {
      signOf.set(letter, sign);                   //@ new
      letterOf.set(sign, letter);                 //@ new
    } else if (signOf.get(letter) !== sign) {     //@ known
      return false;                               //@ clash
    }
  }
  return true;                                    //@ end
}
` } }],
}
