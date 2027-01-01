// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const daysOf = (n) => `${n} ${n === 1 ? 'day' : 'days'}`
export default {
  level: 'hard',
  sections: ['stacks-and-queues'],
  call: {
    name: 'longestTrip',
    takes: {
      prices: { type: 'int[]', label: 'Price of each day', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 10 },
      voucher: { type: 'int', label: 'Free days in a row', min: 1, max: 200000, most: 10 },
      money: { type: 'long', label: 'Money', min: 0, max: 100000000000000, most: 999 },
    },
    gives: 'int',
    valid: ({ prices, voucher }) => (voucher > prices.length ? `Free days in a row: the season has only ${daysOf(prices.length)} here, so the voucher can have ${prices.length} at most.` : undefined),
  },
  examples: [
    { in: { prices: [8, 9, 7, 2, 1, 5, 3, 1, 2], voucher: 2, money: 6 }, out: 6, why: 'The last six days cost 14. The voucher takes off 5 + 3, and 6 are left to pay. With the 7 before them it would be 21 − 9 = 12.' },
    { in: { prices: [30, 20, 40], voucher: 3, money: 1 }, out: 3, why: 'The voucher covers the whole season.' },
    { in: { prices: [4, 4, 4, 4, 4], voucher: 1, money: 10 }, out: 3, why: 'Three days with one of them free cost 8. A fourth day would make it 12.' },
  ],
  hidden: [
    { name: 'One day', in: { prices: [7], voucher: 1, money: 0 }, breaks: 'A loop that waits for a second day, or a money of 0 taken for nothing to do. The only day is free.' },
    { name: 'No money at all', in: { prices: [6, 2, 5, 1], voucher: 3, money: 0 }, breaks: 'Shrinking a trip of three days because its price is above 0. The voucher pays for all of it.', catches: ['Charges trips that are shorter than the voucher'] },
    { name: 'Dear days on their own', in: { prices: [9, 9, 9, 1, 2, 1, 2, 1], voucher: 2, money: 4 }, breaks: 'Fixing the voucher on the dearest block of the season first. The longest trip lies elsewhere.', catches: ['Puts the voucher on the dearest block of all'] },
    { name: 'The block has left', in: { prices: [50, 50, 3, 3, 3, 3, 3], voucher: 2, money: 6 }, breaks: 'Taking off the 100 of the first two days when the trip has moved on. They are not in it any more.', catches: ['Never lets go of an old block'] },
    { name: 'Long after the dear days', in: { prices: [3, 3, 2, 2, 2, 2, 2, 2], voucher: 2, money: 4 }, breaks: 'Taking 6 off for ever. The two dear days have left long ago, and every later block is worth 4.', catches: ['Never lets go of an old block'] },
    { name: 'Half of the block has left', in: { prices: [9, 9, 2, 2, 2, 2], voucher: 2, money: 2 }, breaks: 'Keeping a block whose first day is already outside. The voucher would pay for a day you do not take.', catches: ['Keeps a block one day too long', 'Never lets go of an old block'] },
    { name: 'The dear days in the middle', in: { prices: [1, 1, 9, 9, 1, 1], voucher: 2, money: 4 }, breaks: 'Putting the voucher on the last days of the trip. In the middle it saves 18.', catches: ['Puts the voucher at the end of the trip'] },
    { name: 'Equal blocks', in: { prices: [5, 1, 5, 1, 5, 1, 5], voucher: 2, money: 7 }, breaks: 'Blocks of the same sum. When the older one leaves, the newer one has to be there.' },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Walking on from every first day. Trips of about 100,000 days can be paid here.', catches: ['from-every-day', 'Adds up in 32 bits'] },
    { name: 'Largest size, the same price', size: 200000, make: (r, n) => ({ prices: Array(n).fill(1000000000), voucher: n >> 1, money: (n >> 1) * 1000000000 }), want: ({ prices: { length: n } }) => 2 * (n >> 1), breaks: 'Walking on from every first day. All days together cost 200,000,000,000,000, the voucher pays half of that, and no walk ends before the season does.', catches: ['from-every-day'] },
    { name: 'Largest size, prices that fall', size: 200000, make: (r, n) => ({ prices: Array.from({ length: n }, (_, i) => (n - i) * 5), voucher: Math.min(10, n), money: n * n }), breaks: 'Searching the dearest block anew each time. Every block is cheaper than the one before, so none of them can be forgotten.', catches: ['from-every-day', 'Never lets go of an old block', 'Puts the voucher at the end of the trip'] },
    { name: 'Largest size, dear at the front', size: 200000, make: (r, n) => ({ prices: Array.from({ length: n }, (_, i) => (i < n >> 2 ? r.int(900000000, 1000000000) : r.int(1, 1000))), voucher: Math.max(1, n >> 3), money: 500 * (n >> 1) }), breaks: 'Going where the voucher saves most. There the trip is not much longer than the voucher.', catches: ['from-every-day', 'Puts the voucher on the dearest block of all', 'Never lets go of an old block'] },
  ],
  random: (r, n = r.int(1, 9)) => {
    if (n > 10) return { prices: r.ints(n, 1, 1000000000), voucher: Math.max(1, n >> 4), money: Math.min(100000000000000, n * 230000000) }
    return { prices: r.ints(n, 1, r.pick([3, 9])), voucher: r.int(1, Math.min(n, r.pick([2, 3, 9]))), money: r.int(0, 15) }
  },
  worst: (n) => ({ prices: Array.from({ length: n }, (_, i) => 1000 + ((i * 7919) % 2003)), voucher: Math.max(1, n >> 4), money: n * 900 }),
  approaches: [{ code: { js: `
function longestTrip(prices, voucher, money) {
  const blocks = [], queue = [];  // queue: first days of blocks  //@ begin
  let head = 0, first = 0, total = 0, block = 0, best = 0;  //@ begin
  for (let end = 0; end < prices.length; end++) {
    total += prices[end];                            //@ come
    block += prices[end];                            //@ come
    if (end >= voucher) block -= prices[end - voucher];  //@ come
    if (end >= voucher - 1) {                        //@ come
      blocks.push(block);                            //@ block
      while (queue.length > head && blocks[queue[queue.length - 1]] <= block) {  //@ block
        queue.pop();                                 //@ weak
      }
      queue.push(end - voucher + 1);                 //@ push
    }
    while (end - first >= voucher && total - blocks[queue[head]] > money) {
      total -= prices[first++];                      //@ leave
      if (queue[head] < first) head++;               //@ leave old
    }
    best = Math.max(best, end - first + 1);          //@ best
  }
  return best;                                       //@ end
}
` } }],
}
