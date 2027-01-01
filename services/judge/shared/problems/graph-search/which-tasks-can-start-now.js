// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const FIRST = [[1, 2], [5, 6], [2, 3], [0, 4], [4, 3], [0, 6]]
export default {
  level: 'easy',
  call: {
    name: 'startNow',
    takes: {
      n: { type: 'int', label: 'Tasks', min: 1, max: 5000, most: 8 },
      rules: { type: 'int[][]', label: 'Rules (first, then)', min: 0, max: 4999, least: 0, upTo: 10000, most: 10 },
      done: { type: 'int[]', label: 'Finished tasks', min: 0, max: 4999, least: 0, upTo: 5000, most: 8 },
    },
    gives: 'int[]',
    valid({ n, rules, done }) {
      if (rules.some((x) => x.length !== 2)) return 'Each rule needs two tasks, such as [0, 3].'
      const far = [...rules.flat(), ...done].find((x) => x >= n), ready = new Set(done)
      if (far !== undefined) return `There is no task ${far}. With ${n} tasks the last one is ${n - 1}.`
      if (rules.some(([a, b]) => a === b)) return 'A task cannot wait for itself.'
      if (ready.size < done.length) return 'Each finished task is in the list only once.'
      const early = rules.find(([a, b]) => ready.has(b) && !ready.has(a))
      if (early) return `Task ${early[1]} is finished, so task ${early[0]} has to be finished too: ${early[1]} needed it.`
    },
  },
  examples: [
    { in: { n: 7, rules: FIRST, done: [1, 0] }, out: [2, 4, 5], why: '2 needs only 1, and 4 needs only 0. Both are done. 5 needs nothing at all. But 6 needs 0 and 5, and 5 is not done yet.' },
    { in: { n: 4, rules: [[2, 0], [3, 2], [0, 1]], done: [] }, out: [3], why: 'Nothing is done yet. 1 waits for 0, 0 for 2 and 2 for 3. Only 3 waits for nothing.' },
    { in: { n: 3, rules: [[0, 2], [1, 2]], done: [2, 0, 1] }, out: [], why: 'Everything is finished, so there is nothing to begin with.' },
  ],
  cases: [
    { name: 'One task, nothing done', in: { n: 1, rules: [], done: [] } },
    { name: 'No rules at all', in: { n: 5, rules: [], done: [3, 1] } },
    { name: 'Only the last need is missing', in: { n: 5, rules: [[0, 4], [1, 4], [2, 4], [3, 4]], done: [2, 0, 1] } },
    { name: 'Only the first need is missing', in: { n: 5, rules: [[0, 4], [1, 4], [2, 4], [3, 4]], done: [3, 1, 2] } },
    { name: 'All needs are done', in: { n: 5, rules: [[0, 4], [1, 4], [2, 4], [3, 4]], done: [3, 0, 1, 2] } },
    { name: 'Two tasks wait for each other', in: { n: 3, rules: [[0, 1], [1, 0], [2, 0]], done: [2] } },
    { name: 'The same rule twice', in: { n: 4, rules: [[3, 0], [3, 0], [1, 2], [1, 2]], done: [3] } },
    { name: 'Rules against the order of the numbers', in: { n: 6, rules: [[5, 4], [4, 3], [3, 2], [5, 1], [1, 0]], done: [4, 5] } },
  ],
  large: [500, 5000],
  random(r, n) {
    const size = n || r.int(2, 7), order = r.shuffle(upTo(size)), rules = [], share = r.pick([0.2, 0.5, 0.8])
    const count = size > 1 ? (n ? size * 2 : r.int(1, Math.min(9, size + 2))) : 0, needs = upTo(size).map(() => [])
    for (let k = 0; k < count; k++) {
      const b = r.int(1, size - 1), a = r.int(Math.max(0, b - 6), b - 1)
      if (!n && needs[order[b]].includes(order[a])) continue
      rules.push([order[a], order[b]])
      needs[order[b]].push(order[a])
    }
    const done = new Set()
    for (const task of order) if (needs[task].every((a) => done.has(a)) && r.chance(share)) done.add(task)
    return { n: size, rules, done: r.shuffle([...done]) }
  },
  worst: (n) => ({ n, rules: n > 1 ? upTo(2 * n).map((i) => [i % (n - 1), n - 1]) : [], done: upTo(n).reverse() }),
  approaches: [{ code: { js: `
function startNow(n, rules, done) {
  const ready = Array(n).fill(false);
  for (const task of done) ready[task] = true; //@ mark

  const waits = Array(n).fill(false);
  for (const [first, then] of rules) {         //@ rule
    if (!ready[first]) waits[then] = true;     //@ rule wait
  }

  const answer = [];
  for (let task = 0; task < n; task++) {
    if (!ready[task] && !waits[task]) answer.push(task); //@ pick
  }
  return answer;
}
` } }],
}
