// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['stacks-and-queues', 'dp-grids'],
  call: {
    name: 'cheapestWelds',
    takes: { pipes: { type: 'int[]', label: 'Widths of the pipes', min: 1, max: 1000, least: 1, upTo: 50000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { pipes: [7, 3, 2, 6, 5] }, out: 96, why: 'Weld 3 and 2 for 6, then the 6 to this piece for 3 × 6 = 18, then the 5 for 6 × 5 = 30, and the 7 last for 7 × 6 = 42. That makes 96.' },
    { in: { pipes: [4, 4, 4] }, out: 32, why: 'Two welds, and each has a 4 as the widest pipe on both sides: 16 + 16.' },
    { in: { pipes: [8] }, out: 0, why: 'One pipe is one line already.' },
  ],
  hidden: [
    { name: 'Two pipes, the wider one first', in: { pipes: [8, 6] }, breaks: 'Paying only when a wider pipe comes. Nothing follows the 6, and the weld with the 8 is still due.', catches: ['Forgets the pipes that are left on the stack'] },
    { name: 'A narrow one beside a wide one', in: { pipes: [9, 1, 4] }, breaks: 'Welding the narrowest pipe to its left neighbour without a look to the right. 1 × 4 is cheaper than 9 × 1.', catches: ['Welds the narrowest pipe to its left neighbour'] },
    { name: 'Two narrow twins', in: { pipes: [6, 2, 2, 6] }, breaks: 'Dropping a pipe of the same width for free. The weld between the twins costs 4 as well.', catches: ['Takes a twin off for free'] },
    { name: 'Each pipe narrower than the one before', in: { pipes: [9, 7, 4, 2] }, breaks: 'Leaving pipes on the stack at the end. Here all four still lie there.', catches: ['Forgets the pipes that are left on the stack'] },
    { name: 'Each pipe wider than the one before', in: { pipes: [2, 3, 5, 8] }, breaks: 'Welding in two halves. 2 and 3 first is right, but then the 5 has to come before the 8.', catches: ['Halves the row again and again'] },
    { name: 'The widest at both ends', in: { pipes: [8, 3, 5, 8] }, breaks: 'Going from left to right in one line. The 8 would take part in every weld.', catches: ['Welds from left to right'] },
    { name: 'The widest one hides in the middle', in: { pipes: [2, 9, 3, 1, 8] }, breaks: 'Multiplying the two pipes that touch. Between a piece with the 9 and one with the 8 a 3 and a 1 may meet.', catches: ['Multiplies the two pipes that touch'] },
    { name: 'A valley', in: { pipes: [9, 6, 1, 3, 7] }, breaks: 'Comparing a pipe only with the one that comes, and not with the one below it on the stack.', catches: ['Pays with the new pipe and never looks below'] },
    { name: 'A hundred and twenty pipes', size: 120, make: (r, n) => ({ pipes: r.ints(n, 1, 1000) }), breaks: 'Trying each last weld without writing anything down. The same stretches come up again and again.' },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'A table with one entry for each stretch. 50,000 pipes have 1.25 billion stretches.', catches: ['each-stretch'] },
    { name: 'Largest size, all as wide as can be', size: 50000, make: (r, n) => ({ pipes: Array(n).fill(1000) }), breaks: 'Adding up in 32 bits. 49,999 welds for a million each make almost 50 billion.', catches: ['each-stretch', 'Keeps the total in 32 bits'] },
    { name: 'Largest size, narrower and narrower', size: 50000, make: (r, n) => ({ pipes: r.ints(n, 1, 1000).sort((a, b) => b - a) }), breaks: 'A function that calls itself once per pipe. The whole row waits until the end.', catches: ['each-stretch'] },
    { name: 'Largest size, a long zigzag', size: 50000, make: (r, n) => ({ pipes: range(0, n).map((i) => (i % 2 ? r.int(1, 20) : Math.max(21, 1000 - Math.floor((i * 979) / n)))) }), breaks: 'Looking for the next wider pipe by walking along the row each time.', catches: ['each-stretch'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ pipes: r.ints(n, 1, n > 8 ? 1000 : 9) }),
  worst: (n) => ({ pipes: range(0, n).map((i) => 1 + ((i * 617) % 1000)) }),
  approaches: [{ code: { js: `
function cheapestWelds(pipes) {
  let total = 0;                                                //@ begin
  const stack = [Infinity];                                     //@ begin
  for (const width of pipes) {
    while (stack[stack.length - 1] <= width) {
      const narrow = stack.pop();                               //@ weld
      total += narrow * Math.min(stack[stack.length - 1], width);   //@ weld
    }
    stack.push(width);                                          //@ push
  }
  while (stack.length > 2) {
    const narrow = stack.pop();                                 //@ rest
    total += narrow * stack[stack.length - 1];                  //@ rest
  }
  return total;                                                 //@ end
}
` } }],
}
