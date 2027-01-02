// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const widest = (n) => 2 ** Math.floor(Math.log2(n))
export default {
  level: 'easy',
  sections: ['bits'],
  call: {
    name: 'cellsToCorrect',
    takes: {
      n: { type: 'int', label: 'Days, and cells', min: 1, max: 1000000000, most: 12 },
      day: { type: 'int', label: 'Day with the wrong number', min: 1, max: 1000000000 },
    },
    gives: 'int[]',
    valid: ({ n, day }) => (day <= n ? undefined : `There are only ${n} days.`),
  },
  examples: [
    { in: { n: 12, day: 5 }, out: [5, 6, 8], why: 'Cell 5 covers only day 5, cell 6 covers days 5 and 6, and cell 8 covers days 1 to 8. Cell 7 and cells 9 to 12 begin later.' },
    { in: { n: 10, day: 9 }, out: [9, 10], why: '9 is 1001 and covers itself, 10 is 1010 and covers days 9 and 10. The next one would be cell 12, but there are only ten.' },
    { in: { n: 4, day: 1 }, out: [1, 2, 4], why: 'Cell 3 covers only day 3, so it stays as it is.' },
  ],
  hidden: [
    { name: 'A single day', in: { n: 1, day: 1 }, breaks: 'Code that looks for a next cell before it has written down the first one.', catches: ['Stops before the last cell'] },
    { name: 'The last day', in: { n: 11, day: 11 }, breaks: 'Going on after the last cell. Cell 12 would contain day 11, but this tree ends at 11.', catches: ['Goes on to the next power of two'] },
    { name: 'The last cell contains the day', in: { n: 8, day: 5 }, breaks: 'A loop that runs while the cell is smaller than n. Cell 8 is still one of them.', catches: ['Stops before the last cell'] },
    { name: 'Three, and no power of two', in: { n: 12, day: 3 }, breaks: 'Doubling the number, as in a heap. Cell 6 covers days 5 and 6, and not day 3.', catches: ['Doubles the number each time'] },
    { name: 'A wide cell as the first one', in: { n: 7, day: 4 }, breaks: 'Going down as for a sum, or adding 1. Nothing behind cell 4 reaches back to it.', catches: ['Takes every cell from the day on'] },
    { name: 'Ten cells, day 2', in: { n: 10, day: 2 }, breaks: 'Taking the lowest 1 away. That leads to the cells of a sum, and they lie before the day.', catches: ['Takes the lowest 1 away'] },
    { name: 'A thousand days, by chance', size: 1000, make: 'random', breaks: 'Anything that is only right for a dozen cells.', catches: ['Doubles the number each time', 'Takes the lowest 1 away'] },
    { name: 'A million days, by chance', size: 1000000, make: 'random', breaks: 'Forgetting cells far away. The widest one covers 524,288 days.', catches: ['Doubles the number each time', 'Takes the lowest 1 away'] },
    { name: 'Largest size, the first day', size: 1000000000, make: (r, n) => ({ n, day: 1 }), want: ({ n }) => range(0, Math.floor(Math.log2(n)) + 1).map((k) => 2 ** k), breaks: 'Asking each of a billion cells. The answer has 30 of them, all powers of two.', catches: ['ask-each-cell: python, js, cpp'], near: ['ask-each-cell: java'] },
    { name: 'Largest size, the widest cell', size: 1000000000, make: (r, n) => ({ n, day: widest(n) }), want: ({ day }) => [day], breaks: 'Walking on for hundreds of millions of cells, and none of them contains the day. Also the next number, 1,073,741,824, is more than n.', catches: ['ask-each-cell: python'], near: ['ask-each-cell: js, java, cpp'] },
  ],
  random: (r, n) => { const days = n ?? r.int(1, 12); return { n: days, day: r.int(1, n ? Math.min(1000, n) : days) } },
  worst: (n) => ({ n, day: 1 }),
  approaches: [{ code: { js: `
function cellsToCorrect(n, day) {
  const found = [];
  let i = day;                               //@ begin
  while (i <= n) {
    found.push(i);                           //@ note
    i += i & -i;                             //@ next
  }
  return found;                              //@ done
}
` } }],
}
