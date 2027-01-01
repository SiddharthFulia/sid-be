// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
const ends = ([a, b]) => [a, b]
export default {
  level: 'easy',
  call: {
    name: 'mostPassengers',
    takes: {
      n: { type: 'int', label: 'Towns', min: 1, max: 2000, most: 7 },
      lines: { type: 'int[][]', label: 'Lines (town, town, passengers)', min: 0, max: 5000, least: 0, upTo: 5000, most: 10 },
    },
    gives: 'int',
    valid({ n, lines }) {
      if (lines.some((l) => l.length !== 3)) return 'Each line needs two towns and its passengers, such as [0, 3, 50].'
      const far = lines.flatMap(ends).find((x) => x >= n)
      if (far !== undefined) return `There is no town ${far}. With ${n} towns the last one is ${n - 1}.`
      if (lines.some(([a, b]) => a === b)) return 'A line joins two different towns.'
      if (lines.some((l) => l[2] < 1)) return 'Each line has at least 1 passenger.'
      const near = nodesOf(n).map(() => []), seen = new Set([0])
      for (const [a, b] of lines) { near[a].push(b); near[b].push(a) }
      for (const x of seen) for (const y of near[x]) seen.add(y)
      const cut = nodesOf(n).find((x) => !seen.has(x))
      if (cut !== undefined) return `Town ${cut} cannot be reached from town 0, even with all lines open.`
    },
  },
  examples: [
    { in: { n: 6, lines: [[2, 3, 3], [0, 1, 9], [4, 5, 5], [0, 2, 7], [1, 4, 4], [3, 5, 2], [1, 2, 8], [3, 4, 6]] }, out: 32, why: 'Keep 0-1, 1-2, 3-4, 4-5 and 1-4: 9 + 8 + 6 + 5 + 4 = 32. The line 0-2 has 7 passengers and is closed all the same, because it only shortens the way over 1.' },
    { in: { n: 3, lines: [[0, 1, 5], [1, 2, 5], [2, 0, 5]] }, out: 10, why: 'Any one of the three lines can be closed.' },
    { in: { n: 3, lines: [[0, 1, 80], [1, 2, 1]] }, out: 81, why: 'Both lines are needed, even the one with a single passenger.' },
  ],
  cases: [
    { name: 'One town', in: { n: 1, lines: [] } },
    { name: 'Only as many lines as needed', in: { n: 5, lines: [[3, 1, 2], [0, 4, 7], [4, 1, 1], [2, 0, 5000]] } },
    { name: 'The weakest line is needed', in: { n: 6, lines: [[0, 1, 9], [1, 2, 9], [2, 0, 9], [3, 4, 9], [4, 5, 9], [5, 3, 9], [2, 3, 1]] } },
    { name: 'All lines are equally strong', in: { n: 4, lines: [[0, 1, 6], [0, 2, 6], [0, 3, 6], [1, 2, 6], [1, 3, 6], [2, 3, 6]] } },
    { name: 'Two lines between the same towns', in: { n: 3, lines: [[0, 1, 4], [1, 0, 6], [1, 2, 3], [2, 1, 2]] } },
    { name: 'One large ring', in: { n: 6, lines: [[0, 1, 5], [1, 2, 8], [2, 3, 4], [3, 4, 9], [4, 5, 7], [5, 0, 6]] } },
    { name: 'Strong pairs, weak lines between them', in: { n: 6, lines: [[0, 1, 90], [2, 3, 80], [4, 5, 70], [1, 2, 3], [3, 4, 2], [5, 0, 1]] } },
  ],
  large: [500, 2000],
  random(r, n = r.int(2, 6)) {
    const lines = Array.from({ length: n - 1 }, (_, i) => [i + 1, r.int(Math.max(0, i - 30), i), r.int(1, n > 7 ? 5000 : 9)])
    if (n > 7) while (lines.length < 2.5 * n) { const a = r.int(0, n - 1); lines.push([a, (a + r.int(1, n - 1)) % n, r.int(1, 5000)]) }
    else for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (lines.length < 9 && r.chance(0.5) && !lines.some(([x, y]) => x === b && y === a)) lines.push([a, b, r.int(1, 9)])
    return { n, lines: r.shuffle(lines) }
  },
  worst: (n) => ({ n, lines: Array.from({ length: Math.floor(2.5 * n) }, (_, i) => (i < n - 1 ? [i, i + 1, 5000 - (i % 1000)] : [i % 7, n - 1 - (i % 5), 1 + ((i * 7919) % 3000)])) }),
  approaches: [{ code: { js: `
function mostPassengers(n, lines) {
  const parent = Array.from({ length: n }, (_, i) => i);

  function top(x) {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }

  let total = 0, opened = 0;
  for (const [p, q, passengers] of [...lines].sort((x, y) => y[2] - x[2])) {   //@ sort
    const a = top(p), b = top(q);                //@ next
    if (a === b) continue;                       //@ next
    parent[a] = b;                               //@ open
    total += passengers;                         //@ open
    if (++opened === n - 1) break;               //@ open
  }
  return total;                                  //@ end
}
` } }],
}
