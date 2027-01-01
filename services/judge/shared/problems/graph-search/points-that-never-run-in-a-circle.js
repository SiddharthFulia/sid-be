// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const cupsOf = (n) => Array.from({ length: n }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'medium',
  sections: ['advanced-graphs'],
  call: {
    name: 'certainCups',
    takes: {
      n: { type: 'int', label: 'Cups', min: 1, max: 50000, most: 8 },
      tubes: { type: 'int[][]', label: 'Tubes (from, to)', min: 0, max: 49999, least: 0, upTo: 100000, most: 11 },
    },
    gives: 'int[]',
    valid({ n, tubes }) {
      if (tubes.some((t) => t.length !== 2)) return 'Each tube needs two cups, such as [0, 3].'
      const far = tubes.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no cup ${far}. With ${n} cups the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 7, tubes: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [5, 3], [5, 4], [6, 5], [6, 0]] }, out: [3, 4, 5], why: 'From 3, 4 and 5 every way ends in cup 4. From 0, 1 and 2 the marble may go round and round, and from 6 it may get there through 0.' },
    { in: { n: 4, tubes: [[0, 2], [0, 1], [1, 3], [2, 3]] }, out: [0, 1, 2, 3], why: 'There are two ways from 0 to 3, but both end there. That is no circle.' },
    { in: { n: 4, tubes: [[3, 1], [1, 2], [2, 3], [0, 2]] }, out: [], why: 'Every cup leads into the circle of 1, 2 and 3, and the marble never gets out again.' },
  ],
  cases: [
    { name: 'One cup', in: { n: 1, tubes: [] } },
    { name: 'A tube into its own cup', in: { n: 3, tubes: [[1, 1], [0, 1], [0, 2]] } },
    { name: 'No tubes at all', in: { n: 5, tubes: [] } },
    { name: 'A long run down to 0', in: { n: 8, tubes: [[7, 6], [6, 5], [5, 4], [4, 3], [3, 2], [2, 1], [1, 0]] } },
    { name: 'The same tube twice', in: { n: 3, tubes: [[0, 1], [0, 1], [1, 2]] } },
    { name: 'Two cups send it to and fro', in: { n: 6, tubes: [[1, 2], [2, 1], [0, 1], [3, 4], [4, 5], [3, 5]] } },
    { name: 'A circle at the end of a long way', in: { n: 8, tubes: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 4], [0, 7]] } },
    { name: 'Many ways, no circle', in: { n: 6, tubes: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 5], [1, 4]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    // Mostly downhill in a hidden order, so that not everything ends in circles
    const place = r.shuffle(cupsOf(n)), m = n > 8 ? 2 * n : r.int(0, Math.min(11, 2 * n))
    const up = n > 8 ? 0.0002 : 0.2
    return { n, tubes: r.list(m, () => { const a = r.int(0, n - 1), b = r.int(0, n - 1); return (a < b) === r.chance(up) ? [place[a], place[b]] : [place[Math.max(a, b)], place[Math.min(a, b)]] }).filter(([a, b]) => a !== b || n < 9) }
  },
  worst(n) {
    const tubes = []
    for (let i = 0; i + 3 < n; i++) tubes.push([i, i + 1])
    for (let i = 0; i + 4 < n; i++) tubes.push([i, i + 2])
    tubes.push([n - 2, n - 1], [n - 1, n - 2])
    while (tubes.length < 2 * n) tubes.push([0, n - 1])
    return { n, tubes }
  },
  approaches: [{ code: { js: `
function certainCups(n, tubes) {
  const into = Array.from({ length: n }, () => []);
  const unsettled = Array(n).fill(0);                //@ count
  for (const [a, b] of tubes) {
    into[b].push(a);                                 //@ count
    unsettled[a]++;                                  //@ count
  }

  const ready = [];
  for (let cup = 0; cup < n; cup++) if (unsettled[cup] === 0) ready.push(cup);   //@ rest
  for (const cup of ready) {
    for (const before of into[cup]) {                //@ back
      unsettled[before]--;                           //@ back
      if (unsettled[before] === 0) ready.push(before);   //@ back
    }
  }
  return ready.sort((a, b) => a - b);                //@ end
}
` } }],
}
