// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    kind: 'class',
    name: 'Road',
    takes: {
      heights: { type: 'int[]', label: 'Height of each metre at first', min: 0, max: 99, least: 1, upTo: 50000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: -99, max: 49999, least: 1, upTo: 50000, most: 7 },
    },
    does: { fill: { takes: { first: 'int', last: 'int', cm: 'int' } }, height: { takes: { place: 'int' }, gives: 'int' } },
    valid({ heights, calls }) {
      for (const [verb, a, b, cm] of calls) {
        if (a < 0 || a >= heights.length || (verb === 'fill' && (b < 0 || b >= heights.length))) return `Calls: the road has the metres 0 to ${heights.length - 1}.`
        if (verb === 'fill' && a > b) return `Calls: fill ${a} ${b} ends before it begins.`
        if (verb === 'fill' && cm > 99) return 'Calls: one layer has -99 to 99 centimetres.'
      }
      return undefined
    },
  },
  examples: [
    { in: { heights: [4, 4, 6, 6, 5, 3, 3, 2], calls: [['fill', 1, 4, 3], ['height', 3], ['fill', 3, 7, -1], ['height', 4]] }, out: [null, 9, null, 7], why: 'Metre 3 rises from 6 to 9. Metre 4 rises from 5 to 8 and then loses 1.' },
    { in: { heights: [0, 0, 0, 0, 0], calls: [['fill', 0, 1, 5], ['fill', 1, 3, 2], ['height', 1], ['height', 2], ['height', 4]] }, out: [null, null, 7, 2, 0], why: 'Metre 1 got both layers, metre 2 only the second one. Metre 4 got nothing.' },
    { in: { heights: [10], calls: [['height', 0], ['fill', 0, 0, -4], ['height', 0]] }, out: [10, null, 6], why: 'A road of one metre. A stretch may be a single metre.' },
  ],
  cases: [
    { name: 'First and last metre of a stretch', in: { heights: [1, 2, 3, 4, 5], calls: [['fill', 1, 3, 10], ['height', 0], ['height', 1], ['height', 3], ['height', 4]] } },
    { name: 'The whole road', in: { heights: [3, 0, 7, 7], calls: [['fill', 0, 3, 20], ['height', 0], ['height', 3], ['fill', 0, 3, -20], ['height', 3]] } },
    { name: 'Asked before anything was filled', in: { heights: [8, 6, 4], calls: [['height', 2], ['height', 0], ['height', 1]] } },
    { name: 'Lower than the ground', in: { heights: [0, 1, 2, 3], calls: [['fill', 0, 2, -5], ['height', 0], ['height', 2], ['height', 3]] } },
    { name: 'Single metres', in: { heights: [5, 5, 5, 5, 5, 5], calls: [['fill', 2, 2, 1], ['fill', 5, 5, 2], ['height', 1], ['height', 2], ['height', 3], ['height', 5]] } },
    { name: 'Layers in each other', in: { heights: [0, 0, 0, 0, 0, 0, 0], calls: [['fill', 0, 6, 1], ['fill', 1, 5, 1], ['fill', 2, 4, 1], ['fill', 3, 3, 1], ['height', 3], ['height', 1], ['height', 6]] } },
    { name: 'Every metre after three layers', in: { heights: range(1, 14), calls: [['fill', 0, 7, 30], ['fill', 5, 12, 40], ['fill', 8, 8, -9], ...range(0, 13).map((i) => ['height', i])] } },
    { name: 'One question and nothing filled', in: { heights: [7], calls: [['height', 0]] } },
  ],
  large: [1000, 50000],
  random(r, size) {
    const small = size === undefined, n = small ? r.int(1, 8) : size, top = small ? 9 : 99
    return {
      heights: r.ints(n, 0, top),
      calls: r.list(small ? r.int(2, 7) : n, () => { const a = r.int(0, n - 1), b = r.int(a, n - 1); return r.chance(0.5) ? ['fill', a, b, r.int(-top, top)] : ['height', r.int(0, n - 1)] }),
    }
  },
  worst: (n) => ({ heights: range(0, n).map((i) => i % 100), calls: range(0, n).map((i) => (i % 2 ? ['height', n - 1 - (i % 3 < n ? i % 3 : 0)] : ['fill', i % 3 < n ? i % 3 : 0, n - 1, 99 - (i % 7)])) }),
  approaches: [{ code: { js: `
class Road {
  constructor(heights) {
    const n = heights.length;
    this.cell = Array(n + 1).fill(0);
    for (let i = 1; i <= n; i++) {
      this.cell[i] += heights[i - 1] - (i > 1 ? heights[i - 2] : 0);   //@ begin
      if (i + (i & -i) <= n) this.cell[i + (i & -i)] += this.cell[i];  //@ begin
    }
  }
  change(i, by) {
    for (; i < this.cell.length; i += i & -i) this.cell[i] += by;   //@ change
  }
  fill(first, last, cm) {
    this.change(first + 1, cm);             //@ first
    this.change(last + 2, -cm);             //@ behind
  }
  height(place) {
    let total = 0;
    for (let i = place + 1; i > 0; i -= i & -i) total += this.cell[i];   //@ add
    return total;                           //@ answer
  }
}
` } }],
}
