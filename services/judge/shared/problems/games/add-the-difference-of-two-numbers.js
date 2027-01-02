// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const some = (r, n, most) => { const all = new Set(); while (all.size < n) all.add(r.int(1, most)); return [...all] }
const top = (numbers) => numbers.reduce((a, b) => (a > b ? a : b), 0)
export default {
  level: 'medium',
  sections: ['numbers'],
  call: {
    name: 'firstWins',
    takes: { numbers: { type: 'int[]', label: 'Numbers on the board', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 6 } },
    gives: 'bool',
    valid: ({ numbers }) => (new Set(numbers).size === numbers.length ? undefined : 'Every number may stand on the board only once.'),
  },
  examples: [
    { in: { numbers: [4, 10] }, out: true, why: 'The first child has to write 6. Then the second writes 6 − 4 = 2, and with that the first can write 10 − 2 = 8. Now every difference is there, and the second child is stuck.' },
    { in: { numbers: [6, 9, 15] }, out: false, why: 'Only 3 and 12 can ever be added. The first child writes one of them, sooner or later the second child writes the other, and the first one is stuck.' },
    { in: { numbers: [7] }, out: false, why: 'There are no two numbers to pick, so the first child cannot even begin.' },
  ],
  hidden: [
    { name: 'The smallest board', in: { numbers: [1] }, breaks: 'Counting the numbers that stand there at the end. There is one, but nobody has written it.', catches: ['Forgets that some numbers stand there at the start'] },
    { name: 'Nothing left to write', in: { numbers: [4, 12, 8] }, breaks: 'The same with three numbers: each difference is there from the beginning, so the first child is stuck at once.', catches: ['Forgets that some numbers stand there at the start', 'Thinks that every smaller number appears'] },
    { name: 'The smallest number is no step', in: { numbers: [15, 6] }, breaks: 'Walking in steps of the smallest number. From 15 and 6 one gets down to 3: 15 − 6 = 9, and 9 − 6 = 3.', catches: ['Takes the smallest number as the step'] },
    { name: 'New numbers make new numbers', in: { numbers: [8, 1] }, breaks: 'Counting only the differences of the numbers from the start. Here 7 is one, but 7 brings 6, and 6 brings 5.', catches: ['Counts only the differences of the start'] },
    { name: 'Everything is divisible by 6', in: { numbers: [12, 18] }, breaks: 'Believing that all numbers below the largest one appear in the end. On this board nothing but multiples of 6 can.', catches: ['Thinks that every smaller number appears'] },
    { name: 'The third number changes the step', in: { numbers: [6, 18, 9] }, breaks: 'Taking the common divisor of the first two numbers only. 6 and 18 share the 6, but together with 9 only the 3 is left.' },
    { name: 'A board of medium size', size: 1500, make: (r, n) => ({ numbers: [n, n - 1, ...some(r, n >> 2, n - 2)] }), breaks: 'Counting what stands there at the end, this time with several hundred numbers that nobody had to write.', catches: ['Forgets that some numbers stand there at the start'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => { const list = some(r, n - 1, 999999998); return { numbers: [...list.filter((x) => x !== 500 && x !== 501), 500, 501].slice(-n) } }, want: ({ numbers }) => (top(numbers) - numbers.length) % 2 === 1, breaks: 'Writing the differences down one by one. Nearly a billion of them would have to go onto the board.', catches: ['write-them-all'] },
    { name: 'Largest size, without a gap', size: 100000, make: (r, n) => ({ numbers: r.shuffle(Array.from({ length: n }, (_, i) => 2 * i + 2)) }), want: () => false, breaks: 'Looking at all 5 billion pairs, only to find that no difference is new.', catches: ['write-them-all'] },
    { name: 'Two numbers far apart', size: 1000000000, make: (r, n) => ({ numbers: [n, 7] }), want: ({ numbers: [a] }) => (a - 2) % 2 === 1, breaks: 'A list with room for each number that will be written. Here it would need a billion places.', catches: ['write-them-all'] },
    { name: 'A long way to the divisor', size: 701408733, make: (r, n) => ({ numbers: n === 701408733 ? [433494437, n] : [n, n - 1] }), want: () => true, breaks: 'Taking the difference of the two numbers for their common divisor. Here only 1 divides both.', catches: ['write-them-all'] },
  ],
  random: (r, n = r.int(1, 6)) => { const step = r.pick([1, 1, 2, 3, 5]); return { numbers: some(r, n, n > 6 ? Math.floor(1e9 / step) : 9).map((x) => x * step) } },
  worst: (n) => ({ numbers: Array.from({ length: n }, (_, i) => i + 1) }),
  approaches: [{ code: { js: `
function firstWins(numbers) {
  let step = 0, largest = 0;                            //@ begin
  for (let x of numbers) {
    largest = Math.max(largest, x);                     //@ look
    while (x) [step, x] = [x, step % x];                //@ look
  }
  const written = largest / step - numbers.length;      //@ count
  return written % 2 === 1;                             //@ end
}
` } }],
}
