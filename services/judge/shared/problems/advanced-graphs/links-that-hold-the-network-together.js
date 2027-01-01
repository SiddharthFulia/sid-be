// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['tree-techniques', 'graph-search'],
  call: {
    name: 'criticalCables',
    takes: {
      n: { type: 'int', label: 'Villages', min: 1, max: 50000, most: 9 },
      cables: { type: 'int[][]', label: 'Cables (between, and)', min: 0, max: 49999, least: 0, upTo: 100000, most: 12 },
    },
    gives: 'int[][]',
    valid({ n, cables }) {
      if (cables.some((c) => c.length !== 2)) return 'Each cable needs two villages, such as [0, 3].'
      if (cables.some(([a, b]) => a === b)) return 'A cable has to join two different villages.'
      const far = cables.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no village ${far}. With ${n} ${n === 1 ? 'village' : 'villages'} the last one is ${n - 1}.`
      if (new Set(cables.map(([a, b]) => Math.min(a, b) * 65536 + Math.max(a, b))).size < cables.length) return 'Between two villages there may be only one cable.'
    },
  },
  same: 'any order inside too',
  examples: [
    { in: { n: 8, cables: [[0, 2], [4, 1], [2, 4], [1, 5], [7, 6], [3, 2], [5, 6], [0, 4], [7, 1]] }, out: [[4, 1], [3, 2]], why: 'Without 4–1 the left half is cut off from the right one. Without 3–2 village 3 is alone. For all others there is a detour.' },
    { in: { n: 5, cables: [[3, 0], [0, 1], [1, 4], [4, 3], [1, 3]] }, out: [], why: 'Every cable lies on a circle, so none is critical. Village 2 has no cable at all, but nobody is cut off there who was connected before.' },
    { in: { n: 4, cables: [[2, 0], [1, 2], [2, 3]] }, out: [[2, 0], [1, 2], [2, 3]], why: 'There are no circles, so there are no detours either. Every cable is critical.' },
  ],
  hidden: [
    { name: 'One village', in: { n: 1, cables: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'A single cable', in: { n: 2, cables: [[1, 0]] }, breaks: 'Code that counts the cable it came over as a shortcut back.', catches: ['Counts the cable it came over as a shortcut back'] },
    { name: 'One circle through all', in: { n: 6, cables: [[2, 5], [5, 0], [0, 3], [3, 1], [1, 4], [4, 2]] }, breaks: 'Code that takes every cable of the tree.', catches: ['Takes every cable of the tree', 'Calls a cable critical if the way back ends right before it'] },
    { name: 'Two circles that touch in one village', in: { n: 5, cables: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2]] }, breaks: 'Code that calls a cable critical if the way back ends right before it.', catches: ['Takes every cable of the tree', 'Calls a cable critical if the way back ends right before it'] },
    { name: 'A long line between two circles', in: { n: 8, cables: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 5]] }, breaks: 'Code that looks only for villages with a single cable.', catches: ['Looks only for villages with a single cable', 'Takes every cable of the tree', 'Counts the cable it came over as a shortcut back', 'Calls a cable critical if the way back ends right before it'] },
    { name: 'Two networks side by side', in: { n: 7, cables: [[0, 4], [4, 6], [6, 0], [1, 3], [3, 5]] }, breaks: 'Code that counts the cable it came over as a shortcut back, or that takes every cable of the tree.', catches: ['Takes every cable of the tree', 'Counts the cable it came over as a shortcut back', 'Calls a cable critical if the way back ends right before it'] },
    { name: 'A circle inside a larger circle', in: { n: 6, cables: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [1, 3], [5, 2]] }, breaks: 'Code that calls a cable critical if the way back ends right before it, or that counts the cable it came over as a shortcut back.', catches: ['Takes every cable of the tree', 'Counts the cable it came over as a shortcut back', 'Calls a cable critical if the way back ends right before it'] },
    { name: 'The circle begins behind a line', in: { n: 6, cables: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 2]] }, breaks: 'Code that looks only for villages with a single cable, or that takes every cable of the tree.', catches: ['Looks only for villages with a single cable', 'Takes every cable of the tree', 'Counts the cable it came over as a shortcut back', 'Calls a cable critical if the way back ends right before it'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Ways that are right but too slow. “Take out each cable and look for a detour” runs out of time here.', catches: ['take-out-each-cable', 'Looks only for villages with a single cable', 'Takes every cable of the tree', 'Counts the cable it came over as a shortcut back', 'Calls a cable critical if the way back ends right before it'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Take out each cable and look for a detour” runs out of time here.', catches: ['take-out-each-cable', 'Looks only for villages with a single cable', 'Takes every cable of the tree', 'Counts the cable it came over as a shortcut back', 'Calls a cable critical if the way back ends right before it'] },
  ],
  random(r, n) {
    if (n) {
      // Circles of all sizes in a row, joined by single cables, and shortcuts inside the circles
      const mix = r.shuffle(upTo(n)), cables = new Map(), add = (i, j) => { if (i !== j) cables.set(Math.min(i, j) * n + Math.max(i, j), [mix[i], mix[j]]) }
      const parts = []
      for (let i = 0; i < n;) { const k = Math.min(n - i, r.int(1, 60)); for (let j = 0; k > 2 && j < k; j++) add(i + j, i + ((j + 1) % k)); if (k === 2) add(i, i + 1); parts.push([i, k]); if (i && r.chance(0.9)) { const [f, w] = r.pick(parts.slice(0, -1)); add(i + r.int(0, k - 1), f + r.int(0, w - 1)) } i += k }
      while (cables.size < 2 * n) { const [i, k] = r.pick(parts); if (k > 9) add(i + r.int(0, k - 1), i + r.int(0, k - 1)); else { const p = r.int(0, n - 1); add(p, Math.min(n - 1, p + r.int(1, 3))) } }
      return { n, cables: r.shuffle([...cables.values()]) }
    }
    const size = r.int(2, 9), pairs = []
    for (let a = 0; a < size; a++) for (let b = a + 1; b < size; b++) pairs.push(r.chance(0.5) ? [a, b] : [b, a])
    return { n: size, cables: r.shuffle(pairs).slice(0, r.int(1, Math.min(12, size + 2))) }
  },
  worst(n) {
    const cables = upTo(n - 1).map((i) => [i, i + 1]), from = n - Math.ceil(n / 4)
    if (n - 1 - from > 1) cables.push([n - 1, from])
    return { n, cables }
  },
  approaches: [{ code: { js: `
function criticalCables(n, cables) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b] of cables) {
    near[a].push(b);
    near[b].push(a);
  }

  const number = Array(n).fill(0), low = Array(n).fill(0);   //@ begin
  const turn = Array(n).fill(0);   // which cable of a village is next
  const critical = [];
  let count = 0;
  for (let start = 0; start < n; start++) {
    const path = number[start] ? [] : [start];
    while (path.length > 0) {
      const at = path.at(-1), before = path.at(-2) ?? -1;
      if (number[at] === 0) number[at] = low[at] = ++count;   //@ enter
      if (turn[at] < near[at].length) {
        const other = near[at][turn[at]++];
        if (number[other] === 0) {
          path.push(other);
        } else if (other !== before) {         //@ back
          low[at] = Math.min(low[at], number[other]);   //@ back
        }
        continue;
      }

      path.pop();
      if (before >= 0) {
        low[before] = Math.min(low[before], low[at]);   //@ hand
        if (low[at] > number[before]) critical.push([before, at]);   //@ found test
      }
    }
  }
  return critical;                             //@ end
}
` } }],
}
