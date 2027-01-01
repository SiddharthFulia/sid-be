// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LETTERS = { letters: 'a-z', lettersSay: 'only small letters from a to z' }
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'sameLetters',
    takes: {
      a: { type: 'string', label: 'First word', ...LETTERS, least: 1, upTo: 100000, most: 10 },
      b: { type: 'string', label: 'Second word', ...LETTERS, least: 1, upTo: 100000, most: 10 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { a: 'steel', b: 'sleet' }, out: true, why: 'Both words have one s, one t, one l and two e.' },
    { in: { a: 'deeds', b: 'seeds' }, out: false, why: 'Both use only d, e and s, but “deeds” has two d and one s, “seeds” has one d and two s.' },
    { in: { a: 'post', b: 'spots' }, out: false, why: 'The tiles of “post” are all needed, but one s is missing for “spots”.' },
    { in: { a: 'bee', b: 'add' }, out: false, why: 'One letter single and one double in each word, but they are different letters.' },
  ],
  cases: [
    { name: 'One equal letter', in: { a: 'q', b: 'q' } },
    { name: 'Two different letters', in: { a: 'q', b: 'p' } },
    { name: 'The same word twice', in: { a: 'level', b: 'level' } },
    { name: 'Second word is longer', in: { a: 'zoo', b: 'zooz' } },
    { name: 'First word is longer', in: { a: 'moon', b: 'moo' } },
    { name: 'Letter codes with the same sum', in: { a: 'bb', b: 'ac' } },
    { name: 'The same sum, all letters different', in: { a: 'ahop', b: 'bgnq' } },
    { name: 'All 26 letters', in: { a: 'abcdefghijklmnopqrstuvwxyz', b: 'thequickbrownfxjmpsvlazydg' } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 9)) {
    const a = r.word(n, n > 20 ? 'abcdefghijklmnopqrstuvwxyz' : r.pick(['abc', 'abcde', 'aeilnst'])), b = r.shuffle([...a])
    if (r.chance(0.3)) b[r.int(0, n - 1)] = r.pick([...a])
    else if (r.chance(0.3)) b.push(r.pick(b))
    // two letters move by one, so that the sum of the letter codes stays the same
    else if (r.chance(0.4)) {
      const down = b.findIndex((x) => x > 'a'), up = b.findIndex((x, i) => x < 'z' && i !== down)
      if (Math.min(down, up) >= 0) for (const [i, by] of [[down, -1], [up, 1]]) b[i] = String.fromCharCode(b[i].charCodeAt(0) + by)
    }
    return { a, b: b.slice(0, 100000).join('') }
  },
  worst: (n) => ({ a: 'a'.repeat(n >> 1) + 'b'.repeat(n - (n >> 1)), b: 'b'.repeat(n - (n >> 1)) + 'a'.repeat(n >> 1) }),
  approaches: [{ code: { js: `
function sameLetters(a, b) {
  if (a.length !== b.length) return false;    //@ length unequal
  const count = new Array(26).fill(0);        //@ begin
  for (let i = 0; i < a.length; i++) {
    count[a.charCodeAt(i) - 97]++;            //@ up
  }
  for (let i = 0; i < b.length; i++) {
    const letter = b.charCodeAt(i) - 97;
    if (count[letter] === 0) return false;    //@ missing
    count[letter]--;                          //@ down
  }
  return true;                                //@ end
}
` } }],
}
