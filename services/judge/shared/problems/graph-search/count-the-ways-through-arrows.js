// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const outOf = (n, tubes) => { const out = Array.from({ length: n }, () => []); for (const [a, b] of tubes) out[a].push(b); return out }
function inOrder(n, tubes) {
  const out = outOf(n, tubes), waits = Array(n).fill(0)
  for (const [, b] of tubes) waits[b]++
  const line = waits.flatMap((w, i) => (w ? [] : [i]))
  for (const x of line) for (const y of out[x]) if (--waits[y] === 0) line.push(y)
  return line
}
export default {
  level: 'medium',
  sections: ['dp-advanced'],
  call: {
    name: 'countWays',
    takes: {
      n: { type: 'int', label: 'Bowls', min: 1, max: 50000, most: 8 },
      tubes: { type: 'int[][]', label: 'Tubes (from, to)', min: 0, max: 49999, least: 0, upTo: 100000, most: 12 },
      start: { type: 'int', label: 'Start', min: 0, max: 49999, most: 7 },
      goal: { type: 'int', label: 'Goal', min: 0, max: 49999, most: 7 },
    },
    gives: 'int',
    valid({ n, tubes, start, goal }) {
      if (tubes.some((t) => t.length !== 2)) return 'Each tube needs two bowls, such as [0, 3].'
      const far = [...tubes.flat(), start, goal].find((x) => x >= n)
      if (far !== undefined) return `There is no bowl ${far}. With ${n} ${n === 1 ? 'bowl' : 'bowls'} the last one is ${n - 1}.`
      if (inOrder(n, tubes).length < n) return 'The tubes lead round in a circle. Every tube has to lead down.'
    },
  },
  examples: [
    { in: { n: 8, tubes: [[0, 6], [2, 0], [3, 1], [2, 4], [0, 3], [6, 5], [4, 3], [7, 4], [3, 6], [1, 5]], start: 2, goal: 5 }, out: 5, why: 'Over 0 there are three ways: straight to 6, or over 3 to 6 or to 1. Over 4 there are two: over 3 to 6 or to 1.' },
    { in: { n: 4, tubes: [[1, 0], [1, 0], [0, 3], [1, 3], [0, 2]], start: 1, goal: 3 }, out: 3, why: 'Two tubes lead from 1 to 0, so there are two ways over 0. The third way is the direct tube. Bowl 2 is a dead end.' },
    { in: { n: 5, tubes: [[4, 2], [2, 3], [0, 3], [0, 1]], start: 4, goal: 1 }, out: 0, why: 'From 4 a marble comes to 2 and 3 only. No tube leads on from there to 1.' },
  ],
  cases: [
    { name: 'Already at the goal', in: { n: 3, tubes: [[0, 1], [1, 2]], start: 1, goal: 1 } },
    { name: 'The goal lies above the start', in: { n: 3, tubes: [[2, 1], [1, 0]], start: 0, goal: 2 } },
    { name: 'One bowl', in: { n: 1, tubes: [], start: 0, goal: 0 } },
    { name: 'More than four digits', in: { n: 15, tubes: Array.from({ length: 28 }, (_, i) => [i >> 1, (i >> 1) + 1]), start: 0, goal: 14 } },
    { name: 'Exactly 10,000 ways', in: { n: 9, tubes: [5, 5, 5, 5, 2, 2, 2, 2].flatMap((k, i) => Array(k).fill([i, i + 1])), start: 0, goal: 8 } },
    { name: 'A shortcut into a long chain', in: { n: 6, tubes: [[0, 4], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5]], start: 0, goal: 5 } },
    { name: 'A second run flows in', in: { n: 6, tubes: [[1, 2], [0, 2], [3, 2], [2, 4], [2, 5], [5, 4]], start: 0, goal: 4 } },
    { name: 'The way goes on behind the goal', in: { n: 5, tubes: [[3, 1], [3, 0], [0, 1], [1, 4], [1, 2], [2, 4]], start: 3, goal: 1 } },
  ],
  large: [500, 50000],
  random(r, n) {
    if (n) {
      const mix = r.shuffle(r.list(n, (i) => i)), reach = Math.ceil(n / 10)
      return { n, tubes: r.list(2 * n, () => { const a = r.int(0, n - 2); return [mix[a], mix[r.int(a + 1, Math.min(n - 1, a + reach))]] }), start: mix[0], goal: mix[n - 1] }
    }
    n = r.int(2, 8)
    const mix = r.shuffle(r.list(n, (i) => i)), tubes = []
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (tubes.length < 12 && r.chance(n < 5 ? 0.7 : 0.45)) tubes.push([mix[a], mix[b]])
    if (tubes.length && tubes.length < 12 && r.chance(0.2)) tubes.push(r.pick(tubes))
    const a = r.int(0, n >> 1)
    return { n, tubes: r.shuffle(tubes), start: mix[a], goal: mix[r.chance(0.7) ? n - 1 : r.int(a, n - 1)] }
  },
  worst(n) {
    const wide = Math.max(2, Math.floor(Math.sqrt(n))), tubes = []
    for (let i = 0; i < n; i++) for (const step of [0, 1]) {
      const next = (Math.floor(i / wide) + 1) * wide + ((i + step) % wide)
      if (next < n) tubes.push([n - 1 - i, n - 1 - next])
    }
    return { n, tubes, start: n - 1, goal: n - 1 - (Math.floor(n / wide) - 1) * wide }
  },
  approaches: [{ code: { js: `
function countWays(n, tubes, start, goal) {
  const out = Array.from({ length: n }, () => []);
  const waits = Array(n).fill(0);
  for (const [a, b] of tubes) {
    out[a].push(b);
    waits[b]++;
  }

  const ways = Array(n).fill(0);               //@ begin
  ways[start] = 1;                             //@ begin
  const line = [];
  for (let bowl = 0; bowl < n; bowl++) if (waits[bowl] === 0) line.push(bowl);   //@ free
  for (const bowl of line) {
    for (const to of out[bowl]) {              //@ pass
      ways[to] = (ways[to] + ways[bowl]) % 10000;   //@ add
      waits[to]--;
      if (waits[to] === 0) line.push(to);      //@ next
    }
  }
  return ways[goal];                           //@ end
}
` } }],
}
