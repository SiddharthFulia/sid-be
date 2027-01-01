// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function sortedEndings(text) {
  const n = text.length
  let rank = Array.from(text, (x) => x.charCodeAt(0) - 96)
  for (let size = 1; ; size *= 2) {
    const keys = Float64Array.from(rank, (r, i) => (r * (n + 30) + (rank[i + size] ?? 0)) * n + i).sort(), fresh = Array(n)
    let last = -1, groups = 0
    for (const key of keys) { const pair = Math.floor(key / n); if (pair !== last) groups++; last = pair; fresh[key % n] = groups }
    rank = fresh
    if (groups === n) return Array.from(keys, (key) => key % n)
  }
}
const withOrder = (text) => ({ text, order: sortedEndings(text) })
export default {
  level: 'medium',
  call: {
    name: 'commonBeginnings',
    takes: {
      text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      order: { type: 'int[]', label: 'Sorted endings', least: 1, upTo: 50000, most: 8, min: 0, max: 49999 },
    },
    gives: 'int[]',
    valid({ text, order }) {
      const n = text.length, line = Array(n + 1).fill(-1)
      order.forEach((i, k) => { line[i] = k })
      const before = (a, b) => text[a] < text[b] || (text[a] === text[b] && (line[a + 1] ?? -1) < (line[b + 1] ?? -1))
      if (order.length === n && line.slice(0, n).every((k) => k >= 0) && order.every((i, k) => !k || before(order[k - 1], i))) return undefined
      return `Sorted endings: this is not the order of all endings of the text.${n < 20 && n ? ` For this text it is ${sortedEndings(text).join(', ')}.` : ''}`
    },
  },
  examples: [
    { in: { text: 'laalala', order: [6, 1, 4, 2, 5, 0, 3] }, out: [0, 1, 1, 3, 0, 2, 2], why: 'The lines are “a”, “aalala”, “ala”, “alala”, “la”, “laalala”, “lala”. “alala” begins with all three letters of “ala” above it. “la” and “alala” differ at once.' },
    { in: { text: 'tomato', order: [3, 2, 5, 1, 4, 0] }, out: [0, 0, 0, 1, 0, 2], why: '“omato” stands below “o” and shares one letter, “tomato” stands below “to” and shares two.' },
    { in: { text: 'eee', order: [2, 1, 0] }, out: [0, 1, 2], why: 'The lines are “e”, “ee”, “eee”. Each one begins with the whole line above it.' },
  ],
  cases: [
    { name: 'One letter', in: withOrder('q') },
    { name: 'All letters different', in: withOrder('mirage') },
    { name: 'All letters equal', in: withOrder('aaaaaaaa') },
    { name: 'Two letters in turn', in: withOrder('nononono') },
    { name: 'One line comes in between', in: withOrder('ananna') },
    { name: 'The same word twice', in: withOrder('bonbon') },
    { name: 'Equal again behind a difference', in: withOrder('pilgrimpalgrim') },
    { name: 'A long common beginning', in: withOrder('seasideseasick') },
    { name: 'The whole text is the first line', in: withOrder('aabab') },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    const piece = r.word(r.int(1, n > 20 ? 40 : 4), n > 20 ? 'abcd' : 'ab')
    let text = ''
    while (text.length < n) text += r.chance(0.75) ? piece : r.word(r.int(1, 3), 'abn')
    return withOrder(text.slice(0, n))
  },
  worst: (n) => ({ text: 'a'.repeat(n), order: range(0, n).reverse() }),
  approaches: [{ code: { js: `
function commonBeginnings(text, order) {
  const n = text.length;
  const line = new Array(n);
  order.forEach((i, k) => { line[i] = k; });              //@ line

  const shared = new Array(n).fill(0);
  let same = 0;
  for (let i = 0; i < n; i++) {
    if (line[i] === 0) continue;                          //@ first
    const j = order[line[i] - 1];                         //@ above
    while (Math.max(i, j) + same < n && text[i + same] === text[j + same]) {   //@ compare
      same++;
    }
    shared[line[i]] = same;                               //@ write
    same = Math.max(0, same - 1);                         //@ drop
  }
  return shared;                                          //@ end
}
` } }],
}
