// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const rises = (i) => i % 2 === 0
const wrongStep = (row, i) => (rises(i) ? row[i] > row[i + 1] : row[i] < row[i + 1])
export default {
  level: 'medium',
  sections: ['arrays'],
  call: {
    name: 'orderInWaves',
    takes: { planks: { type: 'int[]', label: 'Planks', min: 0, max: 99999, least: 1, upTo: 50000, most: 10 } },
    gives: 'int[]',
  },
  same(got, want, { planks }) {
    if (!Array.isArray(got) || got.length !== planks.length || !got.every(Number.isInteger)) return false
    const a = [...got].sort((x, y) => x - y), b = [...planks].sort((x, y) => x - y)
    return a.every((x, i) => x === b[i]) && range(0, got.length - 1).every((i) => !wrongStep(got, i))
  },
  examples: [
    { in: { planks: [7, 3, 8, 2, 5, 9, 4] }, out: [3, 8, 2, 7, 5, 9, 4], why: '3 up to 8, down to 2, up to 7, down to 5, up to 9, down to 4. Another right answer is 2, 4, 3, 7, 5, 9, 8.' },
    { in: { planks: [6, 6, 1] }, out: [6, 6, 1], why: 'From 6 to 6 counts as a step up here, and 1 is lower. The order 1, 6, 6 is right, too.' },
    { in: { planks: [10, 20, 30, 40] }, out: [10, 30, 20, 40], why: 'Up to 30, down to 20, up to 40. The list as given fails at its second step, which goes up as well.' },
  ],
  cases: [
    { name: 'One plank', in: { planks: [5] } },
    { name: 'Two planks, the higher one first', in: { planks: [9, 2] } },
    { name: 'All of the same height', in: { planks: [4, 4, 4, 4] } },
    { name: 'Sorted already', in: { planks: [2, 4, 6, 8, 11] } },
    { name: 'The highest planks at the end', in: { planks: [3, 1, 4, 8, 9] } },
    { name: 'Two steps wrong in a row', in: { planks: [6, 2, 9, 1, 4, 7] } },
    { name: 'Falling all the way', in: { planks: [6, 5, 4, 3, 2, 1, 0] } },
    { name: 'A wave that begins with a step down', in: { planks: [8, 1, 7, 2, 6] } },
    { name: 'Two heights only', in: { planks: [1, 0, 0, 1, 1, 0, 1, 0] } },
    { name: 'Numbers of different length', in: { planks: [100, 20, 3, 99999] } },
  ],
  large: [15, 50000],
  random: (r, n = r.int(1, 9)) => ({ planks: r.ints(n, 0, n > 1000 ? 99999 : r.pick([4, 9, 99])) }),
  worst: (n) => ({ planks: range(0, n).map((i) => n - i) }),
  approaches: [{ code: { js: `
function orderInWaves(planks) {
  const row = [...planks];                       //@ begin
  for (let i = 0; i + 1 < row.length; i++) {
    const up = i % 2 === 0, a = row[i], b = row[i + 1];
    if (up ? a > b : a < b) {                    //@ look
      [row[i], row[i + 1]] = [b, a];             //@ swap
    }
  }
  return row;                                    //@ end
}
` } }],
}
