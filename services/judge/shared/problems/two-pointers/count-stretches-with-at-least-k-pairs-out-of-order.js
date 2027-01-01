// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const lengthFor = (k) => { let w = 1; while ((w * (w - 1)) / 2 < k) w++; return w }
export default {
  level: 'hard',
  sections: ['sliding-window', 'range-queries'],
  call: {
    name: 'messyStretches',
    takes: {
      shelf: { type: 'int[]', label: 'Book numbers', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 8 },
      k: { type: 'int', label: 'Pairs that are needed', min: 0, max: 1000000000 },
    },
    gives: 'long',
  },
  examples: [
    { in: { shelf: [7, 2, 5, 4, 4, 1], k: 3 }, out: 5, why: 'The first four, the first five and all six books have enough pairs. So do 2 5 4 4 1 and 5 4 4 1. In 4 4 1 there are only 2.' },
    { in: { shelf: [3, 3, 3], k: 1 }, out: 0, why: 'Equal numbers are never out of order, so no stretch has a pair.' },
    { in: { shelf: [1, 9, 4], k: 0 }, out: 6, why: 'No pair is needed. So every stretch counts: three single books, two with two books and one with all three.' },
  ],
  hidden: [
    { name: 'A single book', in: { shelf: [5], k: 0 }, breaks: 'Asking for two books at least. With k = 0 a single book is a stretch that counts.', catches: ['Forgets the single books when k is 0'] },
    { name: 'Nothing is needed', in: { shelf: [2, 1, 3, 3], k: 0 }, breaks: 'A left end that always leaves one book inside. With k = 0 the stretch may run empty, and all 10 stretches count.', catches: ['Forgets the single books when k is 0', 'Counts each right end once'] },
    { name: 'The partner stands far away', in: { shelf: [6, 8, 2], k: 2 }, breaks: 'Comparing neighbours only. The 2 makes a pair with the 8 beside it and with the 6 further left.', catches: ['Compares neighbours only'] },
    { name: 'Twins in front of a small one', in: { shelf: [8, 8, 3], k: 3 }, breaks: 'Taking two equal numbers for a pair. Without them there are only 2 pairs, and no stretch is enough.', catches: ['Counts equal numbers as a pair'] },
    { name: 'Two messy books on the right', in: { shelf: [5, 6, 2, 1], k: 1 }, breaks: 'Counting only the shortest stretch for each right end. All stretches that begin further left have enough pairs too.', catches: ['Counts each right end once'] },
    { name: 'A small book goes out first', in: { shelf: [1, 4, 3, 2], k: 3 }, breaks: 'Taking off the larger books when the left one goes out. Nothing is smaller than the 1, so no pair is lost with it.', catches: ['Takes off the larger ones on the left'] },
    { name: 'One small book behind three large ones', in: { shelf: [3, 5, 4, 7, 1], k: 2 }, breaks: 'Moving the left end by one book for each right end. The 1 brings so many pairs that two books can go at once.', catches: ['Moves the left end once at most'] },
    { name: 'The largest and the smallest number', in: { shelf: [1000000000, 1, 500000000, 1], k: 3 }, breaks: 'A table with a place for every possible number. Only three different ones occur, and the tree needs no more places than that.' },
    { name: 'More pairs than there are', in: { shelf: [6, 5, 4, 3, 2, 1], k: 1000000000 }, breaks: 'Counting the stretch that is open at the end. The whole shelf has 15 pairs, so the answer is 0.' },
    { name: 'Largest size, nothing is needed', size: 100000, make: (r, n) => ({ shelf: range(0, n).map((i) => i + 1), k: 0 }), want: ({ shelf }) => (shelf.length * (shelf.length + 1)) / 2, breaks: 'An answer in 32 bits. There are 5,000,050,000 stretches, and all of them count.', catches: ['every-stretch', 'The answer runs over at 32 bits', 'Forgets the single books when k is 0'] },
    { name: 'Largest size, few pairs are needed', size: 100000, make: (r, n) => ({ shelf: r.ints(n, 1, 1000000000), k: Math.min(20, n) }), breaks: 'Looking at every stretch. A dozen books are enough nearly everywhere, so almost all of the 5 billion stretches count.', catches: ['every-stretch', 'The answer runs over at 32 bits', 'Takes off the larger ones on the left'] },
    { name: 'Largest size, only three numbers', size: 100000, make: (r, n) => ({ shelf: r.ints(n, 1, 3), k: Math.min(20, n) }), breaks: 'Taking equal numbers for a pair. Every third pair of books has the same number here, so that mistake shows at once.', catches: ['every-stretch', 'Counts equal numbers as a pair', 'The answer runs over at 32 bits'] },
    { name: 'Largest size, from large to small', size: 100000, make: (r, n) => ({ shelf: range(0, n).map((i) => 1000000000 - i), k: Math.min(1000000000, Math.floor((n * n) / 10)) }), want: ({ shelf, k }) => { const over = Math.max(0, shelf.length - lengthFor(k) + 1); return (over * (over + 1)) / 2 }, breaks: 'Looking through the whole stretch for each book that comes or goes. Here it always holds about 44,700 books.', catches: ['every-stretch', 'look-through-the-stretch'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ shelf: r.ints(n, 1, 1000000000), k: Math.min(1000000000, Math.floor((n * n) / 10)) }), breaks: 'Looking through the whole stretch once more. About 63,000 books are needed until a billion pairs are out of order.', catches: ['every-stretch', 'look-through-the-stretch', 'Compares neighbours only'] },
  ],
  random: (r, n) => (n === undefined ? { shelf: r.ints(r.int(1, 7), 1, 6), k: r.int(0, 5) } : { shelf: r.ints(n, 1, 1000000000), k: r.int(0, Math.min(1000000000, n * 20)) }),
  worst: (n) => ({ shelf: range(0, n).map((i) => n - i), k: Math.floor((n * n) / 8) }),
  approaches: [{ code: { js: `
function messyStretches(shelf, k) {
  const sorted = [...new Set(shelf)].sort((a, b) => a - b);  //@ begin
  const rank = new Map(sorted.map((x, i) => [x, i + 1]));  //@ begin
  const ranks = shelf.map((x) => rank.get(x));            //@ begin
  const tree = Array(sorted.length + 1).fill(0);          //@ begin
  let left = 0, pairs = 0, count = 0;                     //@ begin
  for (let right = 0; right < shelf.length; right++) {
    pairs += right - left - upTo(tree, ranks[right]);     //@ enter
    add(tree, ranks[right], 1);                           //@ enter
    while (left <= right && pairs >= k) {
      add(tree, ranks[left], -1);                         //@ leave
      pairs -= upTo(tree, ranks[left] - 1);               //@ leave
      left++;                                             //@ leave
    }
    count += left;                                        //@ count
  }
  return count;                                           //@ end
}

function add(tree, rank, change) {
  for (; rank < tree.length; rank += rank & -rank) tree[rank] += change;
}

function upTo(tree, rank) {
  let total = 0;
  for (; rank > 0; rank -= rank & -rank) total += tree[rank];
  return total;
}
` } }],
}
