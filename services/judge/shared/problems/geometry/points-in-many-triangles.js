// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`.replaceAll('-', '−')
const some = (n) => `${n} ${n === 1 ? 'find' : 'finds'}`
const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
const trio = (r, n) => {
  const a = r.int(0, n - 1), b = (a + r.int(1, n - 1)) % n
  let c = r.int(0, n - 3)
  for (const taken of [Math.min(a, b), Math.max(a, b)]) if (c >= taken) c++
  return [a, b, c]
}
const few = (n) => Math.max(3, Math.min(400, n >> 1))
export default {
  level: 'very hard',
  sections: ['offline-methods'],
  call: {
    name: 'findsInside',
    takes: {
      pegs: { type: 'int[][]', label: 'Places of the pegs', min: -1000000, max: 1000000, least: 3, upTo: 400, wide: 2, most: 5 },
      finds: { type: 'int[][]', label: 'Places of the finds', min: -1000000, max: 1000000, least: 1, upTo: 10000, wide: 2, most: 7 },
      areas: { type: 'int[][]', label: 'Three pegs for each area', min: 0, max: 399, least: 1, upTo: 200000, wide: 3, most: 4 },
    },
    gives: 'int[]',
    valid({ pegs, finds, areas }) {
      if (pegs.some((p) => p.length !== 2) || finds.some((p) => p.length !== 2)) return 'Every peg and every find needs exactly two numbers, x and y.'
      if (areas.some((t) => t.length !== 3 || t[0] === t[1] || t[1] === t[2] || t[0] === t[2])) return 'Every area needs three different pegs.'
      if (areas.some((t) => t.some((i) => i >= pegs.length))) return `The pegs are counted from 0 to ${pegs.length - 1}.`
      if (pegs.length * pegs.length * finds.length > 40000) return
      for (let i = 0; i < pegs.length; i++) for (let j = 0; j < i; j++) {
        if (range(0, j).some((k) => side(pegs[i], pegs[j], pegs[k]) === 0)) return 'Three pegs stand on one line.'
        if (finds.some((f) => side(pegs[i], pegs[j], f) === 0)) return 'A find lies on the line through two pegs.'
      }
    },
  },
  examples: [
    { in: { pegs: [[1, 4], [9, 6], [5, 9], [6, 1]], finds: [[5, 6], [4, 2], [7, 5], [6, 7], [6, 3]], areas: [[0, 2, 1], [1, 3, 0], [2, 3, 0]] }, out: [2, 2, 1], why: 'The first triangle holds (5, 6) and (6, 7), the second one (7, 5) and (6, 3), the third one only (5, 6). The find (4, 2) is in none of them.' },
    { in: { pegs: [[-3, 0], [2, 7], [2, -4]], finds: [[1, 1], [3, 1], [-4, 0]], areas: [[1, 0, 2]] }, out: [1], why: 'Only (1, 1) is inside. One side of this triangle runs straight up and down, and (3, 1) lies just right of it.' },
  ],
  hidden: [
    { name: 'The middle peg is the lowest', in: { pegs: [[-2, 6], [7, 5], [3, -1]], finds: [[2, 3]], areas: [[0, 1, 2]] }, breaks: 'Always taking the long curtain away from the two short ones. Here the middle peg is below the long string, and that gives −1.', catches: ['Takes the middle peg always above'] },
    { name: 'Straight below the middle peg', in: { pegs: [[0, 3], [8, 4], [4, 9]], finds: [[4, 1], [4, -3]], areas: [[1, 2, 0]] }, breaks: 'Hanging both curtains at the middle peg, or none. The two finds straight below it then count twice or not at all, and something is left over.', catches: ['Counts finds straight below the middle peg twice', 'Leaves out finds at the x of a peg'] },
    { name: 'Straight below the last peg', in: { pegs: [[1, 8], [9, 7], [5, 2]], finds: [[9, 3], [9, -1], [5, 4]], areas: [[0, 2, 1]] }, breaks: 'Finds behind the triangle or at its very end. Two of them lie straight below the peg farthest right, and only (5, 4) is inside.' },
    { name: 'Everything lies behind', in: { pegs: [[0, 0], [6, 2], [3, 7]], finds: [[9, 1], [12, -5], [20, 2], [7, 4]], areas: [[0, 1, 2]] }, breaks: 'Counting below a line that never ends. All four finds are right of the last peg, and still some lie below one line and not below another.', catches: ['Counts on behind the second peg'] },
    { name: 'Two pegs above each other', in: { pegs: [[4, 1], [4, 8], [-3, 5], [11, 4]], finds: [[3, 5], [5, 5], [-5, 5], [12, 1]], areas: [[0, 1, 2], [1, 3, 0]] }, breaks: 'Dividing by 0. The string between the first two pegs runs straight up, and its curtain holds nothing.' },
    { name: 'One triangle in all six orders', in: { pegs: [[2, 9], [8, 7], [5, 1]], finds: [[5, 6], [6, 4], [4, 1], [3, 2], [7, 0]], areas: [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]] }, breaks: 'Expecting an order of the pegs. The same triangle is named in six ways, three with the clock and three against it.', catches: ['Asks only for left of all three strings', 'Expects the pegs of an area from left to right'] },
    { name: 'Pegs inside the triangle', in: { pegs: [[0, 0], [12, 1], [5, 11], [5, 4], [7, 3]], finds: [[4, 2], [1, 9]], areas: [[0, 1, 2], [3, 1, 2]] }, breaks: 'Taking pegs for finds. Two other pegs stand in the first triangle, but only one find lies there.', catches: ['Counts pegs as finds'] },
    { name: 'The corners of the map', in: { pegs: [[-1000000, -1000000], [1000000, -999999], [1, 1000000]], finds: [[3, 4], [-1000000, 1000000], [1000000, -1000000], [-400000, 300000], [-600000, -500000], [200000, 100000], [600000, -300000]], areas: [[0, 2, 1]] }, breaks: 'Products in 32 bits. The differences go up to 2 million, and a product of two such numbers needs 42 bits.', catches: ['Products in 32 bits'] },
    { name: 'Just beyond 32 bits', in: { pegs: [[0, 0], [70000, 1000], [20000, 66000]], finds: [[5001, 4502], [2501, 7002], [5001, 12002], [60001, 50002]], areas: [[0, 1, 2], [2, 1, 0]] }, breaks: 'The same with smaller numbers. 70,000 times 66,000 is already more than 32 bits can hold.', catches: ['Products in 32 bits'] },
    { name: 'Thirty pegs', size: 60, make: 'random', breaks: 'Mixing up the numbers of the pegs after sorting them. The areas use the numbers from the list, the table those from left to right.', catches: ['Takes the middle peg always above', 'Products in 32 bits'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Looking at all finds for each area. Together that is 2 billion tests.', catches: ['every-find', 'curtains: python'], near: ['curtains: js, java, cpp'] },
    { name: 'Largest size, pegs on both sides', size: 200000, make: (r, n) => { const k = few(n); return { pegs: range(0, k).map((i) => [(i % 2 ? 1 : -1) * r.int(900000, 1000000), r.int(-1000000, 1000000)]), finds: r.list(Math.min(10000, n), () => [r.int(-800000, 800000), r.int(-1000000, 1000000)]), areas: r.list(n, () => trio(r, k)) } }, breaks: 'Counting each curtain find by find. Half of the strings run from one side to the other, and below or above each of them lie all 10,000.', catches: ['every-find', 'curtains: python'], near: ['curtains: js, java, cpp'] },
    { name: 'Largest size, finds above and below pegs', size: 200000, make: (r, n) => { const k = few(n), pegs = range(0, k).map((i) => [Math.floor((2000000 / k) * i) - 1000000 + r.int(0, 400), r.int(-500000, 500000)]); return { pegs: r.shuffle(pegs), finds: r.list(Math.min(10000, n), () => [r.pick(pegs)[0], r.int(-1000000, 1000000)]), areas: r.list(n, () => trio(r, k)) } }, breaks: 'The x of a peg in both curtains or in none. Here every single find lies straight above or below some peg.', catches: ['every-find', 'curtains: python'], near: ['curtains: js, java, cpp'] },
  ],
  random(r, n) {
    if (n) {
      const all = new Set(), far = () => { for (;;) { const p = [r.int(-1000000, 1000000), r.int(-1000000, 1000000)]; if (!all.has(String(p))) { all.add(String(p)); return p } } }
      const pegs = r.list(few(n), far), finds = r.list(Math.min(10000, n), far)
      return { pegs, finds, areas: r.list(n, () => trio(r, pegs.length)) }
    }
    const pegs = [], finds = [], many = r.int(3, 5), m = r.int(1, 7)
    for (let t = 0; t < 60 && pegs.length < many; t++) { const p = [r.int(0, 9), r.int(1, 9)]; if (!pegs.some((a, i) => String(a) === String(p) || pegs.some((b, j) => j < i && side(a, b, p) === 0))) pegs.push(p) }
    if (pegs.length < 3) pegs.splice(0, pegs.length, [1, 2], [7, 3], [4, 9])
    for (let t = 0; t < 90 && finds.length < m; t++) { const p = r.chance(0.4) ? [r.pick(pegs)[0], r.int(0, 9)] : [r.int(0, 9), r.int(0, 9)]; if (!pegs.some((a, i) => pegs.some((b, j) => j < i && side(a, b, p) === 0))) finds.push(p) }
    if (!finds.length) finds.push([-1000, 1])
    return { pegs, finds, areas: r.list(r.int(1, 4), () => r.shuffle(range(0, pegs.length)).slice(0, 3)) }
  },
  worst: (n) => ({ pegs: range(0, few(n)).map((i) => [i * 2 - 400, i * i * 3 - 200000]), finds: range(0, Math.min(10000, n)).map((i) => [(i * 7919) % 801 - 400, ((i * 104729) % 400000) * 2 + 1]), areas: range(0, n).map((i) => [0, 1, 2].map((k) => (i * 7 + k) % few(n))) }),
  approaches: [{ code: { js: `
function smaller(sorted, s) {            // how many entries are below s
  let low = 0, high = sorted.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (sorted[mid] < s) low = mid + 1;
    else high = mid;
  }
  return low;
}

function findsInside(pegs, finds, areas) {
  const steep = [];                      // for each peg: how steep it goes to the finds right of it
  for (const [x, y] of pegs) {
    const list = [];
    for (const f of finds) if (f[0] > x) list.push((f[1] - y) / (f[0] - x));
    steep.push(Float64Array.from(list).sort());              //@ sort
  }
  const below = pegs.map(() => new Int32Array(pegs.length));
  for (let a = 0; a < pegs.length; a++) {
    for (let b = 0; b < a; b++) {
      const dx = pegs[b][0] - pegs[a][0], dy = pegs[b][1] - pegs[a][1];
      if (dx === 0) continue;                                //@ upright
      const k = smaller(steep[a], dy / dx) - smaller(steep[b], dy / dx);           //@ pair
      below[a][b] = k;                                       //@ pair
      below[b][a] = -k;                                      //@ pair
    }
  }
  return areas.map(([a, b, c]) => {                          //@ done
    return Math.abs(below[a][b] + below[b][c] + below[c][a]);                      //@ combine
  });
}
` } }],
}
