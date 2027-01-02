// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['heaps'],
  call: {
    name: 'joinsUntilRising',
    takes: { lines: { type: 'int[]', label: 'Cents on each line', min: -1000000000, max: 1000000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { lines: [4, 5, 8, -2, 6, 8, 10] }, out: 4, why: '-2 and 6 become 4, then 4 and 5 become 9. In 9, 8, 4, 8, 10 two pairs have the sum 12, and the upper one is taken: 9, 12, 8, 10. Now 8 and 10 become 18, and 9, 12, 18 never falls.' },
    { in: { lines: [-6, -6, 0, 9] }, out: 0, why: 'Two equal lines are fine. Only a smaller one below a larger one has to be mended.' },
    { in: { lines: [12, 4, 6] }, out: 2, why: 'Joining 4 and 6 gives 12, 10, and that still falls. One more join leaves a single line with 22.' },
  ],
  hidden: [
    { name: 'A single line', in: { lines: [-7] }, breaks: 'Asking for the smallest pair when there is none. One line cannot fall.' },
    { name: 'All lines alike', in: { lines: [3, 3, 3, 3] }, breaks: 'Joining equal neighbours. A line has to be smaller than the one before it, equal is not smaller.', catches: ['Takes equal neighbours for a fall'] },
    { name: 'Equal after one join', in: { lines: [5, 2, 3, 9] }, breaks: 'Going on although nothing falls. 2 and 3 become 5, and 5, 5, 9 is in order.', catches: ['Takes equal neighbours for a fall', 'Counts only the fall inside the pair'] },
    { name: 'The smallest pair does not fall', in: { lines: [3, 4, 9, 8] }, breaks: 'Joining the two that are out of order, here 9 and 8. The pair with the smallest sum is 3 and 4, and it comes first.', catches: ['Joins the smallest pair that falls'] },
    { name: 'Three pairs with one sum', in: { lines: [2, 1, 3, 2, 1, 2, 2, 2] }, breaks: 'Taking a lower one of several pairs with the same sum. Three pairs have the sum 3, and the one at the very top goes first.', catches: ['Takes the last of several smallest pairs', 'Compares only the sums in the heap'] },
    { name: 'Equal sums after a join', in: { lines: [4, 2, 3, 3, 3, 3, 3, 3] }, breaks: 'A heap that compares only the sums and gives equal ones in any order. After the first join four pairs have the sum 6.', catches: ['Takes the last of several smallest pairs', 'Compares only the sums in the heap'] },
    { name: 'Both lines still there, one has grown', in: { lines: [7, 4, 2, 5] }, breaks: 'An old sum in the heap. 7 and 4 had the sum 11, but the 4 is a 6 by then, and the pair below really has 11.', catches: ['Uses old sums as long as the line is there'] },
    { name: 'A new fall above the join', in: { lines: [2, 6, 8, -5] }, breaks: 'Counting only the fall between the two joined lines. 8 and -5 become 3, and now the 6 above is larger.', catches: ['Counts only the fall inside the pair'] },
    { name: 'Zeros in between', in: { lines: [7, 0, 0, -3, 0, 2] }, breaks: 'Believing that a join always makes a line larger. With zeros and negative numbers the sum can stay the same or sink.', catches: ['Counts only the fall inside the pair'] },
    { name: 'Sums beyond 32 bits', in: { lines: [700000000, 800000000, 500000000, 900000000, 300000000, 300000000] }, breaks: 'Sums in 32 bits. Three of these lines make more than 2,147,483,647, which turns negative and seems to be the smallest.', catches: ['Adds in 32 bits'] },
    { name: 'Largest size, only the last line falls', size: 100000, make: 'worst', want: ({ lines }) => lines.length - 2, breaks: 'Walking along the whole book before each join. The joins all happen at the front, and the only fall is at the very end.', catches: ['play-it'] },
    { name: 'Largest size, down to one line', size: 100000, make: (r, n) => ({ lines: [1000000000, ...r.ints(n - 1, 1, 9999)] }), want: ({ lines }) => lines.length - 1, breaks: 'Searching the smallest pair anew each time. 99,999 joins are needed, because the first line is larger than all others together.', catches: ['play-it'] },
    { name: 'Largest size, half of the joins', size: 100000, make: (r, n) => ({ lines: range(0, n).map((i) => 600000000 + (i >> 1) * Math.floor(250000000 / (n >> 1)) + (i % 2 ? -1 : 1) * r.int(1, 1000)) }), want: ({ lines }) => lines.length / 2, breaks: 'Going on for as long as the heap holds anything. Here each line is joined once with its partner, and then the book is in order.', catches: ['play-it', 'Adds in 32 bits', 'Joins the smallest pair that falls'] },
    { name: 'Largest size, falling all the way', size: 100000, make: (r, n) => ({ lines: range(0, n).map((i) => 1000000000 - i * 9) }), breaks: 'Sums in 32 bits. Two lines already make nearly 2 billion, and the book is joined into ever larger blocks from the end.', catches: ['play-it', 'Adds in 32 bits'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Searching the smallest pair anew for each join. Large plus and minus are mixed, and nearly all lines are joined in the end.', catches: ['play-it'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ lines: r.ints(n, n > 8 ? -1000000000 : r.pick([-5, 0, 1]), n > 8 ? 1000000000 : 9) }),
  worst: (n) => ({ lines: [-1000000000, ...Array(Math.max(0, n - 3)).fill(1), 3, 2].slice(0, Math.max(n, 3)) }),
  approaches: [{ code: { js: `
function joinsUntilRising(lines) {
  const n = lines.length, value = [...lines], pair = Array(n).fill(null);
  const before = lines.map((_, a) => a - 1), after = lines.map((_, a) => a + 1);
  const tickets = [];
  const first = (x, y) => x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]);
  function push(ticket) {
    let i = tickets.push(ticket) - 1;
    for (let up = (i - 1) >> 1; i > 0 && first(ticket, tickets[up]); up = (i - 1) >> 1) {
      tickets[i] = tickets[up];
      i = up;
    }
    tickets[i] = ticket;
  }
  function pop() {
    const top = tickets[0], ticket = tickets.pop();
    if (tickets.length === 0) return top;
    let i = 0;
    for (let c = 1; c < tickets.length; c = 2 * i + 1) {
      if (c + 1 < tickets.length && first(tickets[c + 1], tickets[c])) c++;
      if (!first(tickets[c], ticket)) break;
      tickets[i] = tickets[c];
      i = c;
    }
    tickets[i] = ticket;
    return top;
  }
  const fall = (a, b) => (a >= 0 && b < n && value[a] > value[b] ? 1 : 0);
  function write(a) {
    pair[a] = null;
    if (after[a] < n) {
      pair[a] = value[a] + value[after[a]];                      //@ ticket
      push([pair[a], a]);                                        //@ ticket
    }
  }

  let falls = 0, joins = 0;
  for (let a = 0; a + 1 < n; a++) {
    write(a);                                                    //@ begin
    falls += fall(a, a + 1);                                     //@ begin
  }
  while (falls > 0) {
    const [total, a] = pop();                                    //@ take
    if (pair[a] !== total) continue;                             //@ old
    const p = before[a], b = after[a], q = after[b];
    falls -= fall(p, a) + fall(a, b) + fall(b, q);               //@ uncount
    value[a] = total;                                            //@ join
    after[a] = q;                                                //@ join
    if (q < n) before[q] = a;
    pair[b] = null;                                              //@ join
    falls += fall(p, a) + fall(a, q);                            //@ count
    joins++;                                                     //@ count
    write(a);
    if (p >= 0) write(p);
  }
  return joins;                                                  //@ end
}
` } }],
}
