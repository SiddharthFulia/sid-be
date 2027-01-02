// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'swapPlaces',
    takes: {
      cells: { type: 'int[]', label: 'Numbers in the cells', min: -2147483648, max: 2147483647, least: 1, upTo: 100000, most: 6 },
      orders: { type: 'int[][]', label: 'Orders [a, b]', min: 0, max: 99999, least: 1, upTo: 100000, most: 4, width: 2 },
    },
    gives: 'int[]',
    valid: ({ cells, orders }) => {
      if (orders.some((order) => order.length !== 2)) return 'An order names two cells.'
      if (orders.some((order) => order.some((cell) => cell >= cells.length))) return `The cells have the numbers 0 to ${cells.length - 1}.`
    },
  },
  examples: [
    { in: { cells: [6, 11, 3, 5], orders: [[0, 1], [2, 2], [3, 1]] }, out: [11, 5, 3, 6], why: 'First the 6 and the 11 change places. The second order names cell 2 twice, so the 3 stays. Then the 5 from cell 3 and the 6, which stands in cell 1 by now, change places.' },
    { in: { cells: [9, 9], orders: [[1, 0]] }, out: [9, 9], why: 'The two numbers are equal, so the row looks as before. The cells are different ones all the same.' },
    { in: { cells: [-4, 7, 0], orders: [[0, 2], [1, 2], [0, 2]] }, out: [7, -4, 0], why: 'The row becomes 0, 7, −4, then 0, −4, 7, and then 7, −4, 0.' },
  ],
  hidden: [
    { name: 'One cell, named twice', in: { cells: [5], orders: [[0, 0]] }, breaks: 'Using XOR without a look at the order. 5 XOR 5 is 0, and the number that was there cannot be found again.', catches: ['Forgets that both can be the same cell'] },
    { name: 'The same cell between two swaps', in: { cells: [12, 1, 6], orders: [[0, 1], [1, 1], [1, 2]] }, breaks: 'The same mistake in the middle of the work. The 12 becomes 0 in cell 1, and then this 0 is passed on.', catches: ['Forgets that both can be the same cell'] },
    { name: 'A zero changes places', in: { cells: [8, 0], orders: [[0, 1]] }, breaks: 'Stopping after two of the three steps. 8 XOR 0 is still 8, so the 8 stands in both cells then.', catches: ['Leaves out the third step'] },
    { name: 'Two equal numbers', in: { cells: [7, 7, 2], orders: [[0, 1], [1, 2]] }, breaks: 'Stopping after two steps as well. 7 XOR 7 is 0, and without the third step this 0 stays in the first cell.', catches: ['Leaves out the third step'] },
    { name: 'There and back again', in: { cells: [4, 9], orders: [[0, 1], [1, 0]] }, breaks: 'Reading from the row as it was at the start. The second order has to find what the first one has left.', catches: ['Always reads the row from the start'] },
    { name: 'One number walks to the end', in: { cells: [10, 1, 2, 3], orders: [[0, 1], [1, 2], [2, 3]] }, breaks: 'Copying one number over the other. Each order makes a second copy, and in the end other numbers are missing.', catches: ['Copies one over the other', 'Always reads the row from the start'] },
    { name: 'Below zero', in: { cells: [-6, 2], orders: [[0, 1]] }, breaks: 'Reading the 32 places without a sign, as `>>> 0` does in JavaScript. Then −6 becomes 4,294,967,290.', catches: ['Loses the minus sign'] },
    { name: 'All places are ones', in: { cells: [0, -1, 1], orders: [[1, 0], [0, 2]] }, breaks: 'The sign once more: −1 is written with 32 ones in base two, and without a sign that is the largest number of all.', catches: ['Loses the minus sign'] },
    { name: 'The smallest and the largest', in: { cells: [2147483647, -2147483648, 2147483646], orders: [[0, 2], [0, 1]] }, breaks: 'Adding and subtracting in place of XOR. The first order takes two numbers whose sum needs more than 32 bits, and C++ promises nothing then.', catches: ['Loses the minus sign'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Anything that goes wrong only now and then. Some of the orders name one cell twice, and there are numbers of every size.', catches: ['Loses the minus sign', 'Leaves out the third step', 'Copies one over the other', 'Always reads the row from the start'] },
    { name: 'Largest size, every third names one cell', size: 100000, make: (r, n) => ({ cells: r.ints(n, -2147483648, 2147483647), orders: r.list(n, (i) => { const a = r.int(0, n - 1); return [a, i % 3 ? r.int(0, n - 1) : a] }) }), breaks: 'XOR of a cell with itself. Tens of thousands of numbers turn into 0 one after the other.', catches: ['Forgets that both can be the same cell', 'Copies one over the other'] },
    { name: 'Largest size, one number walks along', size: 100000, make: (r, n) => ({ cells: Array.from({ length: n }, (_, i) => i - 50000), orders: Array.from({ length: n }, (_, i) => [i % n, (i + 1) % n]) }), breaks: 'Any order that is not carried out on the row as it stands. The first number goes through all cells and comes back to the first.', catches: ['Always reads the row from the start', 'Copies one over the other'] },
  ],
  random: (r, n) => {
    const many = n || r.int(1, 5), low = r.chance(0.3) ? -9 : 0
    return { cells: n ? r.ints(many, -2147483648, 2147483647) : r.ints(many, low, 15), orders: r.list(n || r.int(1, 4), () => [r.int(0, many - 1), r.int(0, many - 1)]) }
  },
  worst: (n) => ({ cells: Array.from({ length: n }, (_, i) => i * 7), orders: Array.from({ length: n }, (_, i) => [i, n - 1 - i]) }),
  approaches: [{ code: { js: `
function swapPlaces(cells, orders) {
  for (const [a, b] of orders) {
    if (a !== b) {                 //@ same
      cells[a] ^= cells[b];        //@ note
      cells[b] ^= cells[a];        //@ second
      cells[a] ^= cells[b];        //@ third
    }
  }
  return cells;                    //@ end
}
` } }],
}
