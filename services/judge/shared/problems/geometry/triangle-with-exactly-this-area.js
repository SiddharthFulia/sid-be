// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`.replaceAll('-', '−')
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
function distinct(r, n, one) {
  const seen = new Set(), list = []
  for (let k = 0; k < 40 * n && list.length < n; k++) { const p = one(k), key = p[0] * 4000003 + p[1]; if (!seen.has(key)) { seen.add(key); list.push(p) } }
  return list
}
export default {
  level: 'very hard',
  sections: ['sorting', 'binary-search'],
  call: {
    name: 'pickBuoys',
    takes: {
      buoys: { type: 'int[][]', label: 'Places of the buoys', min: -1000000, max: 1000000, least: 1, upTo: 800, wide: 2, most: 6 },
      twice: { type: 'long', label: 'Two times the area', min: 1, max: 4000000000000 },
    },
    gives: 'int[]',
    valid({ buoys }) {
      if (buoys.some((p) => p.length !== 2)) return 'Every buoy needs exactly two numbers, x and y.'
      if (new Set(buoys.map(String)).size < buoys.length) return 'Two buoys have the same place.'
    },
  },
  same(got, want, { buoys, twice }) {
    if (!Array.isArray(got)) return false
    if (want.length === 0) return got.length === 0
    return got.length === 3 && new Set(got).size === 3 && got.every((i) => Number.isInteger(i) && i >= 0 && i < buoys.length) && Math.abs(cross(...got.map((i) => buoys[i]))) === twice
  },
  examples: [
    { in: { buoys: [[8, 1], [1, 7], [3, 5], [3, 1], [9, 4]], twice: 15 }, out: [0, 3, 4], why: 'The side from (3, 1) to (8, 1) is 5 long, and (9, 4) lies 3 above it. So the area is 7.5, and twice that is 15.' },
    { in: { buoys: [[2, 0], [0, 4], [4, 6], [6, 2]], twice: 18 }, out: [], why: 'Any three of these buoys have twice the area 20. There is no triangle with 18.' },
    { in: { buoys: [[-5, 2], [-1, 4], [3, 6], [2, 5]], twice: 2 }, out: [0, 1, 3], why: 'The first three lie on one line and make no triangle. Together with (2, 5) the first two make one with the area 1.' },
  ],
  hidden: [
    { name: 'A single buoy', in: { buoys: [[4, -9]], twice: 1 }, breaks: 'Taking three buoys without asking whether there are three. The answer is an empty list.' },
    { name: 'The other way round', in: { buoys: [[0, 1], [3, 6], [5, 2]], twice: 22 }, breaks: 'Forgetting the sign. In this order the cross product is −22, and it is the same triangle.', catches: ['Forgets the sign'] },
    { name: 'A tiny triangle', in: { buoys: [[-4, -2], [2, 2], [-1, 0], [2, 4], [3, 1], [4, -4], [1, -1], [-3, -3]], twice: 1 }, breaks: 'Rounding halves. The area of the zone is 0.5. Rounded down that is 0, and the first three buoys on one line have it, too.', catches: ['Rounds half areas down', 'Keeps the first order for all pairs', 'Takes the shortest pairs of one line first'] },
    { name: 'Close, but not equal', in: { buoys: [[8, 0], [5, 5], [4, 0], [0, 2], [2, 5]], twice: 21 }, breaks: 'Giving the triangle that comes closest. There is one with 20 and one with 22, but none with 21.', catches: ['Gives the triangle that comes closest', 'Rounds half areas down'] },
    { name: 'Five on one line', in: { buoys: [[2, 1], [8, 4], [4, 2], [10, 5], [6, 3]], twice: 1 }, breaks: 'Equal directions for ten pairs at once. Any three of the buoys have the area 0, and that is not 0.5.', catches: ['Rounds half areas down'] },
    { name: 'Three of seven on one line', in: { buoys: [[2, 3], [-5, 4], [-7, -4], [6, -4], [1, -1], [1, 0], [7, -4]], twice: 20 }, breaks: 'Swapping the pairs of one line in a wrong order. Then two that change places are not neighbours, and the order is broken from there on.', catches: ['Keeps the first order for all pairs', 'Takes the shortest pairs of one line first'] },
    { name: 'All with the same x or the same y', in: { buoys: [[0, 0], [0, 5], [0, -3], [7, 0], [-4, 0], [0, 8]], twice: 55 }, breaks: 'Dividing by 0 for a slope. Of the 15 pairs six stand upright and three lie flat.', catches: ['Takes twice for the area itself', 'Forgets the sign'] },
    { name: 'Largest zone on the lake', in: { buoys: [[0, 7], [-1000000, -1000000], [1000000, 1000000], [3, -2], [1000000, -1000000]], twice: 4000000000000 }, breaks: 'Products in 32 bits. Twice the area is 4 trillion here.', catches: ['Multiplies in 32 bits'] },
    { name: 'Just beyond 32 bits', in: { buoys: [[-60000, 12], [70000, 9], [1000, 40], [900, -35000]], twice: 4551377300 }, breaks: 'The same with smaller places. Here the answer comes out as another number that looks reasonable.', catches: ['Multiplies in 32 bits'] },
    { name: 'Forty buoys, one triangle', size: 40, make: (r, n) => { const list = distinct(r, n - 1, () => [2 * r.int(-400, 400), 2 * r.int(-400, 400)]), at = [2 * r.int(-400, 400) + 1, 2 * r.int(-400, 400) + 1], a = list.findIndex((p, i) => i > 9 && Math.abs(cross(p, list[0], at)) % 4 === 2); return { buoys: r.shuffle([...list, at]), twice: Math.abs(cross(list[a], list[0], at)) } }, breaks: 'Directions that are rounded to whole degrees. Then some pairs change places too early, and the search runs over a list that is not sorted.', catches: ['Rounds directions to whole degrees'] },
    { name: 'Two hundred in a flat strip', size: 200, make: (r, n) => { const list = distinct(r, n - 1, () => [2 * r.int(-500000, 500000), 2 * r.int(0, 20)]), at = [2 * r.int(-500000, 499999) + 1, 41], a = list.findIndex((p, i) => i > 50 && Math.abs(cross(p, list[0], at)) % 4 === 2); return { buoys: r.shuffle([...list, at]), twice: Math.abs(cross(list[a], list[0], at)) } }, breaks: 'Rounded directions again. All lines are nearly level, so every slope is close to 0, and still each pair has its own place in the order.', catches: ['Rounds directions to whole degrees'] },
    { name: 'Largest size, no triangle', size: 800, make: (r, n) => ({ buoys: distinct(r, n, () => [2 * r.int(-500000, 500000), 2 * r.int(-500000, 500000)]), twice: 2 * r.int(1, 400000000000) + 1 }), want: () => [], breaks: 'Trying all 85 million groups of three. All places are even, so twice the area is always even, and no search can stop early.', catches: ['every-three: python', 'Gives the triangle that comes closest'] },
    { name: 'Largest size, one triangle', size: 800, make: (r, n) => { const list = distinct(r, n - 1, () => [2 * r.int(-500000, 500000), 2 * r.int(-500000, 500000)]), at = [2 * r.int(-100000, 100000) + 1, 2 * r.int(-500000, 499999) + 1], a = list.findIndex((p, i) => i > 300 && Math.abs(cross(p, list[0], at)) % 4 === 2); return { buoys: [...r.shuffle(list), at], twice: Math.abs(cross(list[a], list[0], at)) } }, breaks: 'A mistake in the order, as it only has to happen once. Hardly any other group of three has this area.', catches: ['Multiplies in 32 bits', 'Keeps the first order for all pairs'] },
    { name: 'Largest size, on a curve', size: 800, make: (r, n) => ({ buoys: r.shuffle(range(0, n).map((i) => [i - 400, (i - 400) ** 2])), twice: 35999999 }), want: () => [], breaks: 'Equal directions by the thousand. The 319,600 pairs share only 1,597 slopes.', catches: ['Gives the triangle that comes closest'], near: ['every-three: python'] },
    { name: 'Largest size, in rows and columns', size: 800, make: (r, n) => { const grid = range(0, n - 1).map((i) => [(i % 40) * 30, Math.floor(i / 40) * 7]), last = (p) => p.join() === '870,0' || p.join() === '210,21'; return { buoys: [...r.shuffle(grid.filter((p) => !last(p))), ...grid.filter(last), [601, 68]], twice: 39231 } }, want: () => [797, 798, 799], breaks: 'Lines with up to 40 buoys on them. All pairs of such a line turn over at the same moment, and only one triangle in all fits.', catches: ['Keeps the first order for all pairs', 'Takes the shortest pairs of one line first'], near: ['every-three: python'] },
  ],
  random(r, n) {
    if (n) return { buoys: distinct(r, n, () => [2 * r.int(-500000, 500000), 2 * r.int(-500000, 500000)]), twice: 2 * r.int(1, 400000000000) + 1 }
    const buoys = distinct(r, r.int(3, 6), () => [r.int(0, 9), r.int(0, 7)])
    const size = r.chance(0.7) ? Math.abs(cross(...r.shuffle(buoys).slice(0, 3))) : 0
    return { buoys, twice: size || r.int(1, 30) }
  },
  worst: (n) => ({ buoys: range(0, n).map((i) => [2 * ((i * 7919) % 100003), 2 * ((i * 104729 + 17) % 99991)]), twice: 9999999999 }),
  approaches: [{ code: { js: `
function pickBuoys(buoys, twice) {
  const byPlace = (a, b) => buoys[a][0] - buoys[b][0] || buoys[a][1] - buoys[b][1];
  const names = buoys.map((_, i) => i).sort(byPlace);        //@ begin
  const p = names.map((i) => buoys[i]), n = p.length;        //@ begin
  const order = p.map((_, i) => i), place = [...order];      //@ begin
  const slopes = [], from = [], to = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      slopes.push((p[j][1] - p[i][1]) / (p[j][0] - p[i][0]));                      //@ pairs
      from.push(i);                                          //@ pairs
      to.push(j);                                            //@ pairs
    }
  }
  // Infinity - Infinity is NaN, so two upright pairs are compared by their numbers too
  const pairs = slopes.map((_, t) => t).sort((a, b) => slopes[a] - slopes[b] || a - b);  //@ pairs
  for (const t of pairs) {
    const i = from[t], j = to[t], k = place[i], [x, y] = p[i];                     //@ turn
    const dx = p[j][0] - x, dy = p[j][1] - y;                //@ turn
    const area = (q) => dx * (p[q][1] - y) - dy * (p[q][0] - x);
    let low = k + 2, high = n;
    while (low < high) {                                     //@ search
      const mid = (low + high) >> 1;                         //@ search
      if (area(order[mid]) < twice) low = mid + 1;
      else high = mid;
    }
    if (low < n && area(order[low]) === twice) {
      return [names[i], names[j], names[order[low]]];        //@ found
    }
    order[k] = j;                                            //@ swap
    order[k + 1] = i;                                        //@ swap
    place[i] = k + 1;                                        //@ swap
    place[j] = k;                                            //@ swap
  }
  return [];                                                 //@ none
}
` } }],
}
