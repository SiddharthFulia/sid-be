// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ends = ([a, b]) => [a, b]
export default {
  level: 'medium',
  call: {
    name: 'leastEnergy',
    takes: {
      n: { type: 'int', label: 'Places', min: 1, max: 500, most: 7 },
      roads: { type: 'int[][]', label: 'Roads (from, to, energy)', min: -1000, max: 1000, least: 0, upTo: 2500, most: 10 },
      start: { type: 'int', label: 'Start', min: 0, max: 499 },
    },
    gives: 'int[]',
    valid({ n, roads, start }) {
      if (roads.some((r) => r.length !== 3)) return 'Each road needs two places and its energy, such as [0, 3, -5].'
      const far = [start, ...roads.flatMap(ends)].find((x) => x < 0 || x >= n)
      if (far !== undefined) return `There is no place ${far}. With ${n} places the last one is ${n - 1}.`
      if (roads.some(([a, b]) => a === b)) return 'A road leads from one place to another one.'
      const need = Array(n).fill(0)
      for (let round = 0, changed = true; changed; round++) {
        if (round > n) return 'These roads hold a round trip that adds up to less than 0. No car can do that.'
        changed = false
        for (const [a, b, energy] of roads) if (need[a] + energy < need[b]) { need[b] = need[a] + energy; changed = true }
      }
    },
  },
  examples: [
    { in: { n: 6, roads: [[3, 4, -1], [2, 3, 2], [1, 4, 6], [1, 2, -4], [0, 1, 5], [0, 2, 3], [5, 3, -2]], start: 0 }, out: [0, 5, 1, 3, 2, 1000000], why: 'Straight to 2 the car needs 3. Over the pass at 1 it needs 5 first and gets 4 back, so only 1. From there 3 and 4 are cheaper too. No road leads to 5.' },
    { in: { n: 4, roads: [[0, 1, 4], [2, 3, -7]], start: 0 }, out: [0, 4, 1000000, 1000000], why: 'The road downhill from 2 to 3 is of no use, because the car never gets to 2.' },
    { in: { n: 3, roads: [[0, 1, 8], [1, 2, -8], [2, 0, 0]], start: 1 }, out: [-8, 0, -8], why: 'Down to 2 the battery gains 8, and it stays like that on the flat road to 0. The whole circle adds up to 0, which is allowed.' },
  ],
  cases: [
    { name: 'One place', in: { n: 1, roads: [], start: 0 } },
    { name: 'No road leaves the start', in: { n: 3, roads: [[1, 2, -3], [2, 0, -1]], start: 0 } },
    { name: 'Dear at first, cheap in the end', in: { n: 5, roads: [[0, 1, 1], [0, 2, 9], [2, 1, -9], [1, 3, 1], [3, 4, 1]], start: 0 } },
    { name: 'The roads in the worst order', in: { n: 6, roads: [[4, 5, 1], [3, 4, -2], [2, 3, 1], [1, 2, -2], [0, 1, 1]], start: 0 } },
    { name: 'Downhill behind a place out of reach', in: { n: 5, roads: [[0, 1, 1], [2, 3, -5], [3, 4, -5]], start: 0 } },
    { name: 'A circle that adds up to 0', in: { n: 4, roads: [[0, 1, 2], [1, 2, -3], [2, 0, 1], [2, 3, -1]], start: 0 } },
    { name: 'Only downhill', in: { n: 4, roads: [[3, 2, -1000], [2, 1, -1000], [1, 0, -1000]], start: 3 } },
    { name: 'As far up and down as possible', in: { n: 4, roads: [[2, 3, -1000], [1, 2, 1000], [0, 1, 1000], [0, 3, 1000]], start: 0 } },
    { name: 'Two roads side by side', in: { n: 3, roads: [[0, 1, 3], [0, 1, -2], [1, 2, 2], [1, 2, 6]], start: 0 } },
  ],
  large: [500],
  random(r, n = r.int(2, 6)) {
    // Heights: energy = friction + difference in height, so no circle can be below 0.
    const big = n > 7, height = r.ints(n, 0, big ? 300 : 7), roads = []
    const add = (a, b) => roads.push([a, b, r.int(0, big ? 700 : 4) + height[b] - height[a]])
    if (big) for (let i = 0; i < 5 * n; i++) { const a = r.int(0, n - 1); add(a, (a + r.int(1, n - 1)) % n) }
    else for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b && roads.length < 9 && r.chance(0.42)) add(a, b)
    return { n, roads: r.shuffle(roads), start: r.int(0, n - 1) }
  },
  worst(n) {
    const roads = []
    for (let i = n - 1; i > 0; i--) roads.push([0, i, 0])
    for (let i = n - 2; i > 0; i--) roads.push([i, i + 1, -1])
    for (let i = 0; roads.length < 5 * n; i++) { const a = 1 + (i % (n - 1)); roads.push([a, (a * 7 + i) % a, 1000]) }
    return { n, roads, start: 0 }
  },
  approaches: [{ code: { js: `
function leastEnergy(n, roads, start) {
  const out = Array.from({ length: n }, () => []);
  for (const [a, b, energy] of roads) out[a].push([b, energy]);

  const need = Array(n).fill(1000000);
  need[start] = 0;                               //@ begin
  const queue = [start];                         //@ begin
  const waits = Array(n).fill(false);
  for (const place of queue) {                   //@ take
    waits[place] = false;                        //@ take
    for (const [other, energy] of out[place]) {  //@ take
      if (need[place] + energy < need[other]) {  //@ better
        need[other] = need[place] + energy;      //@ better
        if (!waits[other]) {                     //@ better
          waits[other] = true;                   //@ better
          queue.push(other);                     //@ better
        }
      }
    }
  }
  return need;                                   //@ end
}
` } }],
}
