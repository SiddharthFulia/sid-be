// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const sumOf = (xs) => xs.reduce((s, x) => s + x, 0)
const list = (things, tone = {}) => ({ rows: [0, 1].map((f) => things.map((t) => t[f])), top: upTo(things.length), left: ['grams', 'points'], tone: Object.fromEntries(Object.entries(tone).map(([name, ids]) => [name, ids.flatMap((i) => [[0, i], [1, i]])])) })
export default {
  level: 'medium',
  call: {
    name: 'bestLoad',
    takes: {
      experiments: { type: 'int[][]', label: 'Experiments [grams, points]', min: 1, max: 1000000000, least: 1, upTo: 100, most: 5, width: 2 },
      limit: { type: 'int', label: 'Grams the rocket can lift', min: 0, max: 1000000000, most: 20 },
    },
    gives: 'int',
    valid: ({ experiments }) => (experiments.some((e) => e[1] > 1000) ? 'An experiment has 1 to 1,000 points.' : undefined),
  },
  examples: [
    { in: { experiments: [[7, 3], [5, 2], [4, 2]], limit: 9 }, out: 4, why: 'The second and the third weigh 9 grams together and bring 2 + 2 points. The first has the most points, but after it nothing else fits.' },
    { in: { experiments: [[12, 5], [10, 4], [9, 3]], limit: 20 }, out: 7, why: 'The last two weigh 19 grams, so 1 gram stays free. The first one is too heavy together with any other.' },
    { in: { experiments: [[8, 9]], limit: 7 }, out: 0, why: 'The only experiment is too heavy, so the rocket flies without one.' },
  ],
  hidden: [
    { name: 'The rocket can lift nothing', in: { experiments: [[1, 5], [2, 8]], limit: 0 }, breaks: 'Cells for unreachable totals that begin with 0. Then every total seems to weigh nothing.', catches: ['Begins with 0 everywhere'] },
    { name: 'Everything fits', in: { experiments: [[2, 3], [4, 1], [1, 2]], limit: 20 }, breaks: 'A table that ends before the sum of all points.' },
    { name: 'It would fit twice', in: { experiments: [[2, 5], [9, 7]], limit: 8 }, breaks: 'Filling the table from the small totals up. The cell for 5 points is new already when the cell for 10 reads it.', catches: ['Fills the table from the front'] },
    { name: 'Equal points, different weight', in: { experiments: [[7, 4], [3, 4], [8, 4]], limit: 3 }, breaks: 'Keeping the first weight that reaches a total. The second experiment reaches it with less.', catches: ['Keeps the first weight it finds'] },
    { name: 'A gap between the totals', in: { experiments: [[3, 6], [9, 2]], limit: 5 }, breaks: 'Going up from 0 points and stopping where it does not fit. 2 points are too heavy, but 6 points are light enough.', catches: ['Stops at the first gap'] },
    { name: 'Exactly as much as it can lift', in: { experiments: [[9, 4], [4, 3], [5, 2]], limit: 9 }, breaks: 'Taking the one with the most points first. And a load of exactly `limit` grams is allowed.', catches: ['Takes the most points first'] },
    { name: 'A few very heavy ones', size: 5, make: (r, n) => ({ experiments: r.list(n, (i) => [r.int(500000001, 600000000), i + 1]), limit: 1000000000 }), want: ({ experiments }) => Math.max(...experiments.map((e) => e[1])), breaks: 'Adding up in 32 bits. No two of them fit together. But all five weigh more than 2.5 billion grams, and that becomes a negative number, which seems to fit.', catches: ['by-weight', 'Adds up in 32 bits'] },
    { name: 'Largest size, by chance', size: 100, make: 'random', breaks: 'One cell for each gram. A billion cells do not fit into the memory.', catches: ['take-or-leave', 'by-weight', 'Fills the table from the front'] },
    { name: 'Largest size, as many points as possible', size: 100, make: (r, n) => ({ experiments: r.list(n, () => [r.int(1, 100000000), 1000]), limit: 1000000000 }), want: ({ experiments, limit }) => { let left = limit, points = 0; for (const [g] of [...experiments].sort((a, b) => a[0] - b[0])) if (g <= left) { left -= g; points += 1000 } else break; return points }, breaks: 'Each total is a multiple of 1,000 here, so almost all cells of the table stay unreachable.', catches: ['take-or-leave', 'by-weight', 'Stops at the first gap', 'Keeps the first weight it finds'] },
    { name: 'Largest size, all of it fits', size: 100, make: (r, n) => ({ experiments: r.list(n, () => [r.int(1, Math.floor(1000000000 / n)), 1000]), limit: 1000000000 }), want: ({ experiments }) => sumOf(experiments.map((e) => e[1])), breaks: 'A table that ends too early. All experiments fit, and the answer is the largest one there is, 100,000 points. Trying both possibilities each time takes longest here.', catches: ['take-or-leave', 'by-weight', 'Stops at the first gap'] },
    { name: 'Largest size, one point each', size: 100, make: (r, n) => ({ experiments: r.list(n, () => [r.int(900000000, 1000000000), 1]), limit: 1000000000 }), want: () => 1, breaks: 'Adding up in 32 bits. Two experiments are too heavy already, and a hundred weigh about 95 billion grams.', catches: ['by-weight', 'Adds up in 32 bits'] },
    { name: 'Largest size, heavy means many points', size: 100, make: (r, n) => ({ experiments: r.list(n, () => { const p = r.int(200, 1000); return [p * 50000 + r.int(0, 1000000), p] }), limit: 1000000000 }), breaks: 'Going by points alone. All experiments are about equally good here, and the last few grams decide.', catches: ['take-or-leave', 'by-weight', 'Takes the most points first'] },
  ],
  random: (r, n) => (n
    ? { experiments: r.list(n, () => [r.int(1, r.pick([10000000, 100000000, 1000000000])), r.int(1, 1000)]), limit: 1000000000 }
    : { experiments: r.list(r.int(1, 5), () => [r.int(1, 9), r.int(1, 6)]), limit: r.int(0, 20) }),
  worst: (n) => ({ experiments: upTo(n).map((i) => [1 + (i % 7), 1 + ((i * 5) % 9)]), limit: 1000000 }),
  approaches: [{ code: { js: `
function bestLoad(experiments, limit) {
  let total = 0;
  for (const [, points] of experiments) total += points;
  const least = new Array(total + 1).fill(Infinity);
  least[0] = 0;                                            //@ begin
  let reach = 0;
  for (const [grams, points] of experiments) {             //@ next
    reach += points;
    for (let t = reach; t >= points; t--) {
      const weight = least[t - points] + grams;
      if (weight < least[t]) least[t] = weight;            //@ put
    }
  }
  while (least[total] > limit) total--;                    //@ fall
  return total;                                            //@ end
}
` } }],
}
