// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'easy',
  call: {
    name: 'firstBrokenRule',
    takes: {
      order: { type: 'int[]', label: 'Your order', min: 0, max: 49999, least: 1, upTo: 50000, most: 8 },
      rules: { type: 'int[][]', label: 'Rules (first, later)', min: 0, max: 49999, least: 0, upTo: 50000, most: 9 },
    },
    gives: 'int',
    valid({ order, rules }) {
      const n = order.length, seen = new Set(order)
      if (seen.size < n || order.some((x) => x >= n)) return `With ${n} chapters the order has to name each number from 0 to ${n - 1} once.`
      if (rules.some((r) => r.length !== 2)) return 'Each rule needs two chapters, such as [0, 3].'
      const far = rules.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no chapter ${far}. With ${n} chapters the last one is ${n - 1}.`
      const same = rules.find(([a, b]) => a === b)
      if (same) return `[${same.join(', ')}]: a rule needs two different chapters.`
    },
  },
  examples: [
    { in: { order: [2, 0, 3, 1, 5, 4], rules: [[0, 1], [2, 3], [0, 3], [4, 5], [3, 5], [1, 4]] }, out: 3, why: 'The rules 0, 1 and 2 are kept. Rule 3 says that chapter 4 comes before 5, but in your order it comes after it.' },
    { in: { order: [3, 1, 0, 2], rules: [[3, 0], [1, 2], [3, 2]] }, out: -1, why: '3 comes before 0 and before 2, and 1 before 2. That others stand in between is no problem.' },
    { in: { order: [1, 2, 0], rules: [[0, 1], [0, 2]] }, out: 0, why: 'Both rules are broken, because 0 comes last. The first of them stands at place 0.' },
  ],
  cases: [
    { name: 'One chapter', in: { order: [0], rules: [] } },
    { name: 'No rules', in: { order: [2, 0, 1], rules: [] } },
    { name: 'The order of the book itself', in: { order: [0, 1, 2, 3, 4], rules: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 4]] } },
    { name: 'The book from back to front', in: { order: [4, 3, 2, 1, 0], rules: [[4, 3], [3, 1], [4, 0], [2, 0]] } },
    { name: 'Two broken rules', in: { order: [0, 1, 2, 3], rules: [[0, 3], [2, 1], [1, 3], [3, 0]] } },
    { name: 'The two are far from each other', in: { order: [5, 1, 2, 3, 4, 0], rules: [[1, 2], [3, 4], [0, 5], [2, 4]] } },
    { name: 'Rules that contradict each other', in: { order: [1, 0, 2], rules: [[1, 0], [0, 1], [1, 2], [0, 1]] } },
    { name: 'Only the last rule is broken', in: { order: [3, 0, 2, 1], rules: [[3, 0], [0, 2], [3, 1], [2, 1], [1, 0]] } },
    { name: 'All kept, but none directly', in: { order: [0, 4, 1, 5, 2, 3], rules: [[0, 1], [4, 5], [1, 2], [5, 3]] } },
  ],
  large: [2000, 50000],
  random(r, size) {
    const n = size ?? r.int(2, 8), order = r.shuffle(nodesOf(n)), clean = size || r.chance(0.5)
    const rules = r.list(size ?? r.int(1, 9), () => { const [i, j] = [r.int(0, n - 1), r.int(0, n - 2)], [a, b] = [i, j < i ? j : j + 1]; return clean || r.chance(0.7) ? [order[Math.min(a, b)], order[Math.max(a, b)]] : [order[a], order[b]] })
    if (size) rules[size - 1].reverse()
    return { order, rules }
  },
  worst: (n) => ({ order: nodesOf(n), rules: nodesOf(n - 1).map((i) => [i, i + 1]) }),
  approaches: [{ code: { js: `
function firstBrokenRule(order, rules) {
  const place = Array(order.length);           //@ begin
  for (let i = 0; i < order.length; i++) {     //@ note
    place[order[i]] = i;                       //@ note
  }

  for (let k = 0; k < rules.length; k++) {     //@ rule
    const [a, b] = rules[k];                   //@ rule
    if (place[a] > place[b]) {                 //@ rule
      return k;                                //@ broken
    }
  }
  return -1;                                   //@ end
}
` } }],
}
