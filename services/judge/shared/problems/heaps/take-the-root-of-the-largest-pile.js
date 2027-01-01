// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'coinsLeft',
    takes: {
      piles: { type: 'int[]', label: 'Coins in each pile', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 6 },
      tricks: { type: 'int', label: 'Number of tricks', min: 1, max: 1000000000, most: 9999 },
    },
    gives: 'long',
  },
  examples: [
    { in: { piles: [90, 3, 30, 6], tricks: 4 }, out: 13, why: '90 becomes 9 and 30 becomes 5. Now 9 is the largest pile and becomes 3, then 6 becomes 2. On the table lie 3 + 3 + 5 + 2 coins.' },
    { in: { piles: [2, 1, 3], tricks: 6 }, out: 3, why: 'After two tricks there is one coin in each pile. The other four tricks change nothing.' },
    { in: { piles: [1000], tricks: 2 }, out: 5, why: 'The same pile twice: 1000 becomes 31, and 31 becomes 5.' },
  ],
  hidden: [
    { name: 'The largest pile stands last', in: { piles: [5, 6, 90], tricks: 1 }, breaks: 'Beginning with the first pile, or taking 9 coins away from the 90 in place of leaving 9.', catches: ['Takes the root away from the pile'] },
    { name: 'Single coins only', in: { piles: [1, 1, 1, 1, 1], tricks: 1000000000 }, breaks: 'A loop that really makes a billion tricks. No pile can get smaller any more, so it may stop at once.', catches: ['Counts the coins that are gone'] },
    { name: 'The same pile three times', in: { piles: [70000, 3, 5], tricks: 3 }, breaks: 'Covering each pile only once. 70000, 264 and 16 are the largest pile each time.', catches: ['Covers every pile only once'] },
    { name: 'Two giants', in: { piles: [5000, 4900, 2], tricks: 2 }, breaks: 'Staying with the pile that was the largest at first. After one trick the other one is larger.', catches: ['Stays with the first largest pile'] },
    { name: 'Just below ten', in: { piles: [99, 8], tricks: 1 }, breaks: 'Rounding the root to the nearest number. The root of 99 is 9.95, and 9 coins are left.', catches: ['Rounds to the nearest number'] },
    { name: 'One coin short of a square', in: { piles: [999950883, 1000000000], tricks: 2 }, breaks: 'A root with too few digits. 999,950,884 is the square of 31,622, and with one coin less only 31,621 are left.' },
    { name: 'More than 32 bits', in: { piles: [1000000000, 1000000000, 1000000000, 1000000000], tricks: 1 }, breaks: 'Adding up in 32 bits. Three billion coins are left, and the sum turns negative.', catches: ['Adds up in 32 bits'] },
    { name: 'Five large piles', in: { piles: [600000000, 1000000000, 700000000, 900000000, 800000000], tricks: 1 }, breaks: 'Again a sum in 32 bits. Without the largest pile there are still 3 billion coins.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, all tricks there are', size: 100000, make: 'worst', want: ({ piles }) => piles.length, breaks: 'Searching for the largest pile before every trick. 500,000 tricks change something here, and each search looks at 100,000 piles.', catches: ['search-before-every-trick'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ piles: r.ints(n, 1, 1000000000), tricks: n + (n >> 1) }), breaks: 'Covering each pile once, or searching all piles again. There are 150,000 tricks, so half of the piles are covered twice.', catches: ['search-before-every-trick', 'Covers every pile only once'] },
    { name: 'Largest size, one trick', size: 100000, make: (r, n) => ({ piles: Array(n).fill(1000000000), tricks: 1 }), want: ({ piles }) => (piles.length - 1) * 1000000000 + 31622, breaks: 'A sum in 32 bits. Nearly 100 trillion coins are still on the table.', catches: ['Adds up in 32 bits'] },
  ],
  random(r, n = r.int(1, 5)) { return { piles: r.ints(n, 1, n > 8 ? 1000000000 : r.pick([6, 40, 400])), tricks: r.int(1, n > 8 ? 2 * n : 8) } },
  worst: (n) => ({ piles: Array.from({ length: n }, (_, i) => 1000000000 - i), tricks: 1000000000 }),
  approaches: [{ code: { js: `
function coinsLeft(piles, tricks) {
  const heap = [...piles];                               //@ build
  for (let i = (heap.length >> 1) - 1; i >= 0; i--) sink(heap, i);   //@ build
  while (tricks > 0 && heap[0] > 1) {                    //@ look
    heap[0] = Math.floor(Math.sqrt(heap[0]));            //@ root
    sink(heap, 0);                                       //@ sink
    tricks--;                                            //@ sink
  }
  return heap.reduce((sum, pile) => sum + pile, 0);      //@ end
}

function sink(heap, i) {
  const pile = heap[i];
  while (2 * i + 1 < heap.length) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1] > heap[child]) child++;
    if (heap[child] <= pile) break;
    heap[i] = heap[child];
    i = child;
  }
  heap[i] = pile;
}
` } }],
}
