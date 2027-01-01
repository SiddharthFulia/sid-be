// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ring = (p) => { let x = 10 % p, k = 1; while (x > 1) { x = (x * 10) % p; k++ } return x === 1 ? k : 0 }
const isPrime = (p) => { for (let d = 2; d * d <= p; d++) if (p % d === 0) return false; return p > 1 }
const longRing = (n) => { for (let p = Math.max(7, n); p > 7; p--) if (isPrime(p) && ring(p) === p - 1) return p; return 7 }
export default {
  level: 'hard',
  sections: ['number-theory', 'graph-search'],
  call: {
    name: 'fewestBeads',
    takes: { m: { type: 'int', label: 'Number m', min: 2, max: 100000, most: 19 } },
    gives: 'int',
  },
  examples: [
    { in: { m: 7 }, out: 2, why: 'The frame shows 1,001, which is 143 times 7. With one bead it can only show 1, 10, 100 and so on, and 7 divides none of them.' },
    { in: { m: 18 }, out: 9, why: 'The number 18 itself needs nine beads, and no multiple of it gets by with fewer.' },
    { in: { m: 16 }, out: 1, why: 'The number 10,000 is 625 times 16, and it needs a single bead.' },
  ],
  hidden: [
    { name: 'The smallest m', in: { m: 2 }, breaks: 'Counting the beads of m itself. The 2 needs two of them, but the 10 is a multiple, too, and needs one.', catches: ['Counts the beads of m itself'] },
    { name: 'Nine for every multiple', in: { m: 9 }, breaks: 'Waiting for a shift that leads somewhere. For 9 a shift never changes the remainder, and only new beads lead on.' },
    { name: 'Shifting costs nothing', in: { m: 125 }, breaks: 'Paying for each shift as for a bead. The number 1,000 needs one bead, not four.', catches: ['Pays for each shift'] },
    { name: 'A hundred trillion and one', in: { m: 29 }, breaks: 'Looking through the first multiples only. The best one is 100,000,000,000,001, far behind the first thousand.', catches: ['Looks through the first 1,000 multiples'] },
    { name: 'Fewer moves, but more beads', in: { m: 28 }, breaks: 'Searching by the number of moves. It finds 2,100 first, with three beads. But 100,100 needs only two.', catches: ['Puts shifts at the back of the line'] },
    { name: 'Found again with fewer beads', in: { m: 23 }, breaks: 'Keeping the first count for each remainder. Some are reached with a new bead first and later, over free shifts, with fewer.', catches: ['Keeps the first count for each remainder'] },
    { name: 'A long row of zeros', in: { m: 47 }, breaks: 'Stopping after a few rounds. The best number is a 1, then 22 zeros, and a 1.', catches: ['Stops after five rounds'] },
    { name: 'Nine in two rows', in: { m: 99 }, breaks: 'Paying for the shift between the two rows. Each multiple of 99 needs 18 beads, not 19.', catches: ['Pays for each shift'] },
    { name: 'Largest size, one bead', size: 100000, make: (r, n) => ({ m: Math.max(10, 10 ** (String(n).length - 1)) }), want: () => 1, breaks: 'Paying for each shift as for a bead. It takes five of them from 1 to 100,000.', catches: ['Pays for each shift'] },
    { name: 'Largest size, nine in each row', size: 100000, make: (r, n) => ({ m: Math.max(9, 10 ** (String(n).length - 1) - 1) }), want: ({ m }) => 9 * String(m).length, breaks: 'Paying for the shifts. No multiple of 99,999 needs fewer than 45 beads, and nearly all remainders are visited before.', catches: ['Pays for each shift'] },
    { name: 'Largest size, a ring of zeros', size: 100000, make: (r, n) => ({ m: longRing(n) }), want: () => 2, breaks: 'Going over all remainders in rounds. The zeros lead through 99,988 remainders one after the other, and a round follows them for a few steps only.', catches: ['rounds', 'Looks through the first 1,000 multiples'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Following a single way with all shifts first. It wanders through many remainders and collects beads on the way.', catches: ['Follows a single way'] },
  ],
  random: (r, n) => ({ m: n ? r.int(Math.max(2, n - (n >> 3)), n) : r.int(2, 19) }),
  worst: (n) => ({ m: longRing(n) }),
  approaches: [{ code: { js: `
function fewestBeads(m) {
  const beads = Array(m).fill(Infinity);             //@ begin
  beads[1] = 1;                                      //@ begin
  // Begins in the middle, with room for the front on its left and for the back on its right
  const line = new Int32Array(4 * m + 2);
  let front = 2 * m, back = 2 * m;
  line[back++] = 1;                                  //@ begin
  while (front < back) {
    const r = line[front++];                         //@ take
    if (r === 0) return beads[0];                    //@ end
    const up = (r * 10) % m, more = (r + 1) % m;     //@ look
    if (beads[r] < beads[up]) {
      beads[up] = beads[r];                          //@ free
      line[--front] = up;                            //@ free
    }
    if (beads[r] + 1 < beads[more]) {
      beads[more] = beads[r] + 1;                    //@ paid
      line[back++] = more;                           //@ paid
    }
  }
}
` } }],
}
