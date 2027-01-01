// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const ends = ([a, b]) => [a, b]
export default {
  level: 'medium',
  call: {
    name: 'smallestPrice',
    takes: {
      n: { type: 'int', label: 'Treehouses', min: 1, max: 5000, most: 8 },
      built: { type: 'int[][]', label: 'Built bridges', min: 0, max: 4999, least: 0, upTo: 5000, most: 7 },
      offers: { type: 'int[][]', label: 'Offers (house, house, price)', min: 0, max: 4999, least: 0, upTo: 20000, most: 9 },
    },
    gives: 'int',
    valid({ n, built, offers }) {
      if (built.some((b) => b.length !== 2)) return 'Each built bridge needs two houses, such as [0, 3].'
      if (offers.some((o) => o.length !== 3)) return 'Each offer needs two houses and a price, such as [0, 3, 5].'
      const far = [...built, ...offers].flatMap(ends).find((x) => x >= n)
      if (far !== undefined) return `There is no treehouse ${far}. With ${n} houses the last one is ${n - 1}.`
      if ([...built, ...offers].some(([a, b]) => a === b)) return 'A bridge joins two different houses.'
      if (offers.some((o) => o[2] < 1 || o[2] > 1000)) return 'Each offer costs between 1 and 1,000.'
    },
  },
  examples: [
    { in: { n: 7, built: [[0, 1], [1, 2], [4, 5]], offers: [[1, 3, 6], [5, 6, 3], [2, 3, 4], [0, 2, 1], [3, 4, 5], [4, 6, 2], [1, 6, 7]] }, out: 11, why: 'Take 4-6 for 2, 2-3 for 4 and 3-4 for 5. The offer 0-2 costs only 1, but one can walk from 0 to 2 over 1 already.' },
    { in: { n: 4, built: [[0, 1]], offers: [[1, 2, 5]] }, out: -1, why: 'Nobody offers a bridge to house 3. So there is no point in paying for the one to 2.' },
    { in: { n: 4, built: [[0, 1], [1, 2], [2, 0]], offers: [[3, 1, 9], [2, 3, 4]] }, out: 4, why: 'Three bridges for four houses would be enough, but the ones that hang there form a ring. House 3 still needs one.' },
  ],
  cases: [
    { name: 'One treehouse', in: { n: 1, built: [], offers: [] } },
    { name: 'All connected already', in: { n: 4, built: [[3, 0], [1, 3], [2, 1]], offers: [[0, 2, 1], [1, 0, 1000]] } },
    { name: 'Nothing built', in: { n: 5, built: [], offers: [[0, 1, 5], [1, 2, 4], [2, 3, 3], [3, 4, 2], [4, 0, 1]] } },
    { name: 'Two rings, one bridge missing', in: { n: 6, built: [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]], offers: [[0, 1, 1], [2, 4, 8], [5, 1, 7]] } },
    { name: 'The same bridge built twice', in: { n: 4, built: [[0, 1], [1, 0]], offers: [[1, 2, 3], [2, 3, 6], [0, 3, 5]] } },
    { name: 'No offers', in: { n: 3, built: [[0, 2]], offers: [] } },
    { name: 'Cheap offers on the wrong side', in: { n: 6, built: [[3, 4], [4, 5]], offers: [[3, 5, 1], [0, 1, 2], [1, 2, 2], [0, 2, 2], [2, 3, 9], [1, 5, 8]] } },
    { name: 'Equal prices in a circle', in: { n: 6, built: [], offers: [[0, 1, 3], [1, 2, 3], [2, 3, 3], [3, 4, 3], [4, 5, 3], [5, 0, 3]] } },
  ],
  large: [5000],
  random(r, n = r.int(2, 7)) {
    if (n > 8) {
      const built = r.list(Math.floor(n / 2), () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n] })
      const offers = Array.from({ length: 4 * n }, (_, i) => { const a = i < n ? i : r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n, r.int(1, 1000)] })
      return { n, built, offers: r.shuffle(offers) }
    }
    const pairs = r.shuffle(nodesOf(n).flatMap((a) => nodesOf(a).map((b) => (r.chance(0.5) ? [a, b] : [b, a]))))
    const k = Math.min(r.int(0, 3), pairs.length), built = pairs.slice(0, k), offers = pairs.slice(k, k + r.int(n - 2, 8)).map(([a, b]) => [a, b, r.int(1, 9)])
    if (built.length && offers.length < 8 && r.chance(0.4)) offers.push([...built[0], 1])
    return { n, built, offers }
  },
  worst: (n) => ({ n, built: n > 20 ? Array.from({ length: n }, (_, i) => [i % 10, 10 + (i % 9)]) : [], offers: Array.from({ length: 4 * n }, (_, i) => (i < n - 1 ? [i, i + 1, 1000 - (i % 700)] : [(i * 31) % n, ((i * 31) % n + 1 + (i % (n - 1))) % n, 1 + ((i * 7919) % 997)])) }),
  approaches: [{ code: { js: `
function smallestPrice(n, built, offers) {
  const parent = Array.from({ length: n }, (_, i) => i);

  function top(x) {
    while (parent[x] !== x) x = parent[x] = parent[parent[x]];
    return x;
  }

  function join(a, b) {
    const p = top(a), q = top(b);
    parent[p] = q;
    return p !== q;
  }

  let groups = n, total = 0;
  for (const [a, b] of built) if (join(a, b)) groups--;   //@ built

  for (const [a, b, price] of [...offers].sort((x, y) => x[2] - y[2])) {   //@ sort
    if (groups === 1) break;
    if (!join(a, b)) continue;                   //@ next
    groups--;                                    //@ take
    total += price;                              //@ take
  }
  return groups === 1 ? total : -1;              //@ end
}
` } }],
}
