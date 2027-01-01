// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const FIRST = '1,2,-30,0,1,-20,1,4,-10,2,3,10,3,4,-5,4,1,30'
const map = (n, rules, more = {}) => ({ nodes: upTo(n), edges: rules, ...(String(rules) === FIRST ? { pos: [[2.7, 0.15], [1.5, 0.6], [0.1, 0.15], [0.6, 1.6], [2.1, 1.6]] } : {}), ...more })
export default {
  level: 'hard',
  call: {
    name: 'latestStarts',
    takes: {
      n: { type: 'int', label: 'Jobs', min: 1, max: 500, most: 6 },
      rules: { type: 'int[][]', label: 'Rules (a, b, d)', min: -1000, max: 1000, least: 0, upTo: 4000, most: 8 },
    },
    gives: 'int[]',
    valid({ n, rules }) {
      for (const rule of rules) {
        if (rule.length !== 3) return 'Each rule needs two jobs and the minutes, such as [0, 1, -20].'
        const [a, b] = rule, no = [a, b].find((x) => x < 0 || x >= n)
        if (no !== undefined) return `There is no job ${no}. With ${n} jobs the last one is ${n - 1}.`
        if (a === b) return `The rule [${rule.join(', ')}] compares job ${a} with itself.`
      }
    },
  },
  examples: [
    { in: { n: 5, rules: [[1, 2, -30], [0, 1, -20], [1, 4, -10], [2, 3, 10], [3, 4, -5], [4, 1, 30]] }, out: [0, -20, -50, -40, -45], why: 'Job 1 starts 20 before job 0 and job 2 another 30 earlier, at -50. Job 3 may follow 10 after that at most, and job 4 comes 5 before job 3.' },
    { in: { n: 3, rules: [[0, 1, -10], [1, 2, -10], [2, 0, 15]] }, out: [], why: 'Job 2 has to start at least 20 before job 0. But job 0 may start at most 15 after job 2. Both together cannot be.' },
    { in: { n: 3, rules: [[0, 1, 5], [1, 2, -5]] }, out: [0, 0, -5], why: 'Job 1 could start 5 after job 0, but nothing starts after the guests are there.' },
  ],
  cases: [
    { name: 'No rules', in: { n: 3, rules: [] } },
    { name: 'One job', in: { n: 1, rules: [] } },
    { name: 'Two rules for the same jobs', in: { n: 2, rules: [[0, 1, -7], [0, 1, -4]] } },
    { name: 'A round that just fits', in: { n: 3, rules: [[0, 1, -10], [1, 2, -10], [2, 0, 20]] } },
    { name: 'Two rules against each other', in: { n: 2, rules: [[0, 1, -5], [1, 0, 4]] } },
    { name: 'Exactly at the same time', in: { n: 4, rules: [[2, 0, 0], [0, 2, 0], [3, 2, -8], [1, 3, -4]] } },
    { name: 'Rules in the wrong order', in: { n: 5, rules: [[3, 4, -1], [2, 3, -1], [1, 2, -1], [0, 1, -1]] } },
    { name: 'The largest minutes', in: { n: 4, rules: [[0, 1, -1000], [1, 2, -1000], [2, 3, 1000]] } },
    { name: 'A contradiction far from job 0', in: { n: 6, rules: [[0, 1, -3], [2, 3, 6], [3, 4, -9], [4, 5, 5], [5, 2, -3], [1, 2, 50]] } },
    { name: 'Three jobs that wait for each other', in: { n: 3, rules: [[0, 1, 0], [1, 2, 0], [2, 0, -1]] } },
  ],
  large: [60, 500],
  random(r, n = r.int(2, 6)) {
    const big = n > 8, hidden = upTo(n).map(() => -r.int(0, big ? 900 : 20)), rules = [], known = new Set()
    for (let i = 0; i < (big ? 8 * n : r.int(1, 8)); i++) {
      const a = r.int(0, n - 1), b = r.int(0, n - 1)
      if (a === b || known.has(`${a} ${b}`)) continue
      known.add(`${a} ${b}`)
      rules.push([a, b, Math.min(1000, hidden[b] - hidden[a] + r.int(big || r.chance(0.85) ? 0 : -6, big ? 120 : 9))])
    }
    return { n, rules }
  },
  worst: (n) => ({ n, rules: [...upTo(7 * n).filter((i) => i % n !== (i * 3 + 1) % n).map((i) => [i % n, (i * 3 + 1) % n, i % n < (i * 3 + 1) % n ? 1000 - (i % 200) : 1000]), ...upTo(n - 1).reverse().map((i) => [i, i + 1, i ? -1 : -1000]), [n - 1, 0, 1000]] }),
  approaches: [{ code: { js: `
function latestStarts(n, rules) {
  const start = Array(n).fill(0);                 //@ begin
  for (let round = 1; round <= n; round++) {
    let moved = false;
    for (const [a, b, d] of rules) {
      if (start[b] <= start[a] + d) continue;     //@ holds
      start[b] = start[a] + d;                    //@ push
      moved = true;
    }
    if (!moved) return start;                     //@ quiet
  }
  return [];                                      //@ against
}
` } }],
}
