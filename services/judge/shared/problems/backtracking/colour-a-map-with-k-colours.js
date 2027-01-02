// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const everyPair = (from, to) => { const out = []; for (let a = from; a < to; a++) for (let b = a + 1; b < to; b++) out.push([a, b]); return out }
export default {
  level: 'medium',
  sections: ['advanced-graphs'],
  call: {
    name: 'canBePrinted',
    takes: {
      n: { type: 'int', label: 'Routes', min: 1, max: 12, most: 6 },
      shared: { type: 'int[][]', label: 'Pairs that share a stop', min: 0, max: 11, least: 0, upTo: 66, most: 9 },
      k: { type: 'int', label: 'Inks', min: 1, max: 4 },
    },
    gives: 'bool',
    valid({ n, shared }) {
      if (shared.some((pair) => pair.length !== 2)) return 'Each entry needs two routes, such as [0, 3].'
      const far = shared.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no route ${far}. With ${n} routes the last one is ${n - 1}.`
      if (shared.some(([a, b]) => a === b)) return 'A pair needs two different routes.'
    },
  },
  examples: [
    { in: { n: 5, shared: [[0, 1], [0, 3], [1, 3], [1, 4], [2, 4], [3, 4]], k: 3 }, out: true, why: 'For example 0 and 4 red, 1 and 2 blue, 3 green. If route 2 is made red, nothing is left for 4.' },
    { in: { n: 4, shared: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]], k: 3 }, out: false, why: 'Each of the four routes shares a stop with each other, so all four need their own ink.' },
    { in: { n: 3, shared: [], k: 1 }, out: true, why: 'No stop is shared, so all may have the same colour.' },
  ],
  hidden: [
    { name: 'One route, one ink', in: { n: 1, shared: [], k: 1 }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'Two routes, one ink', in: { n: 2, shared: [[1, 0]], k: 1 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'One route meets all others, two inks', in: { n: 6, shared: [[0, 1], [2, 0], [0, 3], [4, 0], [0, 5]], k: 2 }, breaks: 'Code that asks for more inks than the busiest route has neighbours.', catches: ['Asks for more inks than the busiest route has neighbours'] },
    { name: 'A ring of five, two inks', in: { n: 5, shared: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]], k: 2 }, breaks: 'Code that compares a route only with the one before it.', catches: ['Compares a route only with the one before it'] },
    { name: 'A ring of five, three inks', in: { n: 5, shared: [[0, 2], [2, 4], [4, 1], [1, 3], [3, 0]], k: 3 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A chain in a mixed order, two inks', in: { n: 6, shared: [[0, 3], [3, 4], [4, 1], [1, 5], [5, 2]], k: 2 }, breaks: 'Code that takes the first ink that fits and never goes back.', catches: ['Takes the first ink that fits and never goes back', 'Asks for more inks than the busiest route has neighbours'] },
    { name: 'A step back over four routes', in: { n: 6, shared: [[2, 0], [1, 3], [4, 1], [1, 5], [2, 3], [4, 2], [2, 5], [5, 3]], k: 3 }, breaks: 'Code that takes the first ink that fits and never goes back, or that asks for more inks than the busiest route has neighbours.', catches: ['Takes the first ink that fits and never goes back', 'Asks for more inks than the busiest route has neighbours'] },
    { name: 'All five share stops, four inks', in: { n: 5, shared: everyPair(0, 5), k: 4 }, breaks: 'Code that compares a route only with the one before it.', catches: ['Compares a route only with the one before it'] },
    { name: 'A ring around one route', in: { n: 6, shared: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [5, 0], [5, 1], [5, 2], [5, 3], [5, 4]], k: 3 }, breaks: 'Code that compares a route only with the one before it.', catches: ['Compares a route only with the one before it'] },
    { name: '12 routes, every pair shares a stop', in: { n: 12, shared: everyPair(0, 12), k: 2 }, breaks: 'Code that compares a route only with the one before it.', catches: ['Compares a route only with the one before it'] },
    { name: 'Random, size 12', size: 12, make: 'random', breaks: 'Ways that are right but too slow. “Paint the whole plan, then check it” runs out of time here in Python.', catches: ['paint-all-then-check: python', 'Compares a route only with the one before it'], near: ['paint-all-then-check: js, java, cpp'] },
    { name: 'Hardest, size 12', size: 12, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Paint the whole plan, then check it” runs out of time here in Python.', catches: ['paint-all-then-check: python', 'Compares a route only with the one before it'], near: ['paint-all-then-check: js, cpp'] },
  ],
  random(r, size) {
    const n = size ?? r.int(2, 6), k = size ? 4 : r.int(2, 3), pairs = r.shuffle(everyPair(0, n))
    const shared = pairs.slice(0, size ? 40 : r.int(Math.min(k, pairs.length), Math.min(9, pairs.length))).map(([a, b]) => (r.chance(0.5) ? [a, b] : [b, a]))
    return { n, shared, k }
  },
  worst: (n) => ({ n, shared: everyPair(Math.max(0, n - 5), n), k: 4 }),
  approaches: [{ code: { js: `
function canBePrinted(n, shared, k) {
  const beside = Array(n).fill(0);
  for (const [a, b] of shared) {
    beside[a] |= 1 << b;
    beside[b] |= 1 << a;
  }
  const size = 1 << n, free = Array(size).fill(true);
  const need = Array(size).fill(0);                    //@ begin
  for (let set = 1; set < size; set++) {
    const low = set & -set, rest = set ^ low;
    free[set] = free[rest] && !(beside[31 - Math.clz32(low)] & rest);
    let best = n, others = rest;
    while (true) {
      if (free[others | low]) {                        //@ group
        best = Math.min(best, need[rest ^ others] + 1);
      }
      if (others === 0) break;
      others = (others - 1) & rest;
    }
    need[set] = best;                                  //@ need
  }
  return need[size - 1] <= k;                          //@ end
}
` } }],
}
