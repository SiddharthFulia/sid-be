// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[0, 1, 4], [3, 2, 2], [0, 2, 5], [1, 3, 2], [3, 4, -2], [2, 1, -3]]
function circles(n, lanes) {
  const high = Array(n).fill(0)
  for (let round = 0; round <= n; round++) { let changed = false; for (const [a, b, use] of lanes) if (high[a] + use < high[b]) { high[b] = high[a] + use; changed = true } if (!changed) return false }
  return true
}
const uses = (r, high, a, b, extra) => Math.max(-10000, Math.min(10000, high[b] - high[a] + r.int(0, extra)))
function valleys(r, n, m, { high, extra, base = [] }) {
  const lanes = base.map(([a, b]) => [a, b, high[b] - high[a]])
  while (lanes.length < m) { const a = r.int(0, n - 1), b = (a + r.int(1, n - 1)) % n; lanes.push([a, b, uses(r, high, a, b, extra)]) }
  return { n, lanes }
}
const changed = ({ rounds = 'n', shift = 'use + high[a] - high[b]', back = 'best[v] - high[start] + high[v]', two = '', arrow = '' }) => `
function sumOfEnergy(n, lanes) {
  const high = Array(n).fill(0);
  for (let round = 0; round < ${rounds}; round++) for (const [a, b, use] of lanes) if (high[a] + use < high[b]) high[b] = high[a] + use;
  const least = Math.min(0, ...lanes.slice(0, 5000).map((x) => x[2])), near = Array.from({ length: n }, () => []);
  for (const [a, b, use] of lanes) { near[a].push([b, ${shift}]); ${two} }
  let total = 0;
  for (let start = 0; start < n; start++) {
    const best = Array(n).fill(Infinity), many = Array(n).fill(0), done = Array(n).fill(false);
    best[start] = 0;
    for (;;) {
      let v = -1;
      for (let w = 0; w < n; w++) if (!done[w] && best[w] < Infinity && (v < 0 || best[w] < best[v])) v = w;
      if (v < 0) break;
      done[v] = true;
      total += ${back};
      for (const [w, x] of near[v]) if (!done[w] && best[v] + x < best[w]) { best[w] = best[v] + x; many[w] = many[v] + 1; }
    }
  }
  return total;
}
`
export default {
  level: 'hard',
  call: {
    name: 'sumOfEnergy',
    takes: {
      n: { type: 'int', label: 'Villages', min: 1, max: 1200, most: 7 },
      lanes: { type: 'int[][]', label: 'Lanes (from, to, energy)', min: -10000, max: 10000, least: 0, upTo: 2500, most: 9 },
    },
    gives: 'long',
    valid({ n, lanes }) {
      for (const lane of lanes) {
        if (lane.length !== 3) return 'Each lane needs two villages and its energy, such as [0, 2, -5].'
        if (lane[0] < 0 || lane[1] < 0) return 'Villages are numbered from 0.'
        if (lane[0] >= n || lane[1] >= n) return `There is no village ${Math.max(lane[0], lane[1])}. With ${n} villages the last one is ${n - 1}.`
        if (lane[0] === lane[1]) return `A lane leads from village ${lane[0]} to itself.`
      }
      if (circles(n, lanes)) return 'One round trip ends with more energy than it began. That is not allowed.'
    },
  },
  examples: [
    { in: { n: 5, lanes: FIRST }, out: 11, why: 'From 0 the trips use 2, 5, 4 and 2, together 13. From 1 it is 4, 2 and 0, from 2 it is −3, −1 and −3, and from 3 it is −1, 2 and −2. From 4 no lane leads away. 13 + 6 − 7 − 1 = 11.' },
    { in: { n: 4, lanes: [[0, 1, -6], [0, 1, -2], [1, 2, 8]] }, out: 4, why: 'From 0 to 1 the better of the two lanes counts, −6. From 1 to 2 it is 8, and from 0 to 2 it is 2. Village 3 has no lane and adds nothing.' },
    { in: { n: 4, lanes: [[0, 1, 3], [1, 2, -8], [2, 3, 3], [0, 3, 1]] }, out: -14, why: 'From 0 to 3 the trip over all villages uses 3 − 8 + 3 = −2, and that is less than the straight lane with 1. The six pairs use 3, −5, −2, −8, −5 and 3.' },
  ],
  hidden: [
    { name: 'One village', in: { n: 1, lanes: [] }, breaks: 'Going wrong without any pair. The sum is 0.' },
    { name: 'A late gain', in: { n: 3, lanes: [[0, 1, 2], [0, 2, 6], [2, 1, -5]] }, breaks: 'Closing village 1 with 2, because it is nearest. The trip over village 2 uses only 1.', catches: ['Searches with a heap as if nothing was negative'] },
    { name: 'Three short or one long', in: { n: 4, lanes: [[0, 1, -3], [1, 2, 1], [2, 3, 1], [0, 3, 1]] }, breaks: 'Adding 3 to every lane. Then the trip with three lanes costs 8 and the straight one 4, but in truth it is −1 against 1.', catches: ['Adds the same number to every lane'] },
    { name: 'Down and up again', in: { n: 3, lanes: [[0, 1, -7], [1, 2, 4]] }, breaks: 'Mixing up what is added and what is taken off. The three trips use −7, −3 and 4, so the sum is −6.', catches: ['Does not take the heights off again', 'Takes the heights off the wrong way round'] },
    { name: 'No way back', in: { n: 3, lanes: [[0, 1, 4], [1, 2, 5]] }, breaks: 'Driving against a one-way lane. Only three of the six pairs have a trip: 4 + 5 + 9.', catches: ['Uses each lane in both directions'] },
    { name: 'The list runs uphill', in: { n: 4, lanes: [[2, 3, -4], [1, 2, -4], [0, 1, 3], [3, 1, 9], [0, 2, -3], [0, 3, -6]] }, breaks: 'Going over the lanes once to find the heights. The lane that lowers village 2 comes after the one that leads on from it.', catches: ['Stops after one round for the heights'] },
    { name: 'Listed from the bottom', in: { n: 4, lanes: [[1, 0, -5], [2, 1, -5], [3, 2, -5], [3, 1, -8], [3, 0, -12]] }, breaks: 'Trusting the heights after a single round. Village 0 is closed with −12 then, but over 2 and 1 the bus gets there with −15.', catches: ['Stops after one round for the heights'] },
    { name: 'Nothing leads on', size: 2500, make: (r, m) => { const n = Math.min(1200, Math.max(3, m >> 1)), half = n >> 1, high = r.list(n, () => r.int(-3000, 3000)); return { n, lanes: range(0, m).map(() => { const a = r.int(0, half - 1), b = r.int(half, n - 1); return [a, b, uses(r, high, a, b, 900)] }) } }, breaks: 'Adding something for pairs without a trip. Every lane ends in a village from which none leads away.' },
    { name: 'Many lanes, few villages', size: 2500, make: (r, m) => { const n = Math.max(3, Math.min(100, m >> 2)), high = r.list(n, () => r.int(-4000, 4000)); return valleys(r, n, m, { high, extra: 1500 }) }, breaks: 'Keeping only one of several lanes, whichever comes last. With 100 villages and 2,500 lanes many of them run side by side.' },
    { name: 'Largest size, by chance', size: 2500, make: 'random', breaks: 'The table of all pairs. It looks at 1,200 stops in between for each of 1.4 million pairs, 1.7 billion times in all.', catches: ['table: python'], near: ['table: js, java, cpp', 'rounds'] },
    { name: 'Largest size, one great circle', size: 2500, make: 'worst', breaks: 'Going over all lanes in rounds from every village. The lanes stand in the list against the direction of travel, so a round gets one village further.', catches: ['rounds: python, cpp', 'table: python'], near: ['rounds: js, java', 'table: js, java, cpp'] },
    { name: 'Largest sum', size: 1200, make: (r, n) => ({ n, lanes: range(1, n).map((v) => [v - 1, v, 10000]) }), want: ({ n }) => (10000 * (n * (n * n - 1))) / 6, breaks: 'Adding up in 32 bits. All lanes lead uphill in one row, and the sum is 2,879,998,000,000.', near: ['table', 'rounds'] },
    { name: 'Smallest sum', size: 1200, make: (r, n) => ({ n, lanes: range(1, n).map((v) => [v - 1, v, -10000]).reverse() }), want: ({ n }) => (-10000 * (n * (n * n - 1))) / 6, breaks: 'Taking too small a number for infinity. One trip alone gains 11,990,000, and all together nearly 2,880 billion.', near: ['table', 'rounds'] },
  ],
  random(r, n) {
    if (n) { const size = Math.min(1200, Math.max(3, n >> 1)), high = r.list(size, () => r.int(-4000, 4000)); return valleys(r, size, n, { high, extra: 2000 }) }
    const size = r.int(2, 5), high = r.list(size, () => r.int(-6, 6)), all = r.shuffle(range(0, size).flatMap((a) => range(0, size).filter((b) => b !== a).map((b) => [a, b])))
    return { n: size, lanes: all.slice(0, r.int(1, 8)).map(([a, b]) => [a, b, uses(r, high, a, b, 5)]) }
  },
  worst(m) {
    const n = Math.min(1200, Math.max(3, m >> 1)), high = range(0, n).map((v) => ((v * 37) % 101) * 50), lanes = range(0, n).map((v) => [n - 1 - v, (n - v) % n, high[(n - v) % n] - high[n - 1 - v] + 1])
    for (let i = 0; lanes.length < m; i++) { const a = (i * 7) % n, b = (a + 2 + (i % Math.max(1, n - 3))) % n; lanes.push([a, b === a ? (a + 1) % n : b, 4000 + high[b === a ? (a + 1) % n : b] - high[a]]) }
    return { n, lanes }
  },
  approaches: [{ code: { js: `
// A small heap of pairs, the least energy on top
function add(heap, item) {
  let i = heap.push(item) - 1;
  for (let up; i > 0 && heap[(up = (i - 1) >> 1)][0] > item[0]; i = up) heap[i] = heap[up];
  heap[i] = item;
}
function takeLeast(heap) {
  const top = heap[0], last = heap.pop(), size = heap.length;
  if (!size) return top;
  let i = 0;
  for (let kid; (kid = 2 * i + 1) < size; i = kid) {
    if (kid + 1 < size && heap[kid + 1][0] < heap[kid][0]) kid++;
    if (heap[kid][0] >= last[0]) break;
    heap[i] = heap[kid];
  }
  heap[i] = last;
  return top;
}

function sumOfEnergy(n, lanes) {
  const high = Array(n).fill(0);                     //@ zero
  let changed = true;
  while (changed) {                                  //@ rounds
    changed = false;
    for (const [a, b, use] of lanes) {               //@ rounds
      if (high[a] + use < high[b]) {                 //@ rounds
        high[b] = high[a] + use;                     //@ lower
        changed = true;                              //@ lower
      }
    }
  }

  const near = Array.from({ length: n }, () => []);
  for (const [a, b, use] of lanes) {
    near[a].push([b, use + high[a] - high[b]]);      //@ shift
  }

  let total = 0;
  for (let start = 0; start < n; start++) {
    const best = Array(n).fill(Infinity), heap = [[0, start]]; //@ start
    best[start] = 0;                                 //@ start
    while (heap.length) {
      const [energy, v] = takeLeast(heap);           //@ take
      if (energy > best[v]) continue;
      total += energy - high[start] + high[v];       //@ back
      for (const [w, more] of near[v]) {
        if (energy + more >= best[w]) continue;
        best[w] = energy + more;
        add(heap, [best[w], w]);
      }
    }
  }
  return total;                                      //@ end
}
` } }],
}
