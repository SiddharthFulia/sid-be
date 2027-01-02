// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['dp-advanced', 'binary-search'],
  call: {
    name: 'lowestCost',
    takes: {
      widths: { type: 'int[]', label: 'Widths of the pieces', min: 1, max: 1000, least: 1, upTo: 120000, most: 8 },
      room: { type: 'int', label: 'Width of a full line', min: 1, max: 100000, most: 30 },
    },
    gives: 'long',
  },
  examples: [
    { in: { widths: [2, 3, 3, 2, 6, 4, 7], room: 10 }, out: 17, why: 'The lines hold 2 + 3 + 3, then 2 + 6, then 4 + 7. They are 2 too narrow, 2 too narrow and 1 too wide. That costs 8 + 8 + 1.' },
    { in: { widths: [9, 3], room: 5 }, out: 72, why: 'The first piece alone is 4 too wide and costs 64. The second one is 2 too narrow and costs 8. On one line both would be 7 too wide, which costs 343.' },
    { in: { widths: [4, 1, 2], room: 8 }, out: 1, why: 'All three on one line take 7. That is the last line, and it pays for its missing 1 as well.' },
  ],
  hidden: [
    { name: 'One narrow piece, a wide line', in: { widths: [1], room: 100000 }, breaks: 'Cubes in 32 bits. This line is 99,999 too narrow, and the cube of that has 15 digits.', catches: ['Cubes in 32 bits', 'Lets the last line go free'] },
    { name: 'A little too wide', in: { widths: [5, 3, 4], room: 11 }, breaks: 'Never hanging more than fits. All three are 1 too wide and cost 1. Without the last one the line is 3 too narrow, and the last one hangs alone.', catches: ['Never hangs more than fits', 'Keeps the sign of the cube'] },
    { name: 'Less now, better later', in: { widths: [8, 4, 4], room: 11 }, breaks: 'Making the first line as full as possible. 8 + 4 is only 1 too wide, but then a 4 hangs alone. The 8 alone and both 4s together cost 27 + 27.', catches: ['Fills each line as well as it can'] },
    { name: 'The last line counts', in: { widths: [6, 5, 2], room: 11 }, breaks: 'Forgetting the last line. 6 + 5 is exactly full, but the 2 alone would cost 729. All three together cost 8.', catches: ['Lets the last line go free', 'Fills each line as well as it can'] },
    { name: 'Worse first, then better', in: { widths: [3, 4, 3, 2], room: 8 }, breaks: 'Moving the beginning on only while the next one is at least as good. The one behind the next may still be better.', catches: ['Moves the beginning on while that helps'] },
    { name: 'Wider than a line', in: { widths: [7, 12, 9], room: 1 }, breaks: 'Expecting that each piece fits. Here none does, and each hangs on a line of its own.', catches: ['Keeps the sign of the cube'] },
    { name: 'By chance, three thousand pieces', size: 3000, make: (r, n) => ({ widths: r.ints(n, 1, 1000), room: 2600 }), breaks: 'Filling each line as well as possible. A little less here leaves room for a wide piece there.', catches: ['Fills each line as well as it can'] },
    { name: 'Largest size, by chance', size: 120000, make: 'random', breaks: 'Trying every beginning for every end. That makes 7.2 billion pairs.', catches: ['every-beginning'] },
    { name: 'Largest size, narrow pieces, wide lines', size: 120000, make: (r, n) => ({ widths: r.ints(n, 1, 2), room: 100000 }), breaks: 'Looking back only as long as the line is not far too wide. Here more than 60,000 pieces fit on a line, so that saves next to nothing.', catches: ['every-beginning'] },
    { name: 'Largest size, all as wide as possible', size: 120000, make: (r, n) => ({ widths: Array(n).fill(1000), room: 1500 }), want: ({ widths }) => Math.ceil(widths.length / 2) * 125000000, breaks: 'Cubes in 64 bits. All pieces but one on a single line would be 120 million wide, and the cube of that comes out as some small or negative number.', catches: ['every-beginning'] },
    { name: 'Largest size, every line exactly full', size: 120000, make: (r, n) => ({ widths: Array(n).fill(1), room: Math.max(1, Math.floor(n / 120)) }), want: () => 0, breaks: 'Two beginnings that cost the same, again and again. If a tie is broken one way here and another way there, the stretches get out of order.', catches: ['every-beginning'] },
    { name: 'Largest size, wider and wider', size: 120000, make: (r, n) => ({ widths: range(0, n).map((i) => 1 + Math.floor((i * 999) / Math.max(1, n - 1))), room: 50000 }), breaks: 'A fixed number of pieces for a line. At first it holds thousands of them, in the end only fifty.', catches: ['every-beginning'] },
  ],
  random: (r, n) => (n ? { widths: r.ints(n, 1, 1000), room: 100000 } : { widths: r.ints(r.int(1, 8), 1, r.pick([4, 9])), room: r.int(1, 16) }),
  worst: (n) => ({ widths: range(0, n).map((i) => 1 + (i * 7919) % 1000), room: 100000 }),
  approaches: [{ code: { js: `
function lowestCost(widths, room) {
  const n = widths.length;
  const total = [0];                     // width of the first 0, 1, 2 ... pieces
  for (const w of widths) total.push(total[total.length - 1] + w);
  const best = new Array(n + 1).fill(0);
  function cost(j, i) {                  // the last line has j pieces in front and ends with i
    const d = Math.abs(total[i] - total[j] - room);
    return best[j] + d * d * d;
  }

  const starts = [0], since = [1];       //@ begin
  let front = 0;                         //@ begin
  for (let i = 1; i <= n; i++) {
    if (front + 1 < starts.length && since[front + 1] === i) front++;  //@ front
    best[i] = cost(starts[front], i);    //@ cost
    since[front] = i + 1;                // what is left of this stretch
    // Never the best one?
    if (i === n || cost(i, n) > cost(starts.at(-1), n)) continue;
    while (starts.length > front
      && cost(i, since.at(-1)) <= cost(starts.at(-1), since.at(-1))) {
      starts.pop();                      //@ pop
      since.pop();                       //@ pop
    }
    if (starts.length === front) {
      since.push(i + 1);                 //@ alone
    } else {                             // where does i get better than the last one?
      let low = since.at(-1), high = n;  //@ search
      const last = starts.at(-1);        //@ search
      while (low < high) {
        const mid = (low + high) >> 1;
        if (cost(i, mid) <= cost(last, mid)) high = mid;
        else low = mid + 1;
      }
      since.push(low);                   //@ search
    }
    starts.push(i);
  }
  return best[n];                        //@ done
}
` } }],
}
