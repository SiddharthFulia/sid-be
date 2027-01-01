// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'hard',
  sections: ['hashing', 'shortest-paths'],
  call: {
    name: 'fewestChanges',
    takes: {
      first: { type: 'string', label: 'First word', least: 1, upTo: 6, most: 4, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      last: { type: 'string', label: 'Last word', least: 1, upTo: 6, most: 4, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      words: { type: 'string[]', label: 'Listed words', least: 1, upTo: 5000, most: 8 },
    },
    gives: 'int',
    valid({ first, last, words }) {
      const odd = [last, ...words].find((w) => w.length !== first.length)
      if (odd !== undefined) return `All words need the same length. “${first}” has ${first.length}, “${odd}” has ${odd.length}.`
      const other = words.find((w) => !/^[a-z]+$/.test(w))
      if (other !== undefined) return `“${other}”: only small letters from a to z.`
      if (new Set(words).size < words.length) return 'Each word may be in the list once.'
    },
  },
  examples: [
    { in: { first: 'sand', last: 'gold', words: ['band', 'bond', 'send', 'lend', 'bald', 'bold', 'gold', 'fold'] }, out: 4, why: 'sand, band, bond, bold, gold. Only three letters are different, but no listed chain manages with three changes.' },
    { in: { first: 'pit', last: 'top', words: ['pot', 'pop', 'tip', 'lot'] }, out: -1, why: 'The sign can show pop, one letter away from top. But top itself is not in the list, so it may never be shown.' },
    { in: { first: 'cap', last: 'cup', words: ['cop', 'cup', 'cap'] }, out: 1, why: 'One change is enough. The word cop is not needed.' },
  ],
  cases: [
    { name: 'The sign is right already', in: { first: 'moss', last: 'moss', words: ['mast', 'most'] } },
    { name: 'The last word is not listed', in: { first: 'ab', last: 'cd', words: ['ad', 'cb', 'aa'] } },
    { name: 'One change, but not listed', in: { first: 'sun', last: 'fun', words: ['run', 'gun'] } },
    { name: 'Words of one letter', in: { first: 'a', last: 'z', words: ['q', 'z', 'k'] } },
    { name: 'A gap in the chain', in: { first: 'aaa', last: 'bbb', words: ['aab', 'bbb', 'caa', 'bcb'] } },
    { name: 'The long way comes first', in: { first: 'aa', last: 'bb', words: ['ca', 'cc', 'bc', 'ba', 'bb'] } },
    { name: 'A letter changes twice', in: { first: 'aaa', last: 'bba', words: ['aac', 'abc', 'bbc', 'bba'] } },
    { name: 'The first word is in the list', in: { first: 'tin', last: 'war', words: ['tin', 'tan', 'wan', 'war', 'win'] } },
    { name: 'Longer words', in: { first: 'waiter', last: 'warden', words: ['wairer', 'warrer', 'warder', 'warden', 'waider'] } },
    { name: 'A single word in the list', in: { first: 'a', last: 'b', words: ['b'] } },
  ],
  large: [500, 5000],
  random(r, n) {
    if (n) {
      const letters = 'abcdefghij', words = new Set()
      while (words.size < n) words.add(r.word(5, letters))
      return { first: r.word(5, letters), last: [...words][r.int(0, n - 1)], words: [...words] }
    }
    const size = r.int(2, 3), letters = 'abc', words = [...new Set(r.list(r.int(1, 8), () => r.word(size, letters)))]
    return { first: r.word(size, letters), last: r.chance(0.85) ? r.pick(words) : r.word(size, letters), words }
  },
  worst(n) {
    const base = Math.ceil(n ** 0.2 + 1e-9), word = (i) => Array.from({ length: 5 }, (_, k) => 'abcdefghijklmnop'[Math.floor(i / base ** k) % base]).join('')
    const words = Array.from({ length: n }, (_, i) => word(i))
    return { first: 'zaaaa', last: words[n - 1], words }
  },
  approaches: [{ code: { js: `
function fewestChanges(first, last, words) {
  if (first === last) return 0;                //@ same
  if (!words.includes(last)) return -1;        //@ missing

  const gapAt = (word, i) => word.slice(0, i) + "_" + word.slice(i + 1);
  const fits = new Map();                      //@ fill
  for (const word of words) {                  //@ fill
    for (let i = 0; i < word.length; i++) {
      const gap = gapAt(word, i);
      if (!fits.has(gap)) fits.set(gap, []);
      fits.get(gap).push(word);                //@ fill
    }
  }

  const side = new Map([[first, 1], [last, 2]]);
  let here = [first], there = [last], steps = 0;
  while (here.length > 0 && there.length > 0) {
    if (here.length > there.length) [here, there] = [there, here];   //@ smaller swap
    steps++;
    const ring = [];
    for (const word of here) {
      for (let i = 0; i < word.length; i++) {
        for (const other of fits.get(gapAt(word, i)) ?? []) {
          if (!side.has(other)) {              //@ grow
            side.set(other, side.get(word));   //@ grow
            ring.push(other);
          } else if (side.get(other) !== side.get(word)) {   //@ meet
            return steps;                      //@ meet
          }
        }
      }
    }
    here = ring;
  }
  return -1;                                   //@ none
}
` } }],
}
