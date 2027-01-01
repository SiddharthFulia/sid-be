// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['sorting', 'binary-search'],
  call: {
    name: 'bestPay',
    takes: { jobs: { type: 'int[][]', label: 'Jobs as [start, end, pay]', min: 0, max: 100000, least: 1, upTo: 5000, most: 6 } },
    gives: 'int',
    valid({ jobs }) {
      if (jobs.some((j) => j.length !== 3)) return 'Each job needs three numbers: start, end and pay.'
      if (jobs.some(([a, b]) => a >= b)) return 'Each job has to end later than it starts.'
      if (jobs.some((j) => j[2] > 1000)) return 'The pay of a job can be up to 1,000.'
    },
  },
  examples: [
    { in: { jobs: [[4, 8, 9], [0, 2, 6], [5, 9, 7], [2, 7, 7], [7, 11, 4], [3, 6, 1]] }, out: 17, why: '6 + 7 + 4 = 17, from 0 to 2, 2 to 7 and 7 to 11. The best-paid job, the one for 9, is turned down.' },
    { in: { jobs: [[1, 9, 10], [1, 3, 4], [4, 6, 4]] }, out: 10, why: 'The two short jobs bring 8 together. The long one alone is worth more.' },
    { in: { jobs: [[2, 5, 3], [2, 5, 8], [3, 4, 5]] }, out: 8, why: 'All three overlap, so only one can be accepted.' },
  ],
  cases: [
    { name: 'One job', in: { jobs: [[3, 5, 7]] } },
    { name: 'All fit behind each other', in: { jobs: [[4, 6, 2], [0, 2, 3], [2, 4, 5]] } },
    { name: 'All overlap', in: { jobs: [[0, 9, 4], [1, 8, 6], [2, 7, 5]] } },
    { name: 'Many small ones beat a large one', in: { jobs: [[0, 10, 9], [0, 3, 4], [3, 6, 4], [6, 10, 4]] } },
    { name: 'A short well-paid one in the middle', in: { jobs: [[0, 5, 8], [4, 6, 6], [5, 10, 8]] } },
    { name: 'The first to end is badly paid', in: { jobs: [[0, 2, 1], [1, 5, 9], [5, 7, 3]] } },
    { name: 'A gap between the jobs', in: { jobs: [[8, 9, 5], [0, 3, 5], [2, 9, 9]] } },
    { name: 'A job without pay', in: { jobs: [[0, 4, 0], [2, 6, 1000]] } },
    { name: 'One job fills the whole time', in: { jobs: [[0, 100000, 1000], [0, 1, 1]] } },
  ],
  large: [5000],
  random(r, n = null) {
    if (!n) return { jobs: range(0, r.int(1, 6)).map(() => { const a = r.int(0, 9); return [a, a + r.int(1, 5), r.int(1, 9)] }) }
    return { jobs: range(0, n).map(() => { const a = r.int(0, 90000); return [a, a + r.int(1, r.pick([50, 2000, 9000])), r.int(0, 1000)] }) }
  },
  worst: (n) => ({ jobs: range(0, n).map((i) => [i, 50000 + i, (i * 7919) % 1001]) }),
  approaches: [{ code: { js: `
function bestPay(jobs) {
  const sorted = [...jobs].sort((a, b) => a[0] - b[0]);   //@ sort
  const n = sorted.length;
  const best = new Array(n + 1).fill(0);             //@ begin
  for (let i = n - 1; i >= 0; i--) {
    let low = i + 1, high = n;                       //@ look
    while (low < high) {                             //@ look
      const mid = (low + high) >> 1;                 //@ look
      if (sorted[mid][0] < sorted[i][1]) low = mid + 1;   //@ look
      else high = mid;                               //@ look
    }
    best[i] = Math.max(best[i + 1], sorted[i][2] + best[low]);   //@ write
  }
  return best[0];                                    //@ end
}
` } }],
}
