// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const lowest = (i) => i & -i
const cover = (i) => (lowest(i) === 1 ? `day ${i}` : lowest(i) === 2 ? `days ${i - 1} and ${i}` : `days ${i - lowest(i) + 1} to ${i}`)
const why = (i) => (i % 2 ? `${i} is odd, so not even 2 divides it. Cell ${i} covers day ${i} alone` : `${i} can be divided by ${lowest(i)}, but not by ${2 * lowest(i)}. So cell ${i} covers ${cover(i)}`)
export default {
  level: 'easy',
  call: {
    name: 'buildCells',
    takes: { litres: { type: 'int[]', label: 'Litres gained on each day', min: -99, max: 99, least: 1, upTo: 100000, most: 8 } },
    gives: 'int[]',
  },
  examples: [
    { in: { litres: [6, 3, 4, 2, 7, 1, 5, 2] }, out: [6, 9, 4, 15, 7, 8, 5, 30], why: 'Cells 1, 3, 5 and 7 hold a single day. Cell 2 is 6 + 3, cell 6 is 7 + 1. Cell 4 holds the first four days, and cell 8 all eight.' },
    { in: { litres: [12, -5, 8] }, out: [12, 7, 8], why: 'Cell 2 covers days 1 and 2: 12 − 5 = 7. Cell 3 covers only day 3.' },
    { in: { litres: [-4] }, out: [-4], why: 'A single day is a cell of its own.' },
  ],
  cases: [
    { name: 'Two days', in: { litres: [5, 9] } },
    { name: 'Four days', in: { litres: [1, 10, 20, 40] } },
    { name: 'One before a power of two', in: { litres: [9, 8, 7, 6, 5, 4, 3] } },
    { name: 'One after a power of two', in: { litres: [2, 2, 2, 2, 2, 2, 2, 2, 50] } },
    { name: 'All zeros', in: { litres: [0, 0, 0, 0, 0] } },
    { name: 'Only numbers below zero', in: { litres: [-1, -2, -3, -4, -5, -6] } },
    { name: 'Gains and losses cancel out', in: { litres: [30, -30, 30, -30, 30, -30, 30, -30] } },
    { name: 'Largest and smallest numbers', in: { litres: [99, 99, 99, 99, -99, -99, 99] } },
    { name: 'Sixteen days, each worth its number', in: { litres: range(1, 17) } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 8)) => ({ litres: n > 8 ? r.ints(n, -99, 99) : r.ints(n, -9, 30) }),
  worst: (n) => ({ litres: range(0, n).map((i) => 99 - (i % 7)) }),
  approaches: [{ code: { js: `
function buildCells(litres) {
  const cells = [0, ...litres];                         //@ begin
  for (let i = 1; i < cells.length; i++) {
    const above = i + (i & -i);                         //@ next
    if (above < cells.length) {
      cells[above] += cells[i];                         //@ pass
    }
  }
  return cells.slice(1);                                //@ done
}
` } }],
}
