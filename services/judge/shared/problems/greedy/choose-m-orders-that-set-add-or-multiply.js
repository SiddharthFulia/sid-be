// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const MOD = 1000000007n
const rest = (xs) => Number(xs.reduce((a, b) => (a * BigInt(b)) % MOD, 1n))
function usefulOnes(strength, orders) {
  const best = new Map(), out = []
  orders.forEach(([kind, i, v], of) => {
    if (kind === 1) { if (v > strength[i] && !(best.has(i) && orders[best.get(i)][2] >= v)) best.set(i, of) }
    else out.push({ of, i, gain: kind === 2 ? v : v - 1, times: kind === 3 ? v : 0 })
  })
  for (const [i, of] of best) out.push({ of, i, gain: orders[of][2] - strength[i], times: 0 })
  return out.sort((a, b) => a.of - b.of)
}
function byPlaces({ strength, orders, m }) {
  const all = usefulOnes(strength, orders).sort((a, b) => b.gain - a.gain), size = [...strength], sums = [...strength], kept = []
  for (const o of all) { o.key = (BigInt(o.gain) * 10n ** 24n) / BigInt(o.times ? 1 : size[o.i]); if (!o.times) size[o.i] += o.gain }
  all.sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : 0))
  for (const o of all.slice(0, m)) { if (o.times) kept.push(o.times); else sums[o.i] += o.gain }
  return rest([...kept, ...sums])
}
function twins(r, n, less = 0) {
  const k = (n - 2) >> 1, x = 900000, t = Math.round((k * 950000) / x), strength = [r.int(1, 1000), r.int(1, 1000)], orders = []
  for (const i of [0, 1]) {
    const own = i === less ? x : x + 1, total = 1 + t * own - strength[i], base = Math.floor(total / k), adds = range(0, k).map((j) => base + (j < total - base * k ? 1 : 0))
    for (let j = 0; j + 1 < k; j += 2) { const d = r.int(0, 30000); adds[j] += d; adds[j + 1] -= d }
    orders.push([2, i, own], ...adds.map((a) => [2, i, a]))
  }
  // In the list it stands in front of its twin, so whoever finds them equal and takes the first one is wrong
  const list = r.shuffle(orders), [a, b] = [less, 1 - less].map((i) => list.reduce((best, o, at) => (o[1] === i && (best < 0 || o[2] <= list[best][2]) ? at : best), -1))
  if (a > b) [list[a], list[b]] = [list[b], list[a]]
  return { strength, orders: list, m: 2 * k + 1 }
}
const twinsWant = ({ strength, orders }) => {
  const sums = [...strength], least = [Infinity, Infinity]
  for (const [, i, v] of orders) { sums[i] += v; least[i] = Math.min(least[i], v) }
  const [p, q] = [[sums[0] - least[0], sums[1]], [sums[0], sums[1] - least[1]]]
  return rest(BigInt(p[0]) * BigInt(p[1]) > BigInt(q[0]) * BigInt(q[1]) ? p : q)
}
export default {
  level: 'very hard',
  sections: ['sorting', 'numbers'],
  call: {
    name: 'largestProduct',
    takes: {
      strength: { type: 'int[]', label: 'Strength of each amplifier', min: 1, max: 1000000, least: 1, upTo: 100000, most: 4 },
      orders: { type: 'int[][]', label: 'Orders: kind, amplifier, value', min: 0, max: 1000000, least: 0, upTo: 100000, most: 7 },
      m: { type: 'int', label: 'Orders allowed', min: 0, max: 100000 },
    },
    gives: 'int',
    valid({ strength, orders }) {
      const odd = orders.find((o) => o.length !== 3 || o[0] < 1 || o[0] > 3 || o[1] >= strength.length || o[2] < 1)
      if (odd) return `[${odd.join(', ')}] is no order. Write a kind from 1 to 3, an amplifier from 0 to ${strength.length - 1} and a value of 1 or more.`
    },
  },
  examples: [
    { in: { strength: [3, 2, 4], orders: [[2, 1, 3], [3, 2, 3], [2, 1, 8], [1, 1, 12], [2, 2, 3], [1, 1, 11], [3, 2, 2]], m: 4 }, out: 1512, why: 'Set amplifier 1 to 12. Add 3 to amplifier 2 and only then multiply it by 3 and by 2, which makes 42. The product is 3 · 12 · 42.' },
    { in: { strength: [7], orders: [[1, 0, 5]], m: 1 }, out: 7, why: 'The only order would make the amplifier weaker, and nobody has to carry it out.' },
    { in: { strength: [5000, 40, 5000], orders: [[3, 1, 2]], m: 1 }, out: 999999993, why: 'The largest product is 2,000,000,000. That its remainder is smaller than the product without any order does not matter.' },
  ],
  hidden: [
    { name: 'A step backwards', in: { strength: [9, 1], orders: [[1, 0, 4], [2, 1, 1]], m: 2 }, breaks: 'Using all orders that are allowed. Setting 9 to 4 is a loss, so here one order is enough.', catches: ['The largest numbers first', 'Multiplying first of all'] },
    { name: 'Set twice', in: { strength: [2, 3], orders: [[1, 0, 8], [1, 0, 7], [2, 1, 1]], m: 2 }, breaks: 'Two set orders for the same amplifier. After 8 the other one, 7, is worth nothing, and the small addition is better.', catches: ['Several set orders for one'] },
    { name: 'The second one counts less', in: { strength: [2, 3], orders: [[2, 0, 4], [2, 0, 3], [2, 1, 2]], m: 2 }, breaks: 'Measuring every addition by the strength at the start. After 2 + 4 = 6 another 3 is only half as much again.', catches: ['Measures additions by the first strength'] },
    { name: 'In the wrong turn', in: { strength: [5], orders: [[3, 0, 2], [2, 0, 3]], m: 2 }, breaks: 'Carrying the orders out as they stand in the list. Doubling first makes 13, adding first makes 16.', catches: ['Carries them out as they are listed'] },
    { name: 'Adding or doubling', in: { strength: [2, 2], orders: [[3, 1, 2], [2, 0, 3]], m: 1 }, breaks: 'Comparing 2 with 3 / 2. Doubling makes the product 2 times as large, and adding 3 to 2 makes it 5 / 2 times as large.', catches: ['Multiplying first of all'] },
    { name: 'Nothing in the list', in: { strength: [1000000, 1000000, 3], orders: [], m: 100000 }, breaks: 'Counting up to m although there are no orders, and forgetting the remainder when nothing is changed.' },
    { name: 'Nothing allowed', in: { strength: [6, 7], orders: [[3, 0, 9], [1, 1, 50]], m: 0 }, breaks: 'Taking the first factor before looking at m.' },
    { name: 'Nearly the same', in: { strength: [1000000, 999999], orders: [[2, 0, 1], [2, 1, 1]], m: 1 }, breaks: 'Numbers with too few places. 1.000001 and 1.000001000001 are the same as `float`, but only the second one is right.', catches: ['Compares the factors as float'] },
    { name: 'A few hundred orders', size: 300, make: 'random', breaks: 'Whatever is right only for a handful of orders. Both ways have to agree here.', catches: ['The largest numbers first', 'Multiplying first of all', 'Measures additions by the first strength', 'Carries them out as they are listed', 'Takes the largest remainder'] },
    { name: 'A thousand for a single one', size: 1002, make: (r, n) => ({ strength: [7, 3], orders: r.shuffle([...range(0, n - 2).map(() => [2, 0, 1000000]), [2, 0, 500000], [2, 1, 1]]), m: n + 5 }), breaks: 'Dividing by a remainder. The first strength is exactly 1,000,000,007 on the way, and nobody can divide by the remainder 0.' },
    { name: 'Alike for many digits', size: 20002, make: (r, n) => twins(r, n), want: twinsWant, breaks: 'Comparing the factors or their logarithms as `double`. The last two are equal in 17 places, and the products differ by 1.', catches: ['best-next: python', 'Compares the factors as double', 'Compares the factors as float'], near: ['best-next: js, java, cpp'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', want: byPlaces, breaks: 'Searching the largest factor among all orders again and again.', catches: ['best-next'] },
    { name: 'Largest size, alike to the end', size: 100000, make: (r, n) => twins(r, n), want: twinsWant, breaks: 'Comparing gain by strength as `double` and stopping there. Only the products multiplied crosswise differ, and they reach 4 · 10 to the power of 16.', catches: ['best-next', 'Compares the factors as double', 'Compares the factors as float'] },
    { name: 'Largest size, alike the other way round', size: 100000, make: (r, n) => twins(r, n, 1), want: twinsWant, breaks: 'Being right in the test before by luck. Whoever finds both equal and takes the amplifier with the larger number is wrong here.', catches: ['best-next', 'Compares the factors as double', 'Compares the factors as float'] },
    { name: 'Largest size, all the same', size: 100000, make: (r, n) => ({ strength: Array(n).fill(10), orders: r.shuffle(range(0, n)).map((i) => [2, i, 5]), m: n >> 1 }), want: ({ strength: { length: n } }) => rest([...Array(n >> 1).fill(15), ...Array(n - (n >> 1)).fill(10)]), breaks: 'A comparison that is slow or never ends when all factors are equal.', catches: ['best-next'] },
  ],
  random(r, n = r.int(0, 7)) {
    const many = n > 7, a = many ? n : r.int(1, 4), top = many ? 1000000 : 12
    return { strength: r.ints(a, 1, many ? 1000000 : 9), orders: range(0, n).map(() => { const kind = r.int(1, 3); return [kind, r.int(0, a - 1), r.int(1, kind === 3 && r.chance(0.8) ? 4 : top)] }), m: many ? n >> 1 : r.int(0, n + 1) }
  },
  worst: (n) => ({ strength: range(0, n).map((i) => 1 + ((i * 7919) % 1000)), orders: range(0, n).map((i) => [1 + (i % 3), (i * 31) % n, 1 + ((i * 104729) % 1000000)]), m: n >> 1 }),
  approaches: [{ code: { js: `
function largestProduct(strength, orders, m) {
  const target = new Map(), adds = strength.map(() => []), factors = [];   //@ begin
  for (const [kind, i, value] of orders) {             //@ begin
    const gain = value - 1;
    if (kind === 2) adds[i].push(value);
    else if (kind === 3) factors.push({ rate: gain, gain, size: 1, i, times: value });
    else if (value > Math.max(strength[i], target.get(i) ?? 0)) target.set(i, value);
  }
  for (const [i, value] of target) adds[i].push(value - strength[i]);   //@ begin
  for (let i = 0; i < strength.length; i++) {
    let size = strength[i];
    for (const gain of adds[i].sort((a, b) => b - a)) {
      factors.push({ rate: gain / size, gain, size, i, times: 0 });   //@ adds
      size += gain;                                    //@ adds
    }
  }
  factors.sort((a, b) => b.rate - a.rate || exact(a, b));   //@ sort
  const sums = [...strength];                          //@ end
  let product = 1n;                                    //@ end
  for (const { gain, i, times } of factors.slice(0, m)) {   //@ end
    if (times > 0) product = (product * BigInt(times)) % 1000000007n;
    else sums[i] += gain;
  }
  for (const s of sums) product = (product * BigInt(s)) % 1000000007n;   //@ end
  return Number(product);                              //@ end
}

// Two rates can look the same and still differ far behind the point.
function exact(a, b) {
  if (a.gain === b.gain && a.size === b.size) return 0;
  const x = BigInt(a.gain) * BigInt(b.size), y = BigInt(b.gain) * BigInt(a.size);
  return x > y ? -1 : x < y ? 1 : 0;
}
` } }],
}
