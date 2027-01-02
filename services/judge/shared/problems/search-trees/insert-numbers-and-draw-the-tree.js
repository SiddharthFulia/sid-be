// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['binary-trees'],
  call: {
    name: 'countLines',
    takes: { numbers: { type: 'int[]', label: 'Numbers, in the order called', min: 1, max: 1000000, least: 1, upTo: 1000, most: 12 } },
    gives: 'int',
  },
  examples: [
    { in: { numbers: [44, 17, 62, 25, 80, 31, 17] }, out: 4, why: '17 and 62 stand in the second line, 25 and 80 in the third. 31 goes past 44, 17 and 25 into the fourth. The second 17 is on the board already.' },
    { in: { numbers: [90, 70, 50, 30] }, out: 4, why: 'Each number is smaller than all before it. So each goes to the left again and again and needs a line of its own.' },
    { in: { numbers: [6, 6, 6] }, out: 1, why: 'Only the first 6 is written. It stands alone in the top line.' },
  ],
  hidden: [
    { name: 'A single number', in: { numbers: [500] }, breaks: 'Giving 0 because nobody has to step down. The number itself takes one line.' },
    { name: 'The same number in between', in: { numbers: [5, 8, 5, 5] }, breaks: 'Writing an equal number once more. Both later fives meet the 5 at the top.', catches: ['Writes equal numbers on the right'] },
    { name: 'An equal number far below', in: { numbers: [20, 10, 15, 12, 12] }, breaks: 'Looking for equal numbers only at the top. 12 is met in the fourth line.', catches: ['Writes equal numbers on the right'] },
    { name: 'A full tree', in: { numbers: [40, 20, 60, 10, 30, 50, 70] }, breaks: 'Giving each number a line of its own. Seven numbers fit into three lines.', catches: ['Counts the steps down instead of the lines', 'Sorts the numbers first', 'Goes on to the same side as at the top'] },
    { name: 'The last one stands high up', in: { numbers: [30, 10, 20, 25, 90] }, breaks: 'Taking the line of the last number. 90 stands in the second line, but 25 is in the fourth.', catches: ['Takes the line of the last number'] },
    { name: 'To and fro', in: { numbers: [1, 100, 2, 99, 3, 98] }, breaks: 'Expecting a chain to go to one side only. Here each number turns to the other side.', catches: ['Thinks that the lines fill up one by one', 'Counts the steps down instead of the lines'] },
    { name: 'The long way is on the right', in: { numbers: [10, 5, 50, 40, 45, 42] }, breaks: 'Following the left side only. The chain 50, 40, 45, 42 hangs on the right of 10.', catches: ['Thinks that the lines fill up one by one'] },
    { name: 'Smallest and largest', in: { numbers: [1000000, 1, 999999, 2, 1000000] }, breaks: 'Mistakes at the ends of the range. 1,000,000 is at the top and comes once more at the end.' },
    { name: 'Largest size, by chance', size: 1000, make: 'random', breaks: 'Thinking that 1,000 numbers need ten lines. By chance the tree gets about twice as high.', catches: ['Thinks that the lines fill up one by one'] },
    { name: 'Largest size, sorted', size: 1000, make: 'worst', breaks: 'A function that calls itself for each line. Sorted numbers make one chain of 1,000, too deep for some languages.', catches: ['Thinks that the lines fill up one by one'] },
    { name: 'Largest size, many equal ones', size: 1000, make: (r, n) => ({ numbers: r.list(n, () => r.int(1, 1 + (n >> 4))) }), breaks: 'Writing equal numbers again and again. There are only about 60 different ones among the 1,000.', catches: ['Writes equal numbers on the right'] },
  ],
  random: (r, n) => ({ numbers: n === undefined ? r.ints(r.int(1, 9), 1, r.pick([6, 12, 30])) : r.ints(n, 1, n > 99 ? 1000000 : 99) }),
  worst: (n) => ({ numbers: range(1, n + 1) }),
  approaches: [{ code: { js: `
function countLines(numbers) {
  const top = numbers[0];                    //@ begin
  const left = new Map(), right = new Map(); //@ begin
  let lines = 1;                             //@ begin
  for (const number of numbers.slice(1)) {
    let node = top, line = 1;                //@ take
    while (node !== number) {
      if (number < node) {
        if (!left.has(node)) left.set(node, number);   //@ left
        node = left.get(node);               //@ left
      } else {
        if (!right.has(node)) right.set(node, number);   //@ right
        node = right.get(node);              //@ right
      }
      line++;
    }
    lines = Math.max(lines, line);           //@ most
  }
  return lines;                              //@ done
}
` } }],
}
