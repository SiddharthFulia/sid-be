// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const nearby = (n, close) => { const near = upTo(n).map(() => []); for (const [a, b] of close) { near[a].push(b); near[b].push(a) } return near }
const potsFor = (n, close) => Math.max(...nearby(n, close).map((x) => x.length)) + 1
export default {
  level: 'medium',
  call: {
    name: 'paintHives',
    takes: {
      n: { type: 'int', label: 'Hives', min: 1, max: 50000, most: 7 },
      close: { type: 'int[][]', label: 'Pairs that stand close', min: 0, max: 49999, least: 0, upTo: 100000, most: 12 },
    },
    gives: 'int[]',
    valid({ n, close }) {
      if (close.some((pair) => pair.length !== 2)) return 'Each entry needs two hives, such as [0, 3].'
      const far = close.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no hive ${far}. With ${n} ${n === 1 ? 'hive' : 'hives'} the last one is ${n - 1}.`
      if (close.some(([a, b]) => a === b)) return 'A pair needs two different hives.'
      if (new Set(close.map(([a, b]) => Math.min(a, b) * n + Math.max(a, b))).size < close.length) return 'Name each pair only once.'
    },
  },
  same: (got, want, { n, close }) => {
    if (!Array.isArray(got) || got.length !== n) return false
    const pots = potsFor(n, close)
    return got.every((p) => Number.isInteger(p) && p >= 0 && p < pots) && close.every(([a, b]) => got[a] !== got[b])
  },
  examples: [
    { in: { n: 6, close: [[0, 1], [0, 3], [0, 4], [1, 2], [1, 4], [2, 5], [3, 5], [4, 5]] }, out: [0, 1, 0, 1, 2, 3], why: 'Hives 0, 1, 4 and 5 have three neighbours each, so there are four pots. No line has the same pot at both ends.' },
    { in: { n: 3, close: [[2, 0], [1, 2], [0, 1]] }, out: [0, 1, 2], why: 'Each hive stands close to both others. So all three pots are needed.' },
    { in: { n: 5, close: [[0, 3], [3, 1], [1, 4], [4, 2]] }, out: [0, 0, 0, 1, 1], why: 'The hives form the row 0, 3, 1, 4, 2. There would be three pots, but two are enough.' },
  ],
  hidden: [
    { name: 'One hive', in: { n: 1, close: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'No hive stands close to another', in: { n: 4, close: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One hive in the middle of the others', in: { n: 6, close: [[5, 0], [1, 5], [5, 2], [3, 5], [5, 4]] }, breaks: 'Code that repaints with the next pot without looking at the other neighbours.', catches: ['Repaints with the next pot without looking at the other neighbours'] },
    { name: 'Everyone close to everyone', in: { n: 4, close: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] }, breaks: 'Code that uses only as many pots as there are neighbours.', catches: ['Uses only as many pots as there are neighbours'] },
    { name: 'A ring of five', in: { n: 5, close: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] }, breaks: 'Code that always takes a pot above those of the neighbours.', catches: ['Always takes a pot above those of the neighbours', 'Repaints with the next pot without looking at the other neighbours', 'Uses only as many pots as there are neighbours'] },
    { name: 'A long row', in: { n: 7, close: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]] }, breaks: 'Code that always takes a pot above those of the neighbours.', catches: ['Always takes a pot above those of the neighbours'] },
    { name: 'Two groups and one hive alone', in: { n: 6, close: [[0, 2], [2, 5], [5, 0], [1, 4]] }, breaks: 'Code that deals out the pots in turn.', catches: ['Deals out the pots in turn', 'Repaints with the next pot without looking at the other neighbours', 'Uses only as many pots as there are neighbours'] },
    { name: 'Two hives in the middle of four', in: { n: 6, close: [[4, 0], [4, 1], [4, 2], [4, 3], [5, 0], [5, 1], [5, 2], [5, 3], [4, 5]] }, breaks: 'Code that repaints with the next pot without looking at the other neighbours.', catches: ['Repaints with the next pot without looking at the other neighbours'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Ways that are right but too slow. “Go through all ways to paint” runs out of time here.', catches: ['count-through-all-paintings', 'Deals out the pots in turn', 'Always takes a pot above those of the neighbours', 'Repaints with the next pot without looking at the other neighbours'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Go through all ways to paint” runs out of time here.', catches: ['count-through-all-paintings', 'Always takes a pot above those of the neighbours', 'Repaints with the next pot without looking at the other neighbours', 'Uses only as many pots as there are neighbours'] },
  ],
  random(r, n) {
    const size = n || r.int(2, 6), close = []
    if (!n) {
      const chance = r.pick([0.3, 0.6, 0.8])
      for (let a = 0; a < size; a++) for (let b = a + 1; b < size; b++) if (r.chance(chance)) close.push(r.chance(0.5) ? [a, b] : [b, a])
      return { n: size, close: r.shuffle(close).slice(0, 12) }
    }
    const seen = new Set()
    for (let k = 0; k < 2 * n; k++) {
      const a = r.int(0, n - 1), b = r.int(0, n - 1), key = Math.min(a, b) * n + Math.max(a, b)
      if (a !== b && !seen.has(key)) { seen.add(key); close.push([a, b]) }
    }
    return { n, close }
  },
  worst: (n) => ({ n, close: n < 5 ? [] : upTo(n).flatMap((i) => [[i, (i + 1) % n], [i, (i + 2) % n]]) }),
  approaches: [{ code: { js: `
function paintHives(n, close) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b] of close) {
    near[a].push(b);
    near[b].push(a);
  }
  const paint = Array(n).fill(-1);             //@ begin
  for (let hive = 0; hive < n; hive++) {
    const taken = new Set(near[hive].map((x) => paint[x]));   //@ cross
    let pot = 0;
    while (taken.has(pot)) pot++;              //@ take
    paint[hive] = pot;                         //@ take
  }
  return paint;                                //@ end
}
` } }],
}
