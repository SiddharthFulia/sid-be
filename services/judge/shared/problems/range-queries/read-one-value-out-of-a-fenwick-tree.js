// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const lowest = (i) => i & -i
const treeOf = (changes) => {
  const cells = [0, ...changes]
  for (let i = 1; i < cells.length; i++) if (i + lowest(i) < cells.length) cells[i + lowest(i)] += cells[i]
  return cells
}
const listOf = (cells) => {
  const list = [...cells]
  for (let i = list.length - 1; i > 0; i--) if (i + lowest(i) < list.length) list[i + lowest(i)] -= list[i]
  return list.slice(1)
}
export default {
  level: 'easy',
  sections: ['bits'],
  call: {
    name: 'noteOfDay',
    takes: {
      cells: { type: 'int[]', label: 'Cells of the tree', min: -655360000, max: 655360000, least: 2, upTo: 100001, most: 13 },
      day: { type: 'int', label: 'Day', min: 1, max: 100000 },
    },
    gives: 'int',
    valid({ cells, day }) {
      if (cells[0] !== 0) return 'Place 0 is not used. Write a 0 there.'
      if (day >= cells.length) return `There are only ${cells.length - 1} days.`
      if (listOf(cells).some((x) => x < -10000 || x > 10000)) return 'One of the days would have less than −10,000 or more than 10,000 sacks.'
      return undefined
    },
  },
  examples: [
    { in: { cells: treeOf([6, -2, 5, 3, -4, 7, 1, 2]), day: 8 }, out: 2, why: 'Cell 8 holds 18, the sum of all eight days. Days 1 to 7 are in the cells 4, 6 and 7: 12 + 3 + 1 = 16. So 2 are left for day 8.' },
    { in: { cells: treeOf([3, 9, -5, 4, 8, -1]), day: 6 }, out: -1, why: 'Cell 6 holds 7 for days 5 and 6, cell 5 holds 8 for day 5 alone.' },
    { in: { cells: treeOf([10, 0, 7, 1, 20]), day: 5 }, out: 20, why: '5 is 101, its lowest 1 is worth 1. So cell 5 covers just this one day.' },
  ],
  hidden: [
    { name: 'A single day', in: { cells: treeOf([-7]), day: 1 }, breaks: 'Reading a cell before the first one, or behind the last one.', catches: ['Counts the days from 0'] },
    { name: 'Day 4, one of eight', in: { cells: treeOf([1, 2, 3, 4, 5, 6, 7, 8]), day: 4 }, breaks: 'Taking away only the cell before. Cell 4 covers four days, so cell 2 has to go as well.', catches: ['Takes away only the cell before', 'Stops one cell too early'] },
    { name: 'An odd day in the middle', in: { cells: treeOf([4, 4, 4, 4, 4, 4, 4]), day: 5 }, breaks: 'Taking away something although cell 5 covers only day 5.', catches: ['Takes away only the cell before', 'Adds up all days so far'] },
    { name: 'Nothing but zeros before it', in: { cells: treeOf([0, 0, 0, 0, 0, 9]), day: 6 }, breaks: 'Mixing up cell 6 with the seventh place. Days and cells both count from 1.', catches: ['Counts the days from 0'] },
    { name: 'A day with more out than in', in: { cells: treeOf([5, 5, 5, -10000, 5]), day: 4 }, breaks: 'Code that takes a sum below zero for a mistake.', catches: ['Takes the cell itself', 'Stops one cell too early'] },
    { name: 'The last of twelve days', in: { cells: treeOf([10000, 2, -3, 8, 1, 1, 0, 6, -2, 4, 7, 3]), day: 12 }, breaks: 'Taking away every cell in between. Cell 10 already contains day 9, so that would go twice.', catches: ['Takes away every cell in between', 'Takes the cell itself'] },
    { name: 'A thousand days, by chance', size: 1000, make: (r, n) => ({ cells: treeOf(r.ints(n, -10000, 10000)), day: 4 * r.int(1, Math.floor(n / 4)) }), breaks: 'Anything that is only right for the first few days.', catches: ['Takes the cell itself', 'Takes away every cell in between'] },
    { name: 'Largest size, the widest cell', size: 100000, make: (r, n) => ({ cells: treeOf(Array(n).fill(10000)), day: 2 ** Math.floor(Math.log2(n)) }), want: () => 10000, breaks: 'Stopping too early on the way down. Sixteen cells have to be taken away here.', catches: ['Stops one cell too early', 'Takes the cell itself'] },
    { name: 'Largest size, more out every day', size: 100000, make: (r, n) => ({ cells: treeOf(Array(n).fill(-10000)), day: n }), want: () => -10000, breaks: 'Adding up all days so far. That gives minus one billion for the last day.', catches: ['Adds up all days so far'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ cells: treeOf(r.ints(n, -10000, 10000)), day: n - (n % 8) }), breaks: 'Restoring the whole list still works here. Nothing but the one day is needed.', catches: ['Takes away every cell in between'] },
  ],
  random: (r, n = r.int(1, 12)) => ({ cells: treeOf(r.ints(n, -9, 9)), day: r.int(1, n) }),
  worst: (n) => ({ cells: treeOf(Array(n).fill(1)), day: 2 ** Math.floor(Math.log2(n)) }),
  approaches: [{ code: { js: `
function noteOfDay(cells, day) {
  let value = cells[day];                    //@ begin
  const start = day - (day & -day);          //@ begin
  let i = day - 1;
  while (i > start) {
    value -= cells[i];                       //@ take
    i -= i & -i;                             //@ down
  }
  return value;                              //@ done
}
` } }],
}
