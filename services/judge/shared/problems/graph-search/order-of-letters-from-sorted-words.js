// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const lettersOf = (words) => [...new Set(words.join(''))]
const firstDifference = (one, two) => { for (let i = 0; i < one.length && i < two.length; i++) if (one[i] !== two[i]) return i; return null }
const holds = (one, two, order) => { const i = firstDifference(one, two); return i === null ? one.length <= two.length : order.indexOf(one[i]) < order.indexOf(two[i]) }
const isSortedBy = (words, order) => words.every((w, i) => !i || holds(words[i - 1], w, order))
const byAlphabet = (order) => (a, b) => { const i = firstDifference(a, b); return i === null ? a.length - b.length : order.indexOf(a[i]) - order.indexOf(b[i]) }
export default {
  level: 'hard',
  call: {
    name: 'letterOrder',
    takes: { words: { type: 'string[]', label: 'Code words, sorted by the club', least: 1, upTo: 10000, most: 6 } },
    gives: 'string',
    valid({ words }) {
      if (words.some((w) => !/^[a-z]{1,20}$/.test(w))) return 'Each word has 1 to 20 small letters from a to z.'
    },
  },
  examples: [
    { in: { words: ['ant', 'neat', 'near', 'eat'] }, out: 'atnre', why: 'a comes before n, t before r, and n before e. The order atnre fits, and so do anetr and eight others.' },
    { in: { words: ['sunny', 'sun'] }, out: '', why: 'A word stands before every longer word that begins with it, in any alphabet. Here it is the other way round.' },
    { in: { words: ['top', 'pot', 'tip'] }, out: '', why: 'The first two words say t before p, the last two say p before t. No alphabet can do both.' },
    { in: { words: ['moon', 'mood'] }, out: 'mond', why: 'All we learn is that n comes before d. The letters m and o may stand anywhere, but they may not be missing.' },
  ],
  cases: [
    { name: 'A single word', in: { words: ['hello'] } },
    { name: 'The same word twice', in: { words: ['bee', 'bee'] } },
    { name: 'A word and a longer one', in: { words: ['sea', 'seal', 'seat'] } },
    { name: 'The shorter word comes too late', in: { words: ['cab', 'cat', 'ca'] } },
    { name: 'A circle of three letters', in: { words: ['w', 'x', 'y', 'z', 'x'] } },
    { name: 'A circle deep inside the words', in: { words: ['db', 'ab', 'ac', 'ba', 'bc', 'cb', 'ca'] } },
    { name: 'The order is backwards', in: { words: ['e', 'd', 'c', 'b', 'a'] } },
    { name: 'The same thing is said twice', in: { words: ['aa', 'ab', 'ba', 'bb'] } },
    { name: 'Longest words', in: { words: ['abababababababababab', 'ababababababababaaab'] } },
  ],
  large: [10000],
  random(r, n = r.int(2, 6)) {
    const size = n > 6 ? 26 : r.int(2, 5), hidden = r.shuffle([...'abcdefghijklmnopqrstuvwxyz'].slice(0, size)).join('')
    const words = r.list(n, () => r.word(n > 6 ? r.int(1, 10) : r.int(1, 3), hidden)).sort(byAlphabet(hidden))
    if (n <= 6 && r.chance(0.3)) { const i = r.int(0, n - 2); [words[i], words[i + 1]] = [words[i + 1], words[i]] }
    return { words }
  },
  worst(n) {
    const hidden = 'qwertyuiopasdfghjklzxcvbnm'
    return { words: Array.from({ length: n }, (_, i) => { let x = Math.floor((i * 26 ** 4) / n), w = ''; for (let k = 0; k < 4; k++) { w = hidden[x % 26] + w; x = Math.floor(x / 26) } return w }) }
  },
  same(got, want, { words }) {
    if (typeof got !== 'string' || want === '') return got === want
    const letters = lettersOf(words)
    return got.length === letters.length && letters.every((c) => got.includes(c)) && isSortedBy(words, got)
  },
  approaches: [{ code: { js: `
function letterOrder(words) {
  const later = new Map();                                          //@ begin
  for (const word of words) for (const c of word) later.set(c, new Set());
  for (let w = 1; w < words.length; w++) {
    const one = words[w - 1], two = words[w];
    let i = 0;
    while (i < one.length && i < two.length && one[i] === two[i]) i++;
    if (i === one.length) continue;
    if (i === two.length) return "";                                //@ longer
    later.get(one[i]).add(two[i]);                                  //@ arrow
  }

  const OPEN = 1, PLACED = 2;
  const state = new Map(), order = [];
  function visit(c) {
    if (state.has(c)) return state.get(c) === PLACED;               //@ circle
    state.set(c, OPEN);                                             //@ enter
    for (const other of later.get(c)) if (!visit(other)) return false;
    state.set(c, PLACED);                                           //@ place
    order.push(c);                                                  //@ place
    return true;
  }

  for (const c of later.keys()) if (!visit(c)) return "";
  return order.reverse().join("");                                  //@ end
}
` } }],
}
