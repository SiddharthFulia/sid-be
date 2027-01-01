// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const islands = (k) => (k === 1 ? '1 island' : `${k} islands`)
export default {
  level: 'easy',
  sections: ['offline-methods'],
  call: {
    name: 'largestGroups',
    takes: {
      n: { type: 'int', label: 'Islands', min: 1, max: 50000, most: 9 },
      ferries: { type: 'int[][]', label: 'Ferry lines (between, and)', min: 0, max: 49999, least: 0, upTo: 50000, most: 9 },
    },
    gives: 'int[]',
    valid({ n, ferries }) {
      if (ferries.some((f) => f.length !== 2)) return 'Each ferry line needs two islands, such as [0, 3].'
      if (ferries.some(([a, b]) => a === b)) return 'A ferry line has to join two different islands.'
      const far = ferries.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no island ${far}. With ${islands(n)} the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 8, ferries: [[0, 3], [5, 6], [2, 5], [3, 1], [6, 2], [1, 5], [7, 4]] }, out: [2, 2, 3, 3, 3, 6, 6], why: 'The line between 1 and 5 joins two groups of 3, so there are 6. The last line makes a new group of 2, but the largest stays as it was.' },
    { in: { n: 4, ferries: [[2, 0], [0, 2], [1, 2]] }, out: [2, 2, 3], why: 'The second line joins two islands that are in one group already. Nothing changes.' },
    { in: { n: 6, ferries: [[4, 5], [0, 1], [2, 3], [5, 0]] }, out: [2, 2, 2, 4], why: 'Three pairs of the same size, then the last line joins two of them.' },
  ],
  cases: [
    { name: 'One island', in: { n: 1, ferries: [] } },
    { name: 'No line at all', in: { n: 3, ferries: [] } },
    { name: 'Two islands', in: { n: 2, ferries: [[1, 0]] } },
    { name: 'One group grows by one each time', in: { n: 6, ferries: [[3, 0], [0, 5], [5, 1], [2, 5], [4, 2]] } },
    { name: 'A line inside the group', in: { n: 5, ferries: [[0, 1], [1, 2], [2, 0], [3, 4]] } },
    { name: 'The same line again and again', in: { n: 4, ferries: [[1, 3], [3, 1], [1, 3], [3, 1]] } },
    { name: 'Another group takes the lead', in: { n: 9, ferries: [[0, 1], [1, 2], [3, 4], [5, 6], [4, 6], [6, 7], [8, 7]] } },
    { name: 'Pairs, then pairs of pairs', in: { n: 8, ferries: [[0, 1], [2, 3], [4, 5], [6, 7], [1, 2], [5, 6], [0, 7]] } },
  ],
  large: [500, 50000],
  random(r, n) {
    const size = n || r.int(2, 9)
    const line = () => { const a = r.int(0, size - 1), b = r.int(0, size - 2); return [a, b >= a ? b + 1 : b] }
    return { n: size, ferries: r.list(n || r.int(1, 9), line) }
  },
  worst(n) {
    const ferries = [], half = Math.max(2, n >> 1)
    for (let wide = 1; wide < half; wide *= 2) for (let i = 0; i + wide < half; i += 2 * wide) ferries.push([i + wide - 1, Math.min(half - 1, i + 2 * wide - 1)])
    while (ferries.length < n) ferries.push([ferries.length % (half - 1), half - 1])
    return { n, ferries }
  },
  approaches: [{ code: { js: `
function largestGroups(n, ferries) {
  const parent = Array.from({ length: n }, (_, i) => i);   //@ begin
  const size = Array(n).fill(1);               //@ begin

  function top(island) {
    while (parent[island] !== island) {        //@ find
      parent[island] = parent[parent[island]]; //@ climb
      island = parent[island];
    }
    return island;
  }

  let best = 1;
  const answers = [];
  for (const [a, b] of ferries) {
    let big = top(a), small = top(b);          //@ find
    if (big !== small) {                       //@ same
      if (size[big] < size[small]) [big, small] = [small, big];
      parent[small] = big;                     //@ hang
      size[big] += size[small];                //@ hang
      best = Math.max(best, size[big]);        //@ count
    }
    answers.push(best);
  }
  return answers;                              //@ end
}
` } }],
}
