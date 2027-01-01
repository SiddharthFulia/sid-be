// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const inflows = (r, n, on, most, changes, where = () => r.int(0, n - 1)) => ({
  below: range(0, n).map((i) => (i ? on(i) : -1)), fish: range(0, n).map(() => r.int(0, most)), changes: range(0, changes).map(() => [where(), r.int(0, most)]),
})
export default {
  level: 'very hard',
  sections: ['range-queries', 'dp-advanced'],
  call: {
    name: 'bestCatches',
    takes: {
      below: { type: 'int[]', label: 'Water flows on to spot', min: -1, max: 49999, least: 1, upTo: 50000, most: 8 },
      fish: { type: 'int[]', label: 'Fish at the spot', min: 0, max: 10000, least: 1, upTo: 50000, most: 8 },
      changes: { type: 'int[][]', label: 'Changes: spot, fish now', min: 0, max: 49999, least: 1, upTo: 50000, most: 4 },
    },
    gives: 'int[]',
    valid({ below, fish, changes }) {
      const n = below.length
      if (below[0] !== -1) return 'Spot 0 lies at the mouth, so its entry is -1.'
      const odd = below.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `From spot ${odd} the water has to flow to a spot with a smaller number, 0 to ${odd - 1}.`
      if (fish.length !== n) return `There are ${n} spots, so ${n} numbers of fish are needed.`
      if (changes.some((c) => c.length !== 2)) return 'Each change needs two numbers: the spot and the fish there now.'
      if (changes.some(([v]) => v >= n)) return `Changes: the last spot is number ${n - 1}.`
      return changes.some(([, x]) => x > 10000) ? 'Changes: at most 10,000 fish are caught at one spot.' : undefined
    },
  },
  examples: [
    { in: { below: [-1, 0, 0, 1, 1, 3, 2, 2], fish: [2, 8, 9, 1, 9, 5, 4, 8], changes: [[4, 4], [7, 0], [5, 3]] }, out: [25, 22, 20], why: 'After the first change the spots 1, 5, 6 and 7 are best, with 8 + 5 + 4 + 8 = 25. When spot 7 has no fish left, spot 2 is better than 6 and 7: 8 + 5 + 9 = 22. At last spot 5 loses two fish.' },
    { in: { below: [-1, 0, 1, 2, 3], fish: [4, 6, 3, 5, 2], changes: [[4, 9], [2, 0]] }, out: [16, 15], why: 'One long river. With 9 fish at its upper end the spots 0, 2 and 4 are best, 4 + 3 + 9. When spot 2 is empty, 1 and 4 are better, 6 + 9. So it need not be every second spot.' },
    { in: { below: [-1, 0, 0, 0], fish: [8, 2, 3, 1], changes: [[3, 5], [0, 11]] }, out: [10, 11], why: 'Either the mouth alone or the three spots above it. First they win with 2 + 3 + 5, then the mouth with 11.' },
  ],
  hidden: [
    { name: 'A single spot', in: { below: [-1], fish: [7], changes: [[0, 0], [0, 12]] }, breaks: 'Code that expects at least one spot upstream, or one that always finds something to catch.' },
    { name: 'One spot, three changes', in: { below: [-1, 0, 1], fish: [5, 3, 4], changes: [[1, 20], [1, 0], [1, 10]] }, breaks: 'Adding the new number on top of the old one.', catches: ['Adds the new number without taking out the old one'] },
    { name: 'Changes that stay', in: { below: [-1, 0, 0, 2, 2], fish: [1, 6, 2, 7, 3], changes: [[3, 1], [1, 2], [4, 9]] }, breaks: 'Starting from the first numbers again for each change.', catches: ['Forgets the earlier changes'] },
    { name: 'The larger number stays', in: { below: [-1, 0, 1], fish: [6, 5, 0], changes: [[2, 3]] }, breaks: 'Stopping early. At spot 1 the best catch stays 5, but without spot 1 it is 3 more, and that counts at the mouth.', catches: ['Stops as soon as the larger number stays the same'] },
    { name: 'From the spring to the mouth', in: { below: [-1, 0, 1, 2, 2, 4, 5], fish: [3, 2, 4, 1, 2, 3, 1], changes: [[6, 8], [5, 10]] }, breaks: 'Renewing only the neighbours of the spot.', catches: ['Stops at the next spot further down'] },
    { name: 'The mouth has the most', in: { below: [-1, 0, 0], fish: [7, 5, 6], changes: [[1, 6], [0, 9]] }, breaks: 'Taking the spot with the most fish first. The two beside it have more together.', catches: ['Takes the richest spot first'] },
    { name: 'Rich at both ends', in: { below: [-1, 0, 1, 2], fish: [9, 1, 1, 8], changes: [[1, 2]] }, breaks: 'Using every second spot. Here two spots in a row stay free.', catches: ['Uses every second spot'] },
    { name: 'Three hundred by chance', size: 300, make: (r, n) => inflows(r, n, (i) => r.int(Math.max(0, i - 3), i - 1), 10000, n), breaks: 'Joining the stretches of a string in the wrong order, or filling up a string with something else than empty spots.' },
    { name: 'Largest size, one long river', size: 50000, make: (r, n) => inflows(r, n, (i) => i - 1, 10000, n, () => r.int(Math.floor(n * 0.9), n - 1)), breaks: 'Walking down spot by spot. All changes lie near the spring, so each walk has at least 45,000 steps.', catches: ['walk-down-to-the-mouth'] },
    { name: 'Largest size, two inflows everywhere', size: 50000, make: (r, n) => inflows(r, n, (i) => (i - 1) >> 1, 10000, n), breaks: 'Too much work for each string. Here a change passes through eight of them on average.' },
    { name: 'Largest size, by chance', size: 50000, make: (r, n) => inflows(r, n, (i) => r.int(Math.max(0, i - 2000), i - 1), 10000, n), breaks: 'Calculating everything anew after each change.' },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5)
    return inflows(r, n, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1), r.pick([6, 20, 99]), r.int(1, 4))
  },
  worst: (n) => ({ below: range(0, n).map((i) => i - 1), fish: range(0, n).map((i) => (i * 37) % 101), changes: range(0, n).map((i) => [n - 1 - (i % 2), 100 + (i % 7)]) }),
  approaches: [{ code: { js: `
function bestCatches(below, fish, changes) {
  const n = below.length, size = Array(n).fill(1), heavy = Array(n).fill(-1);
  for (let i = n - 1; i > 0; i--) {
    const p = below[i];
    size[p] += size[i];
    if (heavy[p] < 0 || size[i] > size[heavy[p]]) heavy[p] = i;
  }
  const leave = Array(n).fill(0), take = [...fish], count = [...fish];
  const head = Array(n), leaf = Array(n), start = Array(n);
  const none = [], low = [], up = [], both = [];
  const join = (base, x) => {
    const a = base + 2 * x, b = a + 1, to = base + x;
    none[to] = Math.max(up[a] + none[b], none[a] + low[b]);
    low[to] = Math.max(both[a] + none[b], low[a] + low[b]);
    up[to] = Math.max(up[a] + up[b], none[a] + both[b]);
    both[to] = Math.max(both[a] + up[b], low[a] + both[b]);    //@ join
  };
  const set = (at, s) => {
    none[at] = low[at] = up[at] = leave[s];
    both[at] = Math.max(leave[s], take[s]);
  };
  for (let v = n - 1; v >= 0; v--) {
    if (v > 0 && heavy[below[v]] === v) continue;
    const row = [];
    for (let w = v; w >= 0; w = heavy[w]) row.push(w);
    let width = 1;
    while (width < row.length) width *= 2;
    const base = start[v] = none.length;
    for (const list of [none, low, up, both]) {
      for (let j = 0; j < 2 * width; j++) list.push(0);
    }
    row.forEach((w, j) => {
      head[w] = v;
      leaf[w] = width + j;
      set(base + width + j, w);                                //@ build
    });
    for (let x = width - 1; x > 0; x--) join(base, x);
    if (v > 0) {
      leave[below[v]] += both[base + 1];
      take[below[v]] += up[base + 1];
    }
  }
  const answers = [];
  for (let [spot, now] of changes) {
    take[spot] += now - count[spot];                           //@ change
    count[spot] = now;
    while (true) {
      const v = head[spot], root = start[v] + 1, oldUp = up[root], oldBoth = both[root];
      set(start[v] + leaf[spot], spot);                        //@ leaf
      for (let x = leaf[spot] >> 1; x > 0; x >>= 1) join(start[v], x);
      if (v === 0 || (both[root] === oldBoth && up[root] === oldUp)) break;
      spot = below[v];
      leave[spot] += both[root] - oldBoth;                     //@ hand
      take[spot] += up[root] - oldUp;
    }
    answers.push(both[start[0] + 1]);                          //@ answer
  }
  return answers;                                              //@ end
}
` } }],
}
