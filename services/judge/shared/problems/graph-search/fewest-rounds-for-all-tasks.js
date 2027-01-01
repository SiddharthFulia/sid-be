// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  sections: ['advanced-graphs'],
  call: {
    name: 'fewestShifts',
    takes: {
      n: { type: 'int', label: 'Jobs', min: 1, max: 50000, most: 8 },
      rules: { type: 'int[][]', label: 'Rules (first, later)', min: 0, max: 49999, least: 0, upTo: 50000, most: 10 },
    },
    gives: 'int',
    valid({ n, rules }) {
      if (rules.some((r) => r.length !== 2)) return 'Each rule needs two jobs, such as [0, 3].'
      const far = rules.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no job ${far}. With ${n} jobs the last one is ${n - 1}.`
      const same = rules.find(([a, b]) => a === b)
      if (same) return `[${same.join(', ')}]: a rule needs two different jobs.`
    },
  },
  examples: [
    { in: { n: 7, rules: [[4, 2], [6, 2], [6, 3], [2, 5], [3, 0], [5, 0]] }, out: 4, why: 'First shift: 1, 4 and 6. Second: 2 and 3. Third: 5. Fourth: 0, which has to wait for 5 although 3 is long done.' },
    { in: { n: 3, rules: [[0, 1], [1, 2], [2, 1]] }, out: -1, why: '1 waits for 2, and 2 waits for 1. Neither can ever begin.' },
    { in: { n: 4, rules: [[2, 0], [2, 1], [2, 3]] }, out: 2, why: '2 in the first shift, and all the others together in the second.' },
  ],
  cases: [
    { name: 'One job', in: { n: 1, rules: [] } },
    { name: 'No rules', in: { n: 5, rules: [] } },
    { name: 'A chain against the numbers', in: { n: 5, rules: [[4, 3], [3, 2], [2, 1], [1, 0]] } },
    { name: 'A short way and a long one', in: { n: 5, rules: [[0, 4], [0, 1], [1, 2], [2, 3], [3, 4]] } },
    { name: 'One job waits for all others', in: { n: 6, rules: [[0, 5], [1, 5], [2, 5], [3, 5], [4, 5]] } },
    { name: 'All jobs in a circle', in: { n: 4, rules: [[0, 1], [1, 2], [2, 3], [3, 0]] } },
    { name: 'A circle at the end of a chain', in: { n: 6, rules: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 2], [4, 5]] } },
    { name: 'The same rule twice', in: { n: 3, rules: [[0, 1], [0, 1], [1, 2]] } },
    { name: 'Two chains of different length', in: { n: 7, rules: [[0, 1], [2, 3], [3, 4], [4, 5], [5, 6]] } },
  ],
  large: [2000, 50000],
  random(r, size) {
    const n = size ?? r.int(2, 8), mix = r.shuffle(nodesOf(n))
    const rules = r.list(size ?? r.int(1, 9), () => { const a = r.int(0, n - 2); return [mix[a], mix[r.int(a + 1, Math.min(n - 1, a + 50))]] })
    if (!size && r.chance(0.25)) rules.push([...r.pick(rules)].reverse())
    return { n, rules }
  },
  worst: (n) => ({ n, rules: nodesOf(n - 1).map((i) => [n - 2 - i, n - 1 - i]) }),
  approaches: [{ code: { js: `
function fewestShifts(n, rules) {
  const after = Array.from({ length: n }, () => []);   //@ count
  const waits = Array(n).fill(0);              //@ count
  for (const [a, b] of rules) {                //@ count
    after[a].push(b);                          //@ count
    waits[b]++;                                //@ count
  }

  let ready = [];                              //@ first
  for (let job = 0; job < n; job++) {          //@ first
    if (waits[job] === 0) ready.push(job);     //@ first
  }
  let shifts = 0, done = 0;                    //@ first
  while (ready.length > 0) {
    shifts++;                                  //@ shift
    done += ready.length;                      //@ shift
    const freed = [];                          //@ shift
    for (const job of ready) {                 //@ tick
      for (const other of after[job]) {        //@ tick
        waits[other]--;                        //@ tick
        if (waits[other] === 0) freed.push(other);   //@ tick free
      }
    }
    ready = freed;                             //@ tick
  }

  return done === n ? shifts : -1;             //@ end
}
` } }],
}
