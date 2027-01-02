// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOD = 1000000007n
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const times = (...list) => Number(list.reduce((a, b) => (a * BigInt(b)) % MOD, 1n))
function inverse(a) { let result = 1n, base = BigInt(a) % MOD; for (let e = MOD - 2n; e; e >>= 1n) { if (e & 1n) result = (result * base) % MOD; base = (base * base) % MOD } return result }
function factorial(n) { let all = 1n; for (let k = 2n; k <= n; k++) all = (all * k) % MOD; return Number(all) }
function crystal(rods) {
  const n = rods.length + 1, links = range(0, n).map(() => [])
  for (const [a, b] of rods) { links[a]?.push(b); links[b]?.push(a) }
  return (start) => {
    const above = Array(n).fill(-1), order = [start], met = Array(n).fill(false), size = Array(n).fill(1), kids = range(0, n).map(() => [])
    met[start] = true
    for (const v of order) for (const w of links[v]) if (!met[w]) { met[w] = true; above[w] = v; kids[v].push(w); order.push(w) }
    for (const v of [...order].reverse()) if (v !== start && above[v] >= 0) size[above[v]] += size[v]
    return { n, above, order, size, kids, tree: (tone = {}, notes) => ({ cells: range(0, n), kids, root: start, tone, ...(notes ? { notes } : {}) }) }
  }
}
function grown(r, above) {
  const names = r.shuffle(range(0, above.length))
  return { rods: r.shuffle(range(1, above.length).map((i) => (r.chance(0.5) ? [names[i], names[above[i]]] : [names[above[i]], names[i]]))) }
}
function alongARow({ rods }) {
  const n = rods.length + 1, out = Array(n), ends = Array(n).fill(0), fact = [1n], back = []
  for (const [a, b] of rods) { ends[a]++; ends[b]++ }
  for (let k = 1; k < n; k++) fact[k] = (fact[k - 1] * BigInt(k)) % MOD
  back[n - 1] = inverse(Number(fact[n - 1]))
  for (let k = n - 1; k > 0; k--) back[k - 1] = (back[k] * BigInt(k)) % MOD
  crystal(rods)(ends.indexOf(1)).order.forEach((v, k) => { out[v] = Number((((fact[n - 1] * back[k]) % MOD) * back[n - 1 - k]) % MOD) })
  return out
}
function aroundOne({ rods }) {
  const n = rods.length + 1, ends = Array(n).fill(0), leaf = factorial(n - 2)
  for (const [a, b] of rods) { ends[a]++; ends[b]++ }
  return ends.map((k) => (k > 1 ? times(leaf, n - 1) : leaf))
}
export default {
  level: 'hard',
  sections: ['number-theory', 'binary-trees'],
  call: {
    name: 'growthOrders',
    takes: { rods: { type: 'int[][]', label: 'Rods between points', min: 0, max: 199999, least: 0, upTo: 199999, most: 7 } },
    gives: 'int[]',
    valid({ rods }) {
      const n = rods.length + 1
      if (rods.some((t) => t.length !== 2)) return 'Each rod joins two points.'
      if (rods.some((t) => t.some((v) => v >= n))) return `With ${n - 1} ${n === 2 ? 'rod' : 'rods'} the last point is number ${n - 1}.`
      return crystal(rods)(0).order.length < n ? 'The rods form a ring somewhere, or a point is loose.' : undefined
    },
  },
  examples: [
    { in: { rods: [[2, 0], [0, 3], [3, 1], [3, 5], [4, 2]] }, out: [20, 4, 10, 20, 2, 4], why: 'From point 4 the next ones have to be 2, 0 and 3, and only 1 and 5 can come in two orders. So point 4 has 2. From point 0 the branch of 2 and the branch of 3 can take turns in many ways, which makes 20.' },
    { in: { rods: [[1, 3], [3, 0], [0, 2]] }, out: [3, 1, 1, 3], why: 'A row 1, 3, 0, 2. From an end there is only one order. From point 3 you can have 1, 0, 2 or 0, 1, 2 or 0, 2, 1 after it.' },
  ],
  hidden: [
    { name: 'A single point', in: { rods: [] }, breaks: 'Looking for a rod where there is none. One point can appear in exactly one way.' },
    { name: 'Two long branches', in: { rods: [[0, 1], [1, 2], [0, 3], [3, 4]] }, breaks: 'Finishing one branch before the other one begins. They can take turns: 0, 1, 3, 2, 4.', catches: ['Finishes one branch before the next'] },
    { name: 'All around one', in: { rods: [[3, 0], [1, 3], [3, 2], [4, 3]] }, breaks: 'Giving every point the same answer. From the middle there are 24 orders, from outside only 6.', catches: ['Lets points appear anywhere'] },
    { name: 'The higher number first', in: { rods: [[3, 1], [2, 0], [3, 2]] }, breaks: 'Reading each rod only from the first point to the second. Then the crystal does not get away from point 0.', catches: ['Follows the rods in one direction only'] },
    { name: 'A row of forty', size: 40, make: (r, n) => grown(r, range(-1, n - 1)), want: alongARow, breaks: 'Dividing a remainder as if it were the number itself. From the middle there are about 69 billion orders.', catches: ['Divides remainders like ordinary numbers', 'Loses digits in large products'] },
    { name: 'Five hundred by chance', size: 500, make: (r, n) => grown(r, range(0, n).map((i) => (i ? r.int(Math.max(0, i - 20), i - 1) : -1))), breaks: 'Products that grow beyond what a number can hold, or a division that is none.', catches: ['Divides remainders like ordinary numbers', 'Loses digits in large products', 'Finishes one branch before the next', 'Lets points appear anywhere'] },
    { name: 'Largest size, one long row', size: 200000, make: (r, n) => grown(r, range(-1, n - 1)), want: alongARow, breaks: 'A function that calls itself from point to point, 200,000 calls deep. And starting anew for each point.', catches: ['anew-for-each-point'] },
    { name: 'Largest size, all around one', size: 200000, make: (r, n) => grown(r, range(-1, n - 1).map((p) => Math.min(p, 0))), want: aroundOne, breaks: 'Starting anew for each point, although all but one have the same answer.', catches: ['anew-for-each-point'] },
    { name: 'Largest size, a row with a bush', size: 200000, make: (r, n) => grown(r, range(-1, n - 1).map((p) => Math.min(p, n >> 1))), breaks: 'Going through the whole crystal for each first point. That is 200,000 times 200,000 points.', catches: ['anew-for-each-point'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => grown(r, range(0, n).map((i) => (i ? r.int(Math.max(0, i - 400), i - 1) : -1))), breaks: 'A point that gets its number before its neighbour has one. The numbers of the points say nothing about the order.', catches: ['anew-for-each-point'] },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5)
    return grown(r, range(0, n).map((i) => (i ? r.int(near ? Math.max(0, i - 2) : 0, i - 1) : -1)))
  },
  worst: (n) => ({ rods: range(1, n).map((i) => [i - 1, i]) }),
  approaches: [{ code: { js: `
const MOD = 1000000007;

// In two halves, because a * b can be too large for an exact number
function times(a, b) {
  return (((a * (b >>> 16)) % MOD) * 65536 + a * (b & 65535)) % MOD;
}

function growthOrders(rods) {
  const n = rods.length + 1;
  const links = Array.from({ length: n }, () => []);
  for (const [a, b] of rods) {
    links[a].push(b);
    links[b].push(a);
  }
  const above = Array(n).fill(-1), order = [0];
  for (const v of order) {
    for (const w of links[v]) {
      if (w !== above[v]) {
        above[w] = v;
        order.push(w);
      }
    }
  }
  const size = Array(n).fill(1);
  for (let i = n - 1; i > 0; i--) {
    size[above[order[i]]] += size[order[i]];      //@ size
  }
  const inverse = Array(n + 1).fill(1);
  for (let k = 2; k <= n; k++) {
    inverse[k] = times(MOD - Math.floor(MOD / k), inverse[MOD % k]);
  }
  const answers = Array(n).fill(1);
  for (let v = 0; v < n; v++) {                   // n! divided by all sizes
    answers[0] = times(times(answers[0], v + 1), inverse[size[v]]); //@ first
  }
  for (let i = 1; i < n; i++) {
    const v = order[i], part = size[v];
    answers[v] = times(times(answers[above[v]], part), inverse[n - part]); //@ move
  }
  return answers;                                 //@ end
}
` } }],
}
