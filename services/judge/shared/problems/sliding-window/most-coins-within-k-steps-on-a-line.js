// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const sumOf = (list) => list.reduce((a, b) => a + b, 0)
function spread(r, n, top) {
  const seen = new Set()
  while (seen.size < n) seen.add(r.int(0, top))
  return [...seen].sort((a, b) => a - b)
}
export default {
  level: 'hard',
  sections: ['two-pointers', 'binary-search'],
  call: {
    name: 'mostCoins',
    takes: {
      places: { type: 'int[]', label: 'Places of the heaps', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 8 },
      coins: { type: 'int[]', label: 'Coins in each heap', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 8 },
      start: { type: 'int', label: 'Place of the figure', min: 0, max: 1000000000 },
      k: { type: 'int', label: 'Steps k', min: 0, max: 2000000000 },
    },
    gives: 'long',
    valid: ({ places, coins }) => (places.length !== coins.length ? 'Each heap needs a place and a number of coins, so both lists have the same length.' : places.some((p, i) => i && p <= places[i - 1]) ? 'The places have to rise from heap to heap, and no two may be equal.' : undefined),
  },
  examples: [
    { in: { places: [1, 3, 6, 8, 11, 12, 16], coins: [4, 2, 5, 3, 7, 1, 9], start: 7, k: 6 }, out: 15, why: 'One step to the left for the 5, then five to the right as far as place 11, past the 3 and the 7. Without a turn either side brings 11 coins.' },
    { in: { places: [5, 9], coins: [2, 8], start: 1, k: 3 }, out: 0, why: 'The nearest heap is four steps away.' },
    { in: { places: [2, 4, 7], coins: [6, 1, 3], start: 4, k: 0 }, out: 1, why: 'The figure cannot move, but it stands on a heap with one coin.' },
  ],
  hidden: [
    { name: 'The only heap is too far away', in: { places: [4], coins: [9], start: 2, k: 1 }, breaks: 'Taking at least one heap in any case. Here none can be reached, and the answer is 0.' },
    { name: 'First right, then left', in: { places: [2, 7, 8], coins: [5, 1, 4], start: 6, k: 8 }, breaks: 'Going left first each time. Two steps right and six left make 8, the other way round it would be 10.', catches: ['Always goes left first', 'Goes one way only'] },
    { name: 'A heap under the feet', in: { places: [3, 5, 6], coins: [2, 7, 2], start: 5, k: 4 }, breaks: 'Counting the heap at the start for the way left and again for the way right.', catches: ['Counts the heap at the start twice'] },
    { name: 'Poor heaps near by', in: { places: [3, 6, 9, 15], coins: [1, 1, 1, 8], start: 8, k: 7 }, breaks: 'Going to the nearest heap each time. The steps are used up before the heap with 8 coins is reached.', catches: ['Goes to the nearest heap each time'] },
    { name: 'Six places wide, more than six steps', in: { places: [4, 10], coins: [3, 3], start: 6, k: 6 }, breaks: 'Comparing the width of the stretch with k. From 4 to 10 is six places, but the two steps to the left have to be walked back.', catches: ['Forgets the way back'] },
    { name: 'All heaps on one side', in: { places: [2, 3, 9], coins: [4, 6, 1], start: 20, k: 17 }, breaks: 'Expecting a heap on both sides of the start. All of them lie to the left here, and 17 steps reach the second one.', catches: ['Wants a heap on both sides'] },
    { name: 'More coins than 32 bits hold', in: { places: [0, 400000000, 1000000000], coins: [1000000000, 1000000000, 1000000000], start: 300000000, k: 1400000000 }, breaks: 'Adding up in 32 bits. All three heaps can be reached, and they hold 3,000,000,000 coins.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, k reaches a part', size: 200000, make: 'random', breaks: 'Walking on from every first heap. About 80,000 heaps can be reached in one go here.', catches: ['each-stretch', 'Adds up in 32 bits'] },
    { name: 'Largest size, few steps', size: 200000, make: (r, n) => ({ places: range(0, n).map((i) => i * 7 + r.int(0, 6)), coins: r.ints(n, 1, 9), start: 3 * n, k: 300 }), breaks: 'Small slips that decide about a single heap, in a window of some forty heaps.', catches: ['Forgets the way back', 'Goes one way only'] },
    { name: 'Largest size, steps for everything', size: 200000, make: (r, n) => ({ places: range(0, n).map((i) => i * 4999), coins: Array(n).fill(1000000000), start: 500000000, k: 2000000000 }), want: ({ coins }) => coins.length * 1000000000, breaks: 'A sum in 32 bits, and a start + k that no longer fits. Every heap can be picked up.', catches: ['each-stretch', 'Adds up in 32 bits'] },
    { name: 'Largest size, start at the very left', size: 200000, make: (r, n) => ({ places: range(0, n).map((i) => i * 5), coins: r.ints(n, 1, 1000), start: 0, k: 5 * n }), breaks: 'Letting the left end move although that makes the way no shorter. All heaps lie to the right of the start.', catches: ['each-stretch'] },
    { name: 'Largest size, start behind the end', size: 200000, make: (r, n) => ({ places: range(0, n).map((i) => i * 3), coins: r.ints(n, 1, 1000), start: 1000000000, k: 1000000000 }), want: ({ coins }) => sumOf(coins), breaks: 'A window that has to hold the start. Here the figure walks for a long time before it meets the first heap.', catches: ['Wants a heap on both sides', 'each-stretch'] },
  ],
  random: (r, n = r.int(1, 8)) => {
    if (n > 10) return { places: range(0, n).map((i) => i * 4999 + r.int(0, 4998)), coins: r.ints(n, 1, 1000000000), start: 2500 * n, k: 2000 * n }
    const top = n + r.int(2, 9), start = r.int(0, top)
    return { places: spread(r, n, top), coins: r.ints(n, 1, r.pick([3, 9])), start, k: r.int(0, top + 3) }
  },
  worst: (n) => ({ places: range(0, n).map((i) => i * 3), coins: range(0, n).map((i) => 1 + ((i * 7919) % 1000)), start: n, k: 6 * n }),
  approaches: [{ code: { js: `
function mostCoins(places, coins, start, k) {
  const steps = (a, b) => b - a + Math.min(Math.abs(start - a), Math.abs(b - start));
  let left = 0, sum = 0, best = 0;                   //@ begin
  for (let right = 0; right < places.length; right++) {
    sum += coins[right];                             //@ join
    while (left <= right && steps(places[left], places[right]) > k) {
      sum -= coins[left];                            //@ drop
      left++;                                        //@ drop
    }
    if (sum > best) best = sum;                      //@ better
  }
  return best;                                       //@ end
}
` } }],
}
