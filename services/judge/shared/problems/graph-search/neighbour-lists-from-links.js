// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
const key = (a, b) => `${Math.min(a, b)} ${Math.max(a, b)}`
export default {
  level: 'easy',
  call: {
    name: 'neighbourLists',
    takes: {
      n: { type: 'int', label: 'Plots', min: 1, max: 20000, most: 12 },
      fences: { type: 'int[][]', label: 'Fences', min: 0, max: 19999, least: 0, upTo: 20000, most: 9 },
    },
    gives: 'int[][]',
    valid({ n, fences }) {
      if (fences.some((f) => f.length !== 2)) return 'Each fence needs two plots, such as [0, 3].'
      const far = fences.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no plot ${far}. With ${n} plots the last one is ${n - 1}.`
      const same = fences.find(([a, b]) => a === b)
      if (same) return `[${same.join(', ')}]: a plot is no neighbour of itself.`
      const seen = new Set()
      for (const [a, b] of fences) { if (seen.has(key(a, b))) return `The fence between ${a} and ${b} is named twice.`; seen.add(key(a, b)) }
    },
  },
  examples: [
    { in: { n: 6, fences: [[3, 1], [0, 3], [5, 3], [1, 0], [4, 1], [3, 4]] }, out: [[1, 3], [0, 3, 4], [], [0, 1, 4, 5], [1, 3], [3]], why: 'Plot 3 stands in four of the fences, next to 1, 0, 5 and 4. Plot 2 stands in none, but still has its entry.' },
    { in: { n: 3, fences: [[2, 0]] }, out: [[2], [], [0]], why: 'One fence gives two entries: 2 is a neighbour of 0, and 0 is one of 2.' },
  ],
  cases: [
    { name: 'One plot', in: { n: 1, fences: [] } },
    { name: 'No fences at all', in: { n: 4, fences: [] } },
    { name: 'Two neighbours', in: { n: 2, fences: [[1, 0]] } },
    { name: 'Numbers with two digits', in: { n: 12, fences: [[11, 2], [10, 11], [11, 1], [9, 11]] } },
    { name: 'One plot in the middle of all', in: { n: 7, fences: [[3, 6], [0, 3], [3, 4], [2, 3], [3, 5], [1, 3]] } },
    { name: 'Everybody next to everybody', in: { n: 4, fences: [[3, 2], [3, 1], [3, 0], [2, 1], [2, 0], [1, 0]] } },
    { name: 'The last plot has no neighbour', in: { n: 5, fences: [[2, 1], [1, 0], [3, 1]] } },
    { name: 'A row of ten and two', in: { n: 12, fences: [[0, 10], [0, 9], [0, 2], [11, 0], [10, 2]] } },
  ],
  large: [2000, 20000],
  random(r, size) {
    const n = size ?? r.int(2, 12), most = size ?? r.int(1, Math.min(9, (n * (n - 1)) / 2)), pairs = new Map()
    while (pairs.size < most) { const a = r.int(0, n - 1), b = r.int(0, n - 1); if (a !== b) pairs.set(key(a, b), [a, b]) }
    return { n, fences: [...pairs.values()] }
  },
  worst: (n) => ({ n, fences: nodesOf(n - 1).map((i) => (i % 2 ? [n - 1 - i, 0] : [0, n - 1 - i])) }),
  approaches: [{ code: { js: `
function neighbourLists(n, fences) {
  const anyOrder = Array.from({ length: n }, () => []);   //@ begin
  const near = Array.from({ length: n }, () => []);   //@ begin
  for (const [a, b] of fences) {               //@ enter
    anyOrder[a].push(b);                       //@ enter
    anyOrder[b].push(a);                       //@ enter
  }

  for (let plot = 0; plot < n; plot++) {       //@ write
    for (const other of anyOrder[plot]) near[other].push(plot);   //@ write add
  }
  return near;                                 //@ end
}
` } }],
}
