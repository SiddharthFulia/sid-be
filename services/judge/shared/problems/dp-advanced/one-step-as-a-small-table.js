// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['matrices', 'number-theory'],
  call: {
    name: 'afterTurns',
    takes: {
      table: { type: 'int[][]', label: 'What one turn does', min: -1000, max: 1000, least: 2, upTo: 2, most: 2 },
      start: { type: 'int[]', label: 'Left and right at the start', min: -1000, max: 1000, least: 2, upTo: 2, most: 2 },
      turns: { type: 'int', label: 'Turns', min: 0, max: 1000, most: 12 },
    },
    gives: 'int[]',
    valid: ({ table }) => (table.every((row) => row.length === 2) ? undefined : 'Each row of the table needs two numbers.'),
  },
  examples: [
    { in: { table: [[2, 1], [1, 3]], start: [1, 4], turns: 3 }, out: [95, 160], why: 'One turn: 2 · 1 + 1 · 4 = 6 on the left and 1 · 1 + 3 · 4 = 13 on the right. The next turns make 25 and 45, and then 95 and 160.' },
    { in: { table: [[0, 1], [1, 1]], start: [0, 1], turns: 6 }, out: [8, 13], why: 'The left window takes over the right number, and the right one shows the sum of both: 1 1, 1 2, 2 3, 3 5, 5 8, 8 13.' },
    { in: { table: [[1, -1], [0, 1]], start: [2, 5], turns: 1 }, out: [1000000, 5], why: '2 − 5 is −3. The remainder from 0 up is 1,000,003 − 3 = 1,000,000.' },
    { in: { table: [[4, 7], [9, 2]], start: [6, -1], turns: 0 }, out: [6, 1000002], why: 'Nobody turns the crank. Only the −1 has to be written as a remainder.' },
  ],
  hidden: [
    { name: 'Left and right change places', in: { table: [[0, 1], [1, 0]], start: [3, 8], turns: 5 }, breaks: 'Writing down the new left number first and using it for the right one. Then one of the two numbers is lost.', catches: ['Uses the new left number for the right one'] },
    { name: 'Only the corner', in: { table: [[1, 5], [0, 1]], start: [0, 1], turns: 4 }, breaks: 'Reading the table by columns. The 5 belongs to the left window, and the right one never changes.', catches: ['Reads columns instead of rows', 'Puts the pair in the wrong order'] },
    { name: 'Two minus signs', in: { table: [[-1, 0], [0, -2]], start: [1, 1], turns: 3 }, breaks: 'A remainder with a minus. −1 and −8 have to come out as 1,000,002 and 999,995.', catches: ['Leaves a minus in front of the remainder', 'Adds the table up instead of multiplying'] },
    { name: 'Everything becomes 0', in: { table: [[0, 0], [0, 0]], start: [7, -7], turns: 2 }, breaks: 'A table of zeros is not one that changes nothing. After the first turn both windows show 0.' },
    { name: 'No turn at all', in: { table: [[3, 1], [4, 1]], start: [-5, 9], turns: 0 }, breaks: 'Turning at least once. And the −5 has to become a remainder although nothing is worked out.', catches: ['Leaves a minus in front of the remainder'] },
    { name: 'A hundred turns with small numbers', in: { table: [[1, 1], [1, 0]], start: [1, 0], turns: 100 }, breaks: 'Taking the remainder only at the end. The number has 21 digits by then, and most variables hold fewer.', catches: ['Takes the remainder only at the end'] },
    { name: 'Most turns, largest numbers', in: { table: [[1000, 999], [998, 1000]], start: [1000, 1000], turns: 1000 }, breaks: 'Products of two remainders in 32 bits, and numbers with thousands of digits.', catches: ['Takes the remainder only at the end', 'Reads columns instead of rows'] },
    { name: 'Most turns, up and down', in: { table: [[-1000, 7], [-3, 1000]], start: [-1000, 999], turns: 999 }, breaks: 'A minus that comes and goes. The remainder has to be brought above 0 at the end at the latest.', catches: ['Takes the remainder only at the end', 'Leaves a minus in front of the remainder'] },
  ],
  random: (r, n) => ({ table: [r.ints(2, n ? -1000 : -4, n ? 1000 : 9), r.ints(2, n ? -1000 : -4, n ? 1000 : 9)], start: r.ints(2, n ? -1000 : -5, n ? 1000 : 9), turns: n ? Math.min(1000, n) : r.int(0, 7) }),
  worst: (n) => ({ table: [[1000, 999], [998, 1000]], start: [1000, 1000], turns: Math.min(1000, n) }),
  approaches: [{ code: { js: `
function afterTurns(table, start, turns) {
  const m = 1000003, whole = (x) => ((x % m) + m) % m;
  let [a, b, c, d] = table.flat().map(whole);
  let [left, right] = start.map(whole);        //@ start
  while (turns) {
    if (turns % 2 === 1) {
      [left, right] = [(a * left + b * right) % m, (c * left + d * right) % m];   //@ odd
    }
    const [top, low] = [(a * b + b * d) % m, (c * a + d * c) % m];
    [a, b, c, d] = [(a * a + b * c) % m, top, low, (c * b + d * d) % m];   //@ double
    turns = Math.floor(turns / 2);
  }
  return [left, right];                        //@ end
}
` } }],
}
