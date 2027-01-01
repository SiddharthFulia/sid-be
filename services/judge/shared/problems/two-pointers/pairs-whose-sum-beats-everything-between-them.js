// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const TALL = 500000000, STEP = 12000
const tallAndSmall = (r, n, rankOf) => ({ sales: range(0, n).map((i) => (i % 2 ? r.int(1, 240000000) : TALL + STEP * rankOf(i / 2, Math.ceil(n / 2)))) })
const falling = (q, p) => p - 1 - q
const valley = (q, p) => (q < p >> 1 ? 2 * ((p >> 1) - q) - 1 : 2 * (q - (p >> 1)))
const countTallAndSmall = (sales, firstOf) => {
  const p = Math.ceil(sales.length / 2)
  return range(0, sales.length - p).reduce((sum, q) => sum + firstOf(Math.floor(sales[2 * q + 1] / STEP), q, p), (p * (p - 1)) / 2)
}
const CUT_JS = `
function strongPairs(sales) {
  const order = sales.map((_, i) => i).sort((a, b) => sales[a] - sales[b]);  //@ order
  return pairsIn(sales, 0, sales.length, order, Array(sales.length).fill(0));  //@ end
}

function pairsIn(sales, start, end, order, lacks) {
  if (end - start < 3) return end - start - 1;            //@ small
  const mid = (start + end) >> 1;                         //@ cut
  const left = order.filter((i) => i < mid), right = order.filter((i) => i >= mid);  //@ cut
  for (let i = mid - 1, top = 0; i >= start; i--) {
    top = Math.max(top, sales[i]);                        //@ cut
    lacks[i] = top - sales[i];                            //@ cut
  }
  for (let i = mid, top = 0; i < end; i++) {
    top = Math.max(top, sales[i]);                        //@ cut
    lacks[i] = top - sales[i];                            //@ cut
  }
  const size = left.length, tree = Array(size + 1).fill(0);  //@ cut
  const waiting = left.map((i, rank) => [lacks[i], rank + 1]).sort((a, b) => a[0] - b[0]);  //@ cut
  let inside = 0, count = 0;                              //@ cut
  for (const j of right) {
    while (inside < size && waiting[inside][0] <= sales[j]) {
      add(tree, waiting[inside][1]);                      //@ enter
      inside++;                                           //@ enter
    }
    count += inside - upTo(tree, smaller(sales, left, lacks[j]));  //@ ask
  }
  count += pairsIn(sales, start, mid, left, lacks);
  count += pairsIn(sales, mid, end, right, lacks);
  return count;
}

function smaller(sales, left, limit) {
  let low = 0, high = left.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sales[left[middle]] < limit) low = middle + 1;
    else high = middle;
  }
  return low;
}

function add(tree, rank) {
  for (; rank < tree.length; rank += rank & -rank) tree[rank]++;
}

function upTo(tree, rank) {
  let total = 0;
  for (; rank > 0; rank -= rank & -rank) total += tree[rank];
  return total;
}
`
export default {
  level: 'very hard',
  sections: ['arrays', 'range-queries'],
  call: {
    name: 'strongPairs',
    takes: { sales: { type: 'int[]', label: 'Sales of each stall', min: 1, max: 1000000000, least: 2, upTo: 80000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { sales: [5, 1, 9, 2, 7, 4] }, out: 10, why: 'Five pairs are neighbours. The others are 5 and 9, 5 and 7, 5 and 4, 9 and 7, 9 and 4. So 5 and 4 reach the 9 between them exactly, but 5 and 2 do not.' },
    { in: { sales: [3, 3, 3, 3] }, out: 6, why: 'Any two stalls make 6 together, and no stall between them sold more than 3.' },
    { in: { sales: [2, 8, 1, 3] }, out: 4, why: 'Three pairs are neighbours, and 8 and 3 fit as well. The other two pairs have the 8 between them and reach only 3 and 5.' },
  ],
  hidden: [
    { name: 'Only two stalls', in: { sales: [4, 9] }, breaks: 'Waiting for a stall between the two. There is none, so nothing can be higher, and the one pair counts.' },
    { name: 'Exactly as much', in: { sales: [3, 8, 5] }, breaks: 'Asking for more than the highest stall between. 3 and 5 make 8, and that is enough.', catches: ['Asks for more than the highest one'] },
    { name: 'The highest stands right of the middle', in: { sales: [4, 1, 9, 2] }, breaks: 'Comparing only with the highest stall left of the cut. For 4 and 2 the 9 stands on the right side.', catches: ['Looks only left of the cut'] },
    { name: 'The highest stands left of the middle', in: { sales: [2, 9, 1, 4] }, breaks: 'Comparing only with the highest stall right of the cut. For 2 and 4 the 9 stands on the left side.', catches: ['Remembers only the last stall passed'] },
    { name: 'Two peaks of the same height', in: { sales: [3, 7, 2, 7, 5] }, breaks: 'Counting a pair once for each highest stall between them. 3 and 5 have two such stalls and are still one pair.', catches: ['Counts a pair for each highest stall'] },
    { name: 'No, and later yes again', in: { sales: [5, 9, 1, 6] }, breaks: 'Ending the walk at the first stall that does not fit. 5 and 1 stay below the 9, but 5 and 6 further right do not.', catches: ['Ends at the first pair that does not fit'] },
    { name: 'Many low ones between', in: { sales: [4, 3, 3, 3, 4] }, breaks: 'Adding up the stalls between the two. Together they have 9, but each one alone has only 3.', catches: ['Adds up all stalls between'] },
    { name: 'The smallest and the largest number', in: { sales: [1, 1000000000, 1, 1000000000, 1000000000] }, breaks: 'Sums that run over, or a start for the highest stall that is not low enough. The two largest make 2,000,000,000.' },
    { name: 'Largest size, sorted', size: 80000, make: (r, n) => ({ sales: range(0, n).map((i) => 3 * i + 1) }), want: ({ sales }) => (sales.length * (sales.length - 1)) / 2, breaks: 'An answer in 32 bits. The right stall of each pair is higher than all between them, so all 3,199,960,000 pairs count.', catches: ['walk-from-every-stall', 'The answer runs over at 32 bits'] },
    { name: 'Largest size, all the same', size: 80000, make: (r, n) => ({ sales: Array(n).fill(700000000) }), want: ({ sales }) => (sales.length * (sales.length - 1)) / 2, breaks: 'Counting a pair again for every stall that is the highest. Here all are equally high, and each pair still counts once.', catches: ['walk-from-every-stall', 'The answer runs over at 32 bits'] },
    { name: 'Largest size, high ones falling', size: 80000, make: (r, n) => tallAndSmall(r, n, falling), want: ({ sales }) => countTallAndSmall(sales, (lift, q, p) => q + 1 + Math.min(p - 1 - q, lift + 1)), breaks: 'Sorting both sides of every high stall. Each of them has one stall on its left and all the rest on its right.', catches: ['walk-from-every-stall', 'sort-both-sides-of-each-peak'] },
    { name: 'Largest size, a valley', size: 80000, make: (r, n) => tallAndSmall(r, n, valley), want: ({ sales }) => countTallAndSmall(sales, (lift, q, p) => { const k = valley(q < p >> 1 ? q + 1 : q, p); return p - k + Math.min(k, lift) }), breaks: 'Sorting both sides of every high stall again. The high ones rise to both ends in turn, so both halves matter for nearly every pair.', catches: ['walk-from-every-stall', 'sort-both-sides-of-each-peak'] },
    { name: 'Largest size, by chance', size: 80000, make: 'random', breaks: 'Walking from every stall to all others on its right. That makes more than 3 billion steps.', catches: ['walk-from-every-stall'] },
  ],
  random: (r, n) => ({ sales: n === undefined ? r.ints(r.int(2, 8), 1, 9) : r.ints(n, 1, 1000000000) }),
  worst: (n) => ({ sales: range(0, n).map((i) => (i % 2 ? ((i * 37) % 101) + 1 : 5 * (n - i) + 300)) }),
  approaches: [{ code: { js: CUT_JS } }],
}
