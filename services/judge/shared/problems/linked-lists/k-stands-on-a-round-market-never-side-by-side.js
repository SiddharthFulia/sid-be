// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const sum = (list) => list.reduce((a, b) => a + b, 0)
export default {
  level: 'very hard',
  sections: ['heaps', 'greedy'],
  call: {
    name: 'bestProfit',
    takes: {
      profits: { type: 'int[]', label: 'Profit at each place', min: -1000000, max: 1000000, least: 3, upTo: 60000, most: 8 },
      k: { type: 'int', label: 'Number of stands', min: 1, max: 30000 },
    },
    gives: 'long',
    valid: ({ profits, k }) => (2 * k <= profits.length ? undefined : 'At most half of the places can get a stand.'),
  },
  examples: [
    { in: { profits: [5, 8, 9, 8, 1, 2], k: 2 }, out: 16, why: '8 + 8. Whoever takes the 9 first loses both 8s and gets no further than 9 + 5 = 14.' },
    { in: { profits: [9, 1, 1, 8], k: 2 }, out: 10, why: '9 and 8 lie side by side, because the market is a ring. What is left is 9 + 1 or 1 + 8.' },
    { in: { profits: [-4, -1, -3, -2, -6], k: 2 }, out: -3, why: 'Every stand loses money here, but two are promised. −1 and −2 lose the least.' },
  ],
  hidden: [
    { name: 'The smallest market', in: { profits: [9, 4, 7], k: 1 }, breaks: 'A table that needs at least four places, or a loop that leaves out the first one. All three places are neighbours here, and the first is the best.' },
    { name: 'The two best at the seam', in: { profits: [9, 2, 3, 8], k: 2 }, breaks: 'Treating the ring as a row. 9 and 8 are its ends and look far apart, but they are neighbours.', catches: ['Treats the ring as a row'] },
    { name: 'The best place is a trap', in: { profits: [1, 9, 10, 9, 2, 3], k: 2 }, breaks: 'Keeping the 10 for good. It blocks both 9s, and 10 + 3 is less than 9 + 9.', catches: ['Always opens at the best free place', 'Adds the neighbours and keeps the middle'] },
    { name: 'A change of mind, and one more', in: { profits: [1, 8, 9, 10, 9, 8, 1], k: 3 }, breaks: 'Old entries in the heap. After the 10 is taken, the two 9s beside it are on offer still, and both stands would open next to it.', catches: ['Takes places that have been swallowed'] },
    { name: 'Every stand loses money', in: { profits: [-7, -3, -9, -4, -5], k: 2 }, breaks: 'Leaving out a stand that loses money. Two are promised, and together they lose at least 7.', catches: ['Stops when a stand would lose money'] },
    { name: 'Every second place', in: { profits: [9, -5, 8, -6, -7, 6, -4, 7], k: 4 }, breaks: 'Starting with the 9 and the 8 and looking for free places after that. With four stands on eight places only two ways exist, beginning with the first place or the second.', catches: ['Always opens at the best free place'] },
    { name: 'All the same', in: { profits: [5, 5, 5, 5, 5, 5, 5], k: 2 }, breaks: 'Looking for a price at which exactly two stands pay. At a price of 5 no stand and three stands are worth the same, and two never show up.', catches: ['Gives the price back for the wrong number of stands'] },
    { name: 'Equally good plans', in: { profits: [3, 3, 1, 3, 3, 1], k: 1 }, breaks: 'Going by the number of stands that the price search happens to find. At a price of 3 one stand and two stands are worth the same.', catches: ['Gives the price back for the wrong number of stands'] },
    { name: 'One melting beside the other', in: { profits: [8, 6, 3, 8, 3, 1, 5, 7], k: 4 }, breaks: 'Setting three arrows after a melting and not the fourth. The place before then still leads to one that was swallowed, and the total comes out as 24, not 22.', catches: ['Forgets one arrow back to the melted place'] },
    { name: 'The last stand costs the most', in: { profits: [1000000, -1000000, 1000000, -1000000, -1000000, 1000000, -1000000, 1000000], k: 4 }, breaks: 'Taking -1,000,000 as the worst that a further stand can bring. Three stands earn 3,000,000 and four earn 0, because nearly all of them have to move.', catches: ['Stops when a stand would lose money'] },
    { name: 'Largest size, all the same', size: 60000, make: (r, n) => ({ profits: Array(n).fill(1000000), k: Math.floor((n * 2) / 5) }), want: ({ profits, k }) => k * profits[0], breaks: 'A total in 32 bits: 24,000 stands earn 24,000,000,000. And a table with 24,000 rows.', catches: ['table', 'Adds up in 32 bits', 'Gives the price back for the wrong number of stands'] },
    { name: 'Largest size, every second place', size: 60000, make: 'worst', want: ({ profits }) => Math.max(...[0, 1].map((odd) => sum(profits.filter((_, i) => i % 2 === odd)))), breaks: 'Filling the table row by row: 30,000 numbers of stands times 60,000 places. All the best places have to be given up again here, too.', catches: ['table', 'Always opens at the best free place'] },
    { name: 'Largest size, every stand loses', size: 60000, make: (r, n) => ({ profits: r.ints(n, -1000000, -1), k: Math.floor((n * 5) / 12) }), breaks: 'Anything that opens fewer stands than promised, and sums that do not fit into 32 bits.', catches: ['table', 'Stops when a stand would lose money', 'Adds up in 32 bits'] },
    { name: 'Largest size, by chance', size: 60000, make: 'random', breaks: 'The plain greedy way. In thousands of places the largest profit lies between two that are better together.', catches: ['table', 'Always opens at the best free place', 'Takes places that have been swallowed', 'Adds the neighbours and keeps the middle', 'Adds up in 32 bits'] },
  ],
  random: (r, n = r.int(3, 8)) => (n > 8 ? { profits: r.ints(n, -1000000, 1000000), k: r.int(Math.ceil(n / 4), Math.floor((n * 2) / 5)) } : { profits: r.ints(n, r.pick([-9, 1]), r.pick([9, 20])), k: r.int(1, Math.floor(n / 2)) }),
  worst: (n) => ({ profits: range(0, n - (n % 2)).map((i) => ((i * 48271) % 2000001) - 1000000), k: Math.floor(n / 2) }),
  approaches: [{ code: { js: `
function bestProfit(profits, k) {
  const n = profits.length, value = profits.slice(), heap = [];   //@ begin
  const left = profits.map((_, i) => (i + n - 1) % n);   //@ begin
  const right = profits.map((_, i) => (i + 1) % n);    //@ begin
  const gone = Array(n).fill(false);                   //@ begin
  function push(i) {
    let at = heap.length;
    while (at > 0) {
      const up = (at - 1) >> 1;
      if (value[heap[up]] >= value[i]) break;
      heap[at] = heap[up];
      at = up;
    }
    heap[at] = i;
  }
  function pop() {
    const top = heap[0], last = heap.pop();
    let at = 0;
    if (!heap.length) return top;
    for (;;) {
      let down = 2 * at + 1;
      if (down + 1 < heap.length && value[heap[down + 1]] > value[heap[down]]) down++;
      if (down >= heap.length || value[heap[down]] <= value[last]) break;
      heap[at] = heap[down];
      at = down;
    }
    heap[at] = last;
    return top;
  }
  for (let i = 0; i < n; i++) push(i);                 //@ begin
  let total = 0;                                       //@ begin
  for (let stands = 0; stands < k; stands++) {
    while (gone[heap[0]]) pop();                       //@ skip
    const i = pop();                                   //@ take
    total += value[i];                                 //@ take
    const a = left[i], b = right[i];                   //@ back
    value[i] = value[a] + value[b] - value[i];         //@ back
    gone[a] = gone[b] = true;                          //@ back
    left[i] = left[a];                                 //@ back
    right[i] = right[b];                               //@ back
    right[left[i]] = left[right[i]] = i;               //@ back
    push(i);                                           //@ back
  }
  return total;                                        //@ end
}
` } }],
}
