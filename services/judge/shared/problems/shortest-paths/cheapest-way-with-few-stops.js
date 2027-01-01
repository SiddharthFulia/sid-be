// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ends = ([a, b]) => [a, b]
export default {
  level: 'medium',
  call: {
    name: 'lowestPrice',
    takes: {
      n: { type: 'int', label: 'Towns', min: 1, max: 100, most: 6 },
      trains: { type: 'int[][]', label: 'Trains (from, to, price)', min: 0, max: 1000, least: 0, upTo: 1000, most: 10 },
      start: { type: 'int', label: 'Start', min: 0, max: 99 },
      goal: { type: 'int', label: 'Goal', min: 0, max: 99 },
      changes: { type: 'int', label: 'Changes at most', min: 0, max: 99, most: 5 },
    },
    gives: 'int',
    valid({ n, trains, start, goal }) {
      if (trains.some((t) => t.length !== 3)) return 'Each train needs two towns and a price, such as [0, 3, 40].'
      const far = [start, goal, ...trains.flatMap(ends)].find((x) => x >= n)
      if (far !== undefined) return `There is no town ${far}. With ${n} towns the last one is ${n - 1}.`
      if (trains.some(([a, b]) => a === b)) return 'A train leads from one town to another one.'
      if (trains.some((t) => t[2] < 1)) return 'Every ticket costs at least 1.'
    },
  },
  examples: [
    { in: { n: 5, trains: [[0, 1, 2], [0, 4, 20], [1, 2, 2], [1, 3, 8], [0, 2, 7], [2, 3, 2], [3, 4, 2]], start: 0, goal: 4, changes: 2 }, out: 11, why: 'The four trains over 1, 2 and 3 cost only 8, but she would have to change three times. With two changes, 0-2-3-4 for 7 + 2 + 2 = 11 is the cheapest.' },
    { in: { n: 3, trains: [[0, 1, 3], [1, 2, 3]], start: 0, goal: 2, changes: 0 }, out: -1, why: 'Without a change she only gets to 1.' },
    { in: { n: 4, trains: [[2, 1, 5], [1, 0, 4], [2, 0, 12], [0, 3, 1]], start: 2, goal: 0, changes: 3 }, out: 9, why: 'She does not have to use all the changes. One is enough: 5 + 4 = 9.' },
  ],
  cases: [
    { name: 'There already', in: { n: 2, trains: [[0, 1, 4]], start: 1, goal: 1, changes: 0 } },
    { name: 'Without a change', in: { n: 3, trains: [[0, 1, 1], [1, 2, 1], [0, 2, 1000]], start: 0, goal: 2, changes: 0 } },
    { name: 'One change too few', in: { n: 5, trains: [[3, 4, 1], [2, 3, 1], [1, 2, 1], [0, 1, 1]], start: 0, goal: 4, changes: 2 } },
    { name: 'Just enough changes', in: { n: 5, trains: [[0, 1, 1], [2, 3, 1], [3, 4, 1], [1, 2, 1]], start: 0, goal: 4, changes: 3 } },
    { name: 'The train runs the other way', in: { n: 3, trains: [[1, 0, 5], [2, 1, 5]], start: 0, goal: 2, changes: 2 } },
    { name: 'Dear first train, cheap end', in: { n: 6, trains: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [0, 3, 6], [3, 4, 1], [4, 5, 1], [0, 5, 30]], start: 0, goal: 5, changes: 2 } },
    { name: 'A ring on the way', in: { n: 5, trains: [[0, 1, 2], [1, 2, 2], [2, 0, 2], [2, 3, 9], [1, 3, 14], [3, 4, 1]], start: 0, goal: 4, changes: 2 } },
    { name: 'Two trains on one line', in: { n: 3, trains: [[0, 1, 9], [0, 1, 4], [1, 2, 6], [1, 2, 3]], start: 0, goal: 2, changes: 1 } },
    { name: 'Already there', in: { n: 1, trains: [], start: 0, goal: 0, changes: 0 } },
  ],
  large: [100],
  random(r, n = r.int(2, 6)) {
    const trains = []
    if (n > 6) {
      while (trains.length < (n * n) / 10) { const a = r.int(0, n - 1), far = r.int(1, 12); trains.push([a, (a + far) % n, Math.min(1000, 20 * far + r.int(1, 90))]) }
      return { n, trains, start: 0, goal: n - 1, changes: Math.floor(n / 8) }
    }
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b && trains.length < 9 && r.chance(0.42)) trains.push([a, b, r.int(1, 12)])
    return { n, trains: r.shuffle(trains), start: r.int(0, n - 1), goal: r.int(0, n - 1), changes: r.int(0, 3) }
  },
  worst(n) {
    const trains = []
    for (let i = 0; i < n - 1; i++) trains.push([i, i + 1, 1])
    for (let i = 0; i < n - 2; i++) trains.push([i, i + 2, 3])
    for (let i = 0; trains.length < (n * n) / 10; i++) { const a = i % (n - 1); trains.push([n - 1 - a, (i * 7) % (n - 1 - a), 1000]) }
    return { n, trains, start: 0, goal: n - 1, changes: n - 1 }
  },
  approaches: [{ code: { js: `
function lowestPrice(n, trains, start, goal, changes) {
  let best = Array(n).fill(Infinity);            //@ begin
  best[start] = 0;                               //@ begin
  for (let round = 1; round <= changes + 1; round++) {
    const longer = [...best];                    //@ copy
    for (const [a, b, price] of trains) {        //@ ride
      longer[b] = Math.min(longer[b], best[a] + price);   //@ ride cheaper
    }
    best = longer;
  }
  return best[goal] === Infinity ? -1 : best[goal];   //@ end
}
` } }],
}
