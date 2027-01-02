// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const fib = (n) => { const all = [1, 1]; while (all.length < n) all.push(all.at(-1) + all.at(-2)); return all.slice(0, n) }
const floorsFor = (n) => Math.max(1, Math.ceil(Math.log2(n)))
export default {
  level: 'very hard',
  sections: ['heaps', 'binary-trees'],
  call: {
    name: 'fewestBits',
    takes: {
      counts: { type: 'int[]', label: 'How often each letter occurs', min: 1, max: 1000000, least: 1, upTo: 50000, most: 6 },
      longest: { type: 'int', label: 'Most bits in a code', min: 1, max: 30, most: 5 },
    },
    gives: 'long',
  },
  examples: [
    { in: { counts: [6, 1, 10, 2, 5], longest: 3 }, out: 51, why: 'Two bits for the letters that occur 10, 6 and 5 times, three for the other two: 42 + 9. Without the limit 49 bits would do, but the two rarest letters would need 4 bits each.' },
    { in: { counts: [4, 4, 4, 4, 4], longest: 2 }, out: -1, why: 'Two bits give only four different codes, and there are five letters.' },
    { in: { counts: [9], longest: 4 }, out: 9, why: 'A single letter needs a bit as well, or nobody could count how often it occurs.' },
  ],
  hidden: [
    { name: 'Only one letter', in: { counts: [1000000], longest: 1 }, breaks: 'Counting only what is joined or bought. One letter needs no joint at all, and still a code with one bit.' },
    { name: 'More letters than codes', in: { counts: [3, 9, 1], longest: 1 }, breaks: 'Not looking at the limit at all. One bit gives two codes, and there are three letters.', catches: ['Ignores the limit'] },
    { name: 'As many letters as codes', in: { counts: [2, 13, 30, 6], longest: 2 }, breaks: 'Joining the two lightest that still may be joined. Then one letter is left over, and nothing can be joined with it any more.', catches: ['Ignores the limit', 'Cuts off what is too long', 'Joins the lightest pair that the limit allows'] },
    { name: 'Lengthen the rarest ones', in: { counts: [11, 3, 24, 2, 15, 4], longest: 4 }, breaks: 'Cutting the long codes and then making the rarest letters longer until all fits. That is a right code, but it has 134 bits and not 132.', catches: ['Cuts, then lengthens the rarest'] },
    { name: 'One letter too many for a pair', in: { counts: [15, 10, 12], longest: 2 }, breaks: 'Taking the last coin of a shelf along although it has no partner. Then half a coin is used as if it were a whole one.', catches: ['Takes the coin without a partner along'] },
    { name: 'Six letters, equally often', in: { counts: [5, 5, 5, 5, 5, 5], longest: 3 }, breaks: 'Coins without a partner again. Equal counts hide it, because each coin on the shelf has the same price.', catches: ['Takes the coin without a partner along'] },
    { name: 'Five letters, three shelves', in: { counts: [14, 9, 17, 12, 11], longest: 3 }, breaks: 'Coins without a partner on two shelves, one after the other. Each time half a coin too much is counted as saved.', catches: ['Takes the coin without a partner along'] },
    { name: 'One letter in front of all pairs', in: { counts: [1, 30, 2], longest: 2 }, breaks: 'Going one coin too far when the pairs are made. The 30 has no partner, and whatever stands beside it lands in the middle of the next shelf.' },
    { name: 'The limit cuts one floor', in: { counts: fib(12), longest: 10 }, breaks: 'Taking the code without a limit. Its two longest codes have 11 bits, and the limit is 10.', catches: ['Ignores the limit', 'Cuts off what is too long'] },
    { name: 'The limit is never reached', in: { counts: fib(30), longest: 30 }, breaks: 'A code that is made flatter than it has to be. Here the best one has 29 bits for the rarest letters, and that is allowed.' },
    { name: 'A few hundred letters, tight limit', size: 400, make: (r, n) => ({ counts: r.ints(n, 1, 1000000), longest: floorsFor(n) + 1 }), breaks: 'Whatever is right only for a few letters. Two ways that have nothing in common have to agree here.', catches: ['Ignores the limit', 'Cuts off what is too long', 'Cuts, then lengthens the rarest'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'The table with a cell for each number of letters and open ends. It takes more memory than there is.', catches: ['floor-by-floor', 'Ignores the limit'] },
    { name: 'Largest size, as deep as it goes', size: 50000, make: 'worst', breaks: 'The same table again. Each of the 29 floors would go through more than a billion cells.', catches: ['floor-by-floor'] },
    { name: 'Largest size, one bit too few', size: 50000, make: (r, n) => ({ counts: r.ints(n, 1, 1000000), longest: floorsFor(n) - 1 }), want: () => -1, breaks: 'Code that only looks at the end whether everything fits. 15 bits give 32,768 codes, and there are 50,000 letters.', catches: ['floor-by-floor', 'Ignores the limit'] },
    { name: 'Largest size, all equally often', size: 50000, make: (r, n) => ({ counts: Array(n).fill(1000000), longest: 30 }), want: ({ counts }) => { const n = counts.length, d = Math.ceil(Math.log2(n)); return (n * d - (2 ** d - n)) * 1000000 }, breaks: 'Sums in 32 bits. This text has 784 billion bits.', catches: ['floor-by-floor'] },
  ],
  random(r, n = r.int(1, 6)) {
    if (n > 6) return { counts: r.ints(n, 1, 1000000), longest: floorsFor(n) + 1 }
    return { counts: r.ints(n, 1, r.pick([4, 12, 40])), longest: r.int(1, 5) }
  },
  worst: (n) => ({ counts: range(0, n).map((i) => 1 + ((i * i * 31 + i * 7919) % 99991) * (i % 7 ? 1 : 10)), longest: 30 }),
  approaches: [{ code: { js: `
function fewestBits(counts, longest) {
  const n = counts.length;
  if (n === 1) return counts[0];                       //@ alone
  if (2 ** longest < n) return -1;                     //@ full
  const coins = [...counts].sort((a, b) => a - b);     //@ sort
  let shelf = coins;                                   //@ sort
  for (let step = 1; step < longest; step++) {
    const pairs = [];                                  //@ tie
    for (let i = 0; i + 1 < shelf.length; i += 2) {    //@ tie
      pairs.push(shelf[i] + shelf[i + 1]);             //@ tie
    }
    shelf = merge(coins, pairs);                       //@ lay
  }
  let bits = 0;                                        //@ buy
  for (let i = 0; i < 2 * n - 2; i++) bits += shelf[i];   //@ buy
  return bits;                                         //@ buy
}

function merge(a, b) {
  const all = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (j === b.length || (i < a.length && a[i] <= b[j])) all.push(a[i++]);
    else all.push(b[j++]);
  }
  return all;
}
` } }],
}
