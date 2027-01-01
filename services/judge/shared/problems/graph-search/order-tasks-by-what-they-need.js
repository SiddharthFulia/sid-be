// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const isOrder = (got, { n, rules }) => {
  const place = Array(n).fill(-1)
  got.forEach((job, i) => { place[job] = i })
  return got.length === n && !place.includes(-1) && rules.every(([before, after]) => place[before] < place[after])
}
export default {
  level: 'medium',
  call: {
    name: 'orderJobs',
    takes: {
      n: { type: 'int', label: 'Jobs', min: 1, max: 50000, most: 8 },
      rules: { type: 'int[][]', label: 'Rules (first, later)', min: 0, max: 49999, least: 0, upTo: 50000, most: 10 },
    },
    gives: 'int[]',
    valid({ n, rules }) {
      if (rules.some((r) => r.length !== 2)) return 'Each rule needs two jobs, such as [0, 3].'
      const far = rules.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no job ${far}. With ${n} jobs the last one is ${n - 1}.`
      if (rules.some(([a, b]) => a === b)) return 'A rule needs two different jobs.'
    },
  },
  examples: [
    { in: { n: 6, rules: [[3, 0], [0, 1], [3, 4], [4, 1], [1, 5], [2, 0]] }, out: [2, 3, 0, 4, 1, 5], why: 'Jobs 2 and 3 need nothing. After them 0 and 4 are possible, then 1, and 5 comes last. 3, 4, 2, 0, 1, 5 would be right too.' },
    { in: { n: 4, rules: [[0, 1], [1, 2], [2, 3], [3, 1]] }, out: [], why: '1 has to come before 2, 2 before 3, and 3 before 1. None of the three can ever be the first.' },
    { in: { n: 3, rules: [[2, 1]] }, out: [0, 2, 1], why: 'No rule names job 0, but it has to be in the list as well. It may stand anywhere.' },
  ],
  cases: [
    { name: 'One job', in: { n: 1, rules: [] } },
    { name: 'No rules', in: { n: 4, rules: [] } },
    { name: 'A chain against the numbers', in: { n: 5, rules: [[1, 0], [2, 1], [3, 2], [4, 3]] } },
    { name: 'Two jobs wait for each other', in: { n: 2, rules: [[0, 1], [1, 0]] } },
    { name: 'The same rule twice', in: { n: 3, rules: [[2, 0], [2, 0], [0, 1]] } },
    { name: 'One needs all the others', in: { n: 6, rules: [[1, 0], [2, 0], [3, 0], [4, 0], [5, 0]] } },
    { name: 'A short and a long way to a job', in: { n: 5, rules: [[0, 4], [0, 1], [1, 2], [2, 3], [3, 4]] } },
    { name: 'A circle at the end of a chain', in: { n: 5, rules: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 2]] } },
    { name: 'One group has a circle', in: { n: 6, rules: [[0, 1], [1, 2], [3, 4], [4, 5], [5, 3]] } },
  ],
  large: [2000, 50000],
  random(r, n) {
    if (n) { const mix = r.shuffle(r.list(n, (i) => i)); return { n, rules: r.list(n, () => { const a = r.int(0, n - 2); return [mix[a], mix[r.int(a + 1, Math.min(n - 1, a + 50))]] }) } }
    n = r.int(2, 7)
    const mix = r.shuffle(r.list(n, (i) => i)), rules = []
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (rules.length < 9 && r.chance(0.42)) rules.push([mix[a], mix[b]])
    if (n > 2 && r.chance(0.2)) { const [a, b] = r.shuffle(r.list(n, (i) => i)); rules.push([a, b]) }
    return { n, rules: r.shuffle(rules) }
  },
  worst: (n) => ({ n, rules: Array.from({ length: n }, (_, i) => (i ? [i, i - 1] : [n - 1, 0])) }),
  same: (got, want, input) => Array.isArray(got) && (got.length ? isOrder(got, input) : !want.length),
  approaches: [{ code: { js: `
function orderJobs(n, rules) {
  const later = Array.from({ length: n }, () => []);   //@ begin
  for (const [before, after] of rules) later[before].push(after);   //@ begin

  const state = Array(n).fill("new");          //@ begin
  const order = [];
  for (let start = 0; start < n; start++) {
    if (state[start] !== "new") continue;
    state[start] = "open";                     //@ start
    const path = [start];                      //@ start
    while (path.length > 0) {
      const job = path[path.length - 1];
      if (later[job].length === 0) {
        path.pop();                            //@ back
        state[job] = "done";                   //@ back
        order.push(job);                       //@ back
        continue;
      }
      const after = later[job].pop();          //@ next
      if (state[after] === "open") return [];  //@ circle
      if (state[after] === "new") {
        state[after] = "open";                 //@ go
        path.push(after);                      //@ go
      }
    }
  }

  return order.reverse();                      //@ end
}
` } }],
}
