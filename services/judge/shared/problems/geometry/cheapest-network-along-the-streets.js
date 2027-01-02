// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`.replaceAll('-', '−')
export default {
  level: 'hard',
  sections: ['shortest-paths', 'range-queries'],
  call: {
    name: 'shortestLights',
    takes: { arches: { type: 'int[][]', label: 'Places of the arches', min: -10000000, max: 10000000, least: 1, upTo: 40000, wide: 2, most: 7 } },
    gives: 'long',
    valid({ arches }) { if (arches.some((p) => p.length !== 2)) return 'Every arch needs exactly two numbers, x and y.' },
  },
  examples: [
    { in: { arches: [[12, 5], [9, 1], [0, 5], [9, 6], [0, 8], [3, 4]] }, out: 24, why: 'The chains have the lengths 3, 4, 4, 5 and 8. The one of 8 joins the three arches on the left with those on the right.' },
    { in: { arches: [[2, -3], [2, 4], [2, -3]] }, out: 7, why: 'Two arches stand at the same place. One chain of 7 straight up the street is enough.' },
  ],
  hidden: [
    { name: 'A single arch', in: { arches: [[-7, 4]] }, breaks: 'Counting on at least one chain. A single arch is connected already, and the answer is 0.' },
    { name: 'Two pairs with a street between', in: { arches: [[5, 5], [12, 6], [12, 5], [5, 6]] }, breaks: 'Joining each arch only with its nearest one. That leaves two pairs, and nobody connects them.', catches: ['Joins each arch only with its nearest one'] },
    { name: 'Branches in three directions', in: { arches: [[6, 9], [6, 7], [6, 2], [1, 7], [12, 7]] }, breaks: 'One long walk from arch to arch. Here all chains begin in the middle, and a walk has to come back each time.', catches: ['Goes on to the nearest arch each time'] },
    { name: 'Nearer by air, farther on foot', in: { arches: [[30, 0], [10, 20], [30, 30], [-40, -10]] }, breaks: 'Measuring in a straight line to choose a chain. From (30, 0) to (10, 20) that is shorter than to (30, 30), but along the streets it is longer.', catches: ['Chooses by the straight distance'] },
    { name: 'All on one street', in: { arches: [[3, 8], [3, -2], [3, 15], [3, 8], [3, 1]] }, breaks: 'Arches with the same x. They have to be seen from below or from above, and two of them stand at the same place.' },
    { name: 'Exactly on the slants', in: { arches: [[0, 0], [3, 3], [-3, 3], [-3, -3], [3, -3], [8, 8], [-8, 8]] }, breaks: 'The border between two eighths. An arch that lies exactly on a slant must belong to at least one of them.', catches: ['Turns the town only once'] },
    { name: 'Neighbours in order, not in town', in: { arches: [[3, 15], [10, 0], [6, 17], [6, 19], [9, 9], [1, 2]] }, breaks: 'Comparing only arches that follow each other when sorted by x or by y. An arch far away can stand between two that are close.', catches: ['Looks only at neighbours in x and in y'] },
    { name: 'Two in the same eighth', in: { arches: [[0, 0], [3, 20], [4, 6], [-9, 12], [5, 30]] }, breaks: 'Keeping in the tree whoever came last. The nearest arch in an eighth is the one with the smallest x + y.', catches: ['Keeps the last arch in the tree, not the nearest'] },
    { name: 'Sixty arches', size: 60, make: 'random', breaks: 'Every list of chains that is too short. With sixty arches a missing one is almost always needed somewhere.', catches: ['Looks only at neighbours in x and in y', 'Chooses by the straight distance', 'Keeps the last arch in the tree, not the nearest'] },
    { name: 'Largest size, by chance', size: 40000, make: 'random', breaks: 'Keeping all 800 million pairs, or going through all arches for each one. And the total is more than 3 billion.', catches: ['all-pairs-by-length', 'grow-from-one-arch: python', 'Keeps the total in 32 bits'], near: ['grow-from-one-arch: js, java, cpp'] },
    { name: 'Largest size, an arch at every crossing', size: 40000, make: (r, n) => { const k = Math.max(2, Math.floor(Math.sqrt(n))), step = Math.floor(20000000 / k); return { arches: r.shuffle([...range(0, k * k).map((i) => [(i % k) * step - 10000000, Math.floor(i / k) * step - 10000000]), ...range(k * k, n).map(() => [-10000000, -10000000])]) } }, breaks: 'Equal lengths and equal slants everywhere. Each arch has four neighbours that are equally far away.', catches: ['all-pairs-by-length', 'grow-from-one-arch: python', 'Keeps the total in 32 bits'], near: ['grow-from-one-arch: js, java, cpp'] },
    { name: 'Largest size, every second row shifted', size: 40000, make: (r, n) => { const k = Math.max(2, Math.floor(Math.sqrt(n))), step = 2 * Math.floor(9900000 / k); return { arches: r.shuffle(range(0, n).map((i) => { const row = Math.floor(i / k) % k; return [(i % k) * step - 9900000 + (row % 2) * (step / 2), 10000000 - row * step] })) } }, breaks: 'Looking into half of the eighths. From row to row the nearest arches stand on a slant, half of them on the left.', catches: ['all-pairs-by-length', 'grow-from-one-arch: python', 'Keeps the total in 32 bits'], near: ['grow-from-one-arch: js, java, cpp'] },
    { name: 'Largest size, only 300 places', size: 40000, make: (r, n) => { const spots = range(0, 300).map(() => [r.int(-10000000, 10000000), r.int(-10000000, 10000000)]); return { arches: r.list(n, () => [...r.pick(spots)]) } }, breaks: 'Arches at the same place. Each of them has to find another one there, with a length of 0, or the chain to the next place is counted twice.', catches: ['all-pairs-by-length', 'grow-from-one-arch: python'], near: ['grow-from-one-arch: js, java, cpp'] },
  ],
  random(r, n) {
    if (n) return { arches: r.list(n, () => [r.int(-10000000, 10000000), r.int(-10000000, 10000000)]) }
    const k = r.int(1, 7), high = r.pick([3, 9, 12])
    return { arches: r.list(k, () => [r.int(0, high), r.int(0, high)]) }
  },
  worst: (n) => ({ arches: range(0, n).map((i) => [(i * 7919) % 20011 * 900 - 9000000, (i * 104729) % 19997 * 900 - 9000000]) }),
  approaches: [{ code: { js: `
function lookUp(points, pairs) {         // the nearest one in the eighth right of straight up
  const n = points.length, total = points.map(([x, y]) => x + y);
  const slant = [...new Set(points.map(([x, y]) => x - y))].sort((a, b) => a - b);
  const rank = new Map(slant.map((value, k) => [value, k + 1]));
  const low = Array(slant.length + 1).fill(n);               // the tree: the smallest total
  const order = points.map((_, i) => i);
  total.push(Infinity);
  order.sort((i, j) => points[j][0] - points[i][0] || points[j][1] - points[i][1]);
  for (const i of order) {
    const k = rank.get(points[i][0] - points[i][1]);
    let best = n;
    for (let q = k; q > 0; q &= q - 1) {
      if (total[low[q]] < total[best]) best = low[q];        //@ ask
    }
    if (best < n) pairs.push([total[best] - total[i], i, best]);                   //@ pair
    for (let q = k; q < low.length; q += q & -q) {
      if (total[i] < total[low[q]]) low[q] = i;              //@ enter
    }
  }
}

function find(boss, a) {                 // who leads the group of a
  while (boss[a] !== a) {
    boss[a] = boss[boss[a]];
    a = boss[a];
  }
  return a;
}

function shortestLights(arches) {
  const pairs = [], boss = arches.map((_, i) => i);
  lookUp(arches, pairs);
  lookUp(arches.map(([x, y]) => [y, x]), pairs);             //@ turn
  lookUp(arches.map(([x, y]) => [-y, x]), pairs);            //@ turn
  lookUp(arches.map(([x, y]) => [x, -y]), pairs);            //@ turn
  pairs.sort((p, q) => p[0] - q[0]);                         //@ sort
  let length = 0;
  for (const [d, i, j] of pairs) {
    const a = find(boss, i), b = find(boss, j);              //@ look
    if (a !== b) {                                           //@ look
      boss[a] = b;                                           //@ hang
      length += d;                                           //@ hang
    }
  }
  return length;                                             //@ done
}
` } }],
}
