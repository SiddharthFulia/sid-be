// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const square = ([x, y]) => x * x + y * y
const name = (p) => `[${p.join(', ')}]`
const clearCuts = (points) => { const d = points.map(square).sort((a, b) => a - b); return range(1, d.length + 1).filter((k) => d[k - 1] !== d[k]) }
const map = (points, tone = {}, lit = []) => ({ points: [...points, [0, 0]], tone: { ...tone, kept: [points.length] }, lines: lit.map((i) => [points.length, i, 'now']) })
export default {
  level: 'medium',
  sections: ['sorting', 'geometry'],
  call: {
    name: 'nearestPoints',
    takes: {
      points: { type: 'int[][]', label: 'Boats', min: -10000, max: 10000, least: 1, upTo: 100000, most: 8 },
      k: { type: 'int', label: 'How many, k', min: 1, max: 100000 },
    },
    gives: 'int[][]',
    valid({ points, k }) {
      const odd = points.find((p) => p.length !== 2)
      if (odd) return `${name(odd)} is no point. Write two numbers, x and y.`
      if (k > points.length) return `k: there are only ${points.length} boats.`
      const d = points.map(square).sort((a, b) => a - b)
      if (d[k - 1] === d[k]) return `With k = ${k} there is a tie: the next boat is just as near. Try another k.`
    },
  },
  same: 'any order',
  examples: [
    { in: { points: [[4, 4], [3, 3], [-1, 2], [-6, 1], [0, -5], [2, -7], [6, 3]], k: 2 }, out: [[-1, 2], [3, 3]], why: 'The squared distances are 32, 18, 5, 37, 25, 53 and 45. The two smallest are 5 and 18.' },
    { in: { points: [[5, 0], [4, 4], [0, 9]], k: 1 }, out: [[5, 0]], why: 'The boat at 4, 4 has the smaller numbers, but its way of about 5.7 is longer than 5.' },
    { in: { points: [[-8, 0], [2, 2], [-3, -3]], k: 2 }, out: [[2, 2], [-3, -3]], why: 'West and south count like east and north. The minus says where a boat is, not how near.' },
  ],
  cases: [
    { name: 'One boat', in: { points: [[3, -4]], k: 1 } },
    { name: 'All of them', in: { points: [[1, 1], [2, 0], [0, 3]], k: 3 } },
    { name: 'A boat right at the lighthouse', in: { points: [[0, 1], [0, 0], [2, 2]], k: 1 } },
    { name: 'Two boats at the same place', in: { points: [[2, 1], [6, 6], [2, 1], [5, 5]], k: 2 } },
    { name: 'Same distance on all sides', in: { points: [[3, 4], [-4, 3], [5, 0], [0, -5], [6, 0]], k: 4 } },
    { name: 'The sum of the numbers misleads', in: { points: [[7, 0], [5, 5], [4, 4]], k: 1 } },
    { name: 'The farthest come first', in: { points: [[9, 9], [8, 8], [7, 7], [1, 2], [2, 2]], k: 2 } },
    { name: 'As far out as possible', in: { points: [[10000, -10000], [-10000, 9999], [10000, 0]], k: 2 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 8)) {
    const far = n > 8 ? 10000 : 7, points = r.list(n, () => [r.int(-far, far), r.int(-far, far)])
    return { points, k: r.pick(clearCuts(points)) }
  },
  worst(n) {
    const points = range(0, n).map((i) => [((i * 7919) % 20001) - 10000, ((i * 4051) % 19997) - 9998]), cuts = clearCuts(points)
    return { points, k: cuts[cuts.length >> 1] }
  },
  approaches: [{ code: { js: `
function nearestPoints(points, k) {
  const square = ([x, y]) => x * x + y * y;
  const near = [];
  while (k > 0) {
    const pivot = square(points[points.length >> 1]);            //@ pick
    const inside = points.filter((p) => square(p) < pivot);      //@ split
    if (k < inside.length) {                                     //@ inward
      points = inside;                                           //@ inward
      continue;
    }
    const onLine = points.filter((p) => square(p) === pivot);    //@ split
    const taken = k > inside.length ? inside.concat(onLine) : inside;   //@ outward
    for (const p of taken) near.push(p);                         //@ outward
    k -= taken.length;                                           //@ outward
    points = points.filter((p) => square(p) > pivot);
  }
  return near;                                                   //@ end
}
` } }],
}
