// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['range-queries'],
  call: {
    name: 'speciesInRanges',
    takes: {
      birds: { type: 'int[]', label: 'Species, minute by minute', min: 1, max: 100000, least: 1, upTo: 100000, most: 8 },
      ranges: { type: 'int[][]', label: 'Questions: [first, last]', min: 0, max: 99999, least: 1, upTo: 100000, most: 4 },
    },
    gives: 'int[]',
    valid({ birds, ranges }) {
      for (const r of ranges) {
        if (r.length !== 2) return 'Questions: each one needs two minutes, the first and the last.'
        if (r[0] > r[1]) return `Questions: ${r[0]} to ${r[1]} ends before it begins.`
        if (r[1] >= birds.length) return `Questions: there is no minute ${r[1]}. The last one is ${birds.length - 1}.`
      }
    },
  },
  examples: [
    { in: { birds: [3, 5, 3, 8, 5, 5, 2], ranges: [[3, 6], [0, 2], [2, 3], [1, 5]] }, out: [3, 2, 2, 3], why: 'From minute 3 to 6 came 8, 5, 5, 2, so three species. From 0 to 2 came 3, 5, 3: the 3 was there twice and counts once.' },
    { in: { birds: [4, 4, 9, 4], ranges: [[0, 3], [0, 1], [1, 2]] }, out: [2, 1, 2], why: 'In all four minutes only 4 and 9 came. The first two minutes belong to the 4 alone.' },
  ],
  cases: [
    { name: 'One minute, one question', in: { birds: [6], ranges: [[0, 0]] } },
    { name: 'Always the same species', in: { birds: [2, 2, 2, 2, 2], ranges: [[0, 4], [1, 3], [2, 2]] } },
    { name: 'Every species once', in: { birds: [5, 1, 4, 2, 3], ranges: [[0, 4], [1, 2], [3, 4]] } },
    { name: 'Two species taking turns', in: { birds: [7, 1, 7, 1, 7, 1], ranges: [[0, 5], [1, 4], [3, 3], [4, 5]] } },
    { name: 'The same question twice', in: { birds: [1, 2, 1, 3], ranges: [[1, 3], [0, 2], [1, 3]] } },
    { name: 'Questions from the end to the front', in: { birds: [1, 1, 2, 3, 2, 1], ranges: [[5, 5], [4, 5], [3, 4], [1, 2], [0, 1]] } },
    { name: 'The first minute comes back at the end', in: { birds: [9, 1, 2, 3, 9], ranges: [[0, 4], [1, 4], [0, 3], [1, 3]] } },
    { name: 'Largest species number', in: { birds: [100000, 1, 100000, 99999], ranges: [[0, 3], [0, 2]] } },
  ],
  large: [1000, 100000],
  random(r, size) {
    const n = size ?? r.int(1, 8), top = size === undefined ? r.pick([2, 4, 9]) : Math.min(100000, Math.max(3, Math.round(size / r.pick([1, 50]))))
    return { birds: r.ints(n, 1, top), ranges: r.list(size ?? r.int(1, 4), () => { const first = r.int(0, n - 1); return [first, r.int(first, n - 1)] }) }
  },
  worst(n) {
    let seed = 4711
    const minute = () => (seed = (seed * 48271) % 2147483647) % n
    return { birds: range(0, n).map((i) => 1 + ((i * 7919) % n)), ranges: range(0, n).map(() => { const a = minute(), b = minute(); return [Math.min(a, b), Math.max(a, b)] }) }
  },
  approaches: [{ code: { js: `
function speciesInRanges(birds, ranges) {
  const n = birds.length, ending = birds.map(() => []);
  ranges.forEach(([, last], q) => ending[last].push(q));   //@ group
  const tree = Array(n + 1).fill(0), latest = new Map();
  const answer = Array(ranges.length).fill(0);

  function put(i, by) {
    for (let p = i + 1; p <= n; p += p & -p) tree[p] += by;
  }

  for (let i = 0; i < n; i++) {
    if (latest.has(birds[i])) put(latest.get(birds[i]), -1);   //@ move
    put(i, 1);                                   //@ mark
    latest.set(birds[i], i);                     //@ mark
    for (const q of ending[i]) {
      let before = 0;
      for (let p = ranges[q][0]; p > 0; p -= p & -p) before += tree[p];   //@ answer
      answer[q] = latest.size - before;          //@ answer
    }
  }
  return answer;                                 //@ end
}
` } }],
}
