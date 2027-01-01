// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (i) => String.fromCharCode(65 + i)
export default {
  level: 'medium',
  sections: ['greedy', 'sorting'],
  call: {
    name: 'mostBouquets',
    takes: {
      flowers: { type: 'int[]', label: 'Flowers of each kind', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 7 },
      k: { type: 'int', label: 'Flowers in a bouquet, k', min: 1, max: 100000, most: 5 },
    },
    gives: 'long',
  },
  examples: [
    { in: { flowers: [3, 12, 2, 7, 1], k: 3 }, out: 6, why: 'The 12 and the 7 give one flower to each of 6 bouquets. The third place is filled by the other kinds, 3 + 2 + 1. All 25 flowers would do for 8 bouquets, but six of the 12 cannot be used.' },
    { in: { flowers: [4, 5, 4], k: 2 }, out: 6, why: 'There are more bouquets than flowers of any kind, because the pairs change: 6 bouquets use 12 of the 13 flowers.' },
    { in: { flowers: [30, 8], k: 3 }, out: 0, why: 'With two kinds no bouquet can have three different flowers.' },
  ],
  hidden: [
    { name: 'One flower', in: { flowers: [1], k: 1 }, breaks: 'Asking for more flowers than needed. One flower is exactly enough for one bouquet of one.', catches: ['Wants to have a flower left over'] },
    { name: 'One flower makes a bouquet', in: { flowers: [4, 3], k: 1 }, breaks: 'Searching only up to the fullest kind. All 7 flowers are bouquets of their own, more than the 4 of the first kind.', catches: ['Looks no higher than the fullest kind', 'Stays with the k fullest kinds'] },
    { name: 'Too few kinds', in: { flowers: [50, 60, 40], k: 4 }, breaks: 'Dividing all flowers by k. 150 flowers, but no fourth kind for a single bouquet.', catches: ['Divides all flowers by k'] },
    { name: 'Equal kinds', in: { flowers: [6, 6, 6, 6, 6], k: 4 }, breaks: 'Staying with the first four kinds until they are used up. Changing them each time gives 7 bouquets and not 6.', catches: ['Stays with the k fullest kinds', 'Empties one of the k fullest kinds at once'] },
    { name: 'Two kinds tower above the rest', in: { flowers: [90, 3, 100, 2], k: 3 }, breaks: 'Limiting only the fullest kind. Without the 100 there are 95 flowers for two places, but 90 of them are of one kind too.', catches: ['Limits only the fullest kind', 'Divides all flowers by k'] },
    { name: 'Not a single flower over', in: { flowers: [2, 9, 5, 5], k: 3 }, breaks: 'Taking “just enough” for too little. 6 bouquets need 18 flowers, and that is what the kinds can give.', catches: ['Wants to have a flower left over'] },
    { name: 'Every kind is needed', in: { flowers: [8, 3, 9], k: 3 }, breaks: 'Believing that many flowers help. With three kinds and k = 3 the scarcest kind decides, so it is 3.', catches: ['Divides all flowers by k'] },
    { name: 'Six kinds with a billion each', size: 6, make: (r, n) => ({ flowers: Array(n).fill(1000000000), k: Math.max(1, n - 1) }), want: ({ flowers, k }) => Math.floor((flowers.length * 1000000000) / k), breaks: 'Sums in 32 bits. Six kinds already make 6 billion flowers.', catches: ['one-by-one', 'Empties one of the k fullest kinds at once'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Tying the bouquets one at a time and sorting the kinds again after each.', catches: ['one-by-one', 'Divides all flowers by k'] },
    { name: 'Largest size, from few to many', size: 100000, make: 'worst', breaks: 'Limiting one kind and then stopping. Here thousands of kinds have more flowers than there are bouquets.', catches: ['one-by-one', 'Limits only the fullest kind'] },
    { name: 'Largest numbers everywhere', size: 100000, make: (r, n) => ({ flowers: Array(n).fill(1000000000), k: 1 }), want: ({ flowers }) => flowers.length * 1000000000, breaks: 'An upper end of 32 bits for the search. 100 trillion bouquets of one flower each.', catches: ['one-by-one', 'Looks no higher than the fullest kind'] },
    { name: 'Largest size, every kind in each one', size: 100000, make: (r, n) => ({ flowers: r.ints(n, 500000000, 1000000000), k: n }), want: ({ flowers }) => flowers.reduce((a, b) => Math.min(a, b)), breaks: 'Going through the numbers from 1 upwards. The scarcest kind has hundreds of millions of flowers.', catches: ['one-by-one', 'Divides all flowers by k'] },
  ],
  random(r, n = r.int(1, 7)) {
    if (n > 7) return { flowers: r.ints(n, 1, 1000000000), k: r.int(Math.ceil(n / 2), Math.ceil(n * 0.9)) }
    const top = r.pick([4, 9, 20])
    return { flowers: r.ints(n, 1, top), k: r.int(1, Math.min(5, n + 1)) }
  },
  worst(n) { const each = Math.floor(1000000000 / n); return { flowers: range(1, n + 1).map((i) => i * each), k: Math.ceil(n * 0.6) } },
  approaches: [{ code: { js: `
function mostBouquets(flowers, k) {
  let rest = 0;
  for (const n of flowers) rest += n;              //@ all
  const order = Float64Array.from(flowers).sort().reverse();   //@ sort
  for (const n of order) {
    if (n <= Math.floor(rest / k)) break;          //@ large
    rest -= n;                                     //@ out
    k--;                                           //@ out
  }
  return Math.floor(rest / k);                     //@ done
}
` } }],
}
