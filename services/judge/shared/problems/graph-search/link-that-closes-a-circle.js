// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'medium',
  call: {
    name: 'firstCircle',
    takes: {
      n: { type: 'int', label: 'Boxes', min: 2, max: 100000, most: 8 },
      cables: { type: 'int[][]', label: 'Cables, in their order', min: 0, max: 99999, least: 0, upTo: 100000, most: 10 },
    },
    gives: 'int',
    valid({ n, cables }) {
      if (cables.some((c) => c.length !== 2)) return 'Each cable needs two boxes, such as [0, 3].'
      const far = cables.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no box ${far}. With ${n} boxes the last one is ${n - 1}.`
      if (cables.some(([a, b]) => a === b)) return 'A cable joins two different boxes.'
    },
  },
  examples: [
    { in: { n: 6, cables: [[0, 1], [2, 3], [1, 2], [4, 5], [0, 3], [3, 5], [4, 2]] }, out: 4, why: 'Cable #4 joins 0 and 3. Over 1 and 2 there was a way between them already, so now the circle 0, 1, 2, 3 is closed. Cable #6 closes another circle, but later.' },
    { in: { n: 5, cables: [[3, 1], [1, 4], [0, 2], [4, 0]] }, out: -1, why: 'The last cable joins two groups that had nothing to do with each other. All boxes hang together now, but there is no circle.' },
    { in: { n: 4, cables: [[2, 0], [3, 1], [0, 2]] }, out: 2, why: 'Cable #2 joins 0 and 2 once more. A message can go along one cable and come back along the other.' },
  ],
  cases: [
    { name: 'No cables', in: { n: 3, cables: [] } },
    { name: 'The same cable twice, at once', in: { n: 2, cables: [[0, 1], [1, 0]] } },
    { name: 'A ring that closes with the last cable', in: { n: 7, cables: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]] } },
    { name: 'A small ring beside loose boxes', in: { n: 8, cables: [[5, 6], [6, 7], [7, 5]] } },
    { name: 'All cables lead to one box', in: { n: 8, cables: [[7, 0], [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]] } },
    { name: 'Rows joined at their ends', in: { n: 8, cables: [[0, 1], [2, 3], [4, 5], [6, 7], [1, 3], [5, 7], [0, 2], [4, 6]] } },
    { name: 'Groups made of groups', in: { n: 8, cables: [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [4, 6], [0, 4], [7, 1]] } },
    { name: 'Two groups that meet late', in: { n: 8, cables: [[1, 0], [2, 1], [3, 2], [5, 4], [6, 5], [7, 6], [0, 7], [3, 4]] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(2, 8)) {
    const two = () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n] }
    return { n, cables: r.list(n > 8 ? n : r.int(0, Math.min(10, n + 2)), two) }
  },
  worst: (n) => ({ n, cables: Array.from({ length: n }, (_, i) => [i, (i + 1) % n]) }),
  approaches: [{ code: { js: `
function firstCircle(n, cables) {
  const parent = Array.from({ length: n }, (_, box) => box);   //@ begin
  const size = Array(n).fill(1);                               //@ begin

  function top(box) {
    while (parent[box] !== box) {                              //@ climb
      parent[box] = parent[parent[box]];                       //@ climb
      box = parent[box];                                       //@ climb
    }
    return box;
  }

  for (let i = 0; i < cables.length; i++) {
    let x = top(cables[i][0]), y = top(cables[i][1]);          //@ look
    if (x === y) return i;                                     //@ found
    if (size[x] < size[y]) [x, y] = [y, x];
    parent[y] = x;                                             //@ join
    size[x] += size[y];                                        //@ join
  }
  return -1;                                                   //@ none
}
` } }],
}
