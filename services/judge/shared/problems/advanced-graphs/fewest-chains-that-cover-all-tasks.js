// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const afterOf = (n, follows) => { const after = upTo(n).map(() => []); for (const [a, b] of follows) after[a].push(b); return after }
const reachOf = (n, follows) => { const next = afterOf(n, follows); return upTo(n).map((a) => { const seen = new Set(next[a]); for (const x of seen) for (const y of next[x]) seen.add(y); return seen }) }
export default {
  level: 'very hard',
  call: {
    name: 'fewestHeatings',
    takes: {
      n: { type: 'int', label: 'Firings', min: 1, max: 800, most: 8 },
      follows: { type: 'int[][]', label: 'Pairs (first, straight after)', min: 0, max: 799, least: 0, upTo: 2400, most: 10 },
    },
    gives: 'int',
    valid({ n, follows }) {
      if (follows.some((f) => f.length !== 2)) return 'Each entry needs two firings, such as [0, 3].'
      const far = follows.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no firing ${far}. With ${n} firings the last one is ${n - 1}.`
      if (new Set(follows.map(([a, b]) => a * n + b)).size < follows.length) return 'Each entry may be in the list once.'
      if (n <= 800 && follows.length && reachOf(n, follows).some((seen, a) => seen.has(a))) return 'These entries lead round in a circle. A kiln that cools down cannot do that.'
    },
  },
  examples: [
    { in: { n: 7, follows: [[0, 5], [1, 0], [1, 6], [3, 0], [4, 0], [0, 2], [6, 5]] }, out: 3, why: 'The chains 1 → 6 → 5 and 3 → 0 → 2 take one heating each, and so does 4 alone. Firing 0 can come after 1, 3 or 4, but only after one of them.' },
    { in: { n: 5, follows: [[3, 1], [4, 1], [1, 0], [1, 2]] }, out: 3, why: 'Everything goes through 1, and it is done only once. So 3 → 1 → 0 is a chain, and 4 and 2 need a heating of their own.' },
    { in: { n: 4, follows: [[2, 0], [3, 1], [0, 3], [2, 3]] }, out: 1, why: '2 → 0 → 3 → 1: one heating is enough for all four.' },
  ],
  hidden: [
    { name: 'A single firing', in: { n: 1, follows: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'Nothing fits together', in: { n: 5, follows: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One firing before all others', in: { n: 5, follows: [[2, 0], [2, 1], [2, 3], [2, 4]] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'A shortcut that is better left alone', in: { n: 5, follows: [[0, 3], [0, 1], [1, 2], [2, 3], [3, 4]] }, breaks: 'Code that gives each firing the first follower that is still free.', catches: ['Gives each firing the first follower that is still free'] },
    { name: 'Three have to change', in: { n: 8, follows: [[0, 4], [0, 5], [1, 5], [1, 6], [2, 6], [2, 7], [3, 4]] }, breaks: 'Code that takes the longest chain away, again and again.', catches: ['Gives each firing the first follower that is still free', 'Takes the longest chain away, again and again'] },
    { name: 'A wrong turn before the right one', in: { n: 8, follows: [[0, 5], [1, 6], [1, 7], [2, 5], [2, 6], [3, 6], [5, 4]] }, breaks: 'Code that takes the longest chain away, again and again.', catches: ['Gives each firing the first follower that is still free', 'Takes the longest chain away, again and again'] },
    { name: 'Two narrow places', in: { n: 8, follows: [[0, 2], [1, 2], [2, 3], [2, 4], [3, 5], [4, 5], [5, 6], [5, 7]] }, breaks: 'Code that lets a chain pass through a firing that is done already.', catches: ['Counts beginnings and ends instead of pairs', 'Lets a chain pass through a firing that is done already'] },
    { name: 'The same one is wanted three times', in: { n: 6, follows: [[0, 5], [0, 3], [3, 5], [0, 2], [4, 5]] }, breaks: 'Code that counts beginnings and ends instead of pairs.', catches: ['Gives each firing the first follower that is still free', 'Counts beginnings and ends instead of pairs'] },
    { name: 'Two groups that never meet', in: { n: 6, follows: [[0, 2], [1, 2], [3, 4], [3, 5]] }, breaks: 'Code that counts beginnings and ends instead of pairs.', catches: ['Counts beginnings and ends instead of pairs'] },
    { name: 'Everything fits after everything cooler', in: { n: 4, follows: [[3, 2], [3, 1], [3, 0], [2, 1], [2, 0], [1, 0]] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Random, size 800', size: 800, make: 'random', breaks: 'Ways that are right but too slow. “Try every follower for each firing” runs out of time here.', catches: ['try-every-follower', 'Gives each firing the first follower that is still free', 'Takes the longest chain away, again and again', 'Counts beginnings and ends instead of pairs', 'Lets a chain pass through a firing that is done already'] },
    { name: 'Hardest, size 800', size: 800, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every follower for each firing” runs out of time here.', catches: ['try-every-follower'], near: ['save-one-and-begin-again: js'] },
  ],
  random(r, n) {
    const size = n || r.int(1, 8), mix = r.shuffle(upTo(size)), follows = new Map(), most = n ? Math.min(3 * n, (n * (n - 1)) >> 2) : Math.min(10, (size * (size - 1)) / 2)
    const add = (a, b) => { if (a !== b) follows.set(Math.min(a, b) * size + Math.max(a, b), [mix[Math.min(a, b)], mix[Math.max(a, b)]]) }
    if (n) while (follows.size < most) { const a = r.int(0, n - 2); add(a, r.chance(0.3) ? Math.min(n - 1, a + (n >> 3) - (a % 7)) : r.int(a + 1, n - 1)) }
    else if (size > 1) for (let tries = r.int(0, most); tries > 0; tries--) add(r.int(0, size - 1), r.int(0, size - 1))
    return { n: size, follows: r.shuffle([...follows.values()]) }
  },
  worst(n) {
    const k = Math.floor(n / 5), follows = []
    for (let i = 0; i < k; i++) { follows.push([i, 3 * k + i]); if (i + 1 < k) follows.push([i, 3 * k + i + 1]) }
    for (let i = 0; i < k; i++) follows.push([k + i, 3 * k], [2 * k + i, 4 * k + i])
    return { n, follows }
  },
  approaches: [{ code: { js: `
function fewestHeatings(n, follows) {
  const after = Array.from({ length: n }, () => []);
  for (const [a, b] of follows) after[a].push(b);
  const before = Array(n).fill(-1);            // the firing that b follows

  function find(a, asked) {
    for (const b of after[a]) {                //@ ask
      if (asked.has(b)) continue;
      asked.add(b);
      if (before[b] < 0 || find(before[b], asked)) {   //@ ask
        before[b] = a;                         //@ save
        return true;
      }
    }
    return false;
  }

  let heatings = n;                            //@ begin
  for (let a = 0; a < n; a++) {
    if (find(a, new Set())) heatings--;        //@ save
  }
  return heatings;                             //@ end
}
` } }],
}
