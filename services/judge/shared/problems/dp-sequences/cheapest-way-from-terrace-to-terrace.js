// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'cheapestLadders',
    takes: {
      heights: { type: 'int[]', label: 'Height of each terrace', min: 0, max: 10000, least: 2, upTo: 100000, most: 8 },
      reach: { type: 'int', label: 'How far a ladder can reach', min: 1, max: 20, most: 20 },
    },
    gives: 'int',
  },
  examples: [
    { in: { heights: [19, 20, 16, 6, 10, 29, 28], reach: 3 }, out: 17, why: 'From 19 to 16, to 29, to 28: 3 + 13 + 1. Always taking the cheapest ladder leads over 20, 16 and 10, and that costs 1 + 4 + 6 + 18 = 29.' },
    { in: { heights: [5, 9, 6, 8], reach: 1 }, out: 9, why: 'Only the next terrace can be reached, so there is a single way: 4 + 3 + 2.' },
    { in: { heights: [40, 12, 25, 40], reach: 3 }, out: 0, why: 'One ladder leads to the last terrace straight away. It lies at the same height and costs nothing.' },
  ],
  hidden: [
    { name: 'Two terraces', in: { heights: [5, 9], reach: 4 }, breaks: 'Laying a ladder past the last terrace. The reach is larger than the whole vineyard.' },
    { name: 'One step down', in: { heights: [9, 2], reach: 1 }, breaks: 'Counting only ladders that lead up. Going down 7 costs 7 as well.', catches: ['Pays only for going up'] },
    { name: 'All at one height', in: { heights: [6, 6, 6, 6, 6], reach: 2 }, breaks: 'Taking 0 coins for “not reached yet”. Here 0 is the real price of every terrace.' },
    { name: 'A cheap ladder the wrong way', in: { heights: [10, 8, 14], reach: 2 }, breaks: 'Always taking the cheapest ladder. Going down to 8 costs 2, and then all 6 up to 14 have to be paid.', catches: ['Always takes the cheapest ladder'] },
    { name: 'One to step over', in: { heights: [10, 0, 13, 20], reach: 2 }, breaks: 'Going from each terrace to the next. The low one can be left out: 10, 13, 20 costs 10 coins and not 30.', catches: ['Never uses a long ladder'] },
    { name: 'A reach of three', in: { heights: [0, 9, 9, 0], reach: 3 }, breaks: 'Looking back at two terraces only. The third one is at the same height and costs nothing.', catches: ['Looks back two terraces only'] },
    { name: 'A long ladder is a bad one', in: { heights: [0, 10, 20, 90, 30], reach: 3 }, breaks: 'Going as far as the reach allows. That leads up to 90 and down again.', catches: ['Always takes the longest ladder'] },
    { name: 'The reach ends one short', in: { heights: [0, 50, 50, 0, 50, 0], reach: 2 }, breaks: 'Looking back one terrace too far. With a reach of 3 the first 0 would lead to the next one for nothing.' },
    { name: 'Eighteen terraces', make: (r) => ({ heights: r.ints(18, 0, 50), reach: 4 }), breaks: 'Small mistakes at the beginning of the row, where fewer terraces lie behind than the reach.', catches: ['Always takes the cheapest ladder', 'Always takes the longest ladder', 'Never uses a long ladder', 'Looks back two terraces only'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Following each way to its end. Most terraces are asked for more often than there are atoms on earth.', catches: ['ask-on'] },
    { name: 'Largest size, up all the way', size: 100000, make: (r, n) => ({ heights: range(0, n).map((i) => Math.floor((i * 10000) / (n - 1))), reach: 20 }), want: ({ heights }) => heights.at(-1) - heights[0], breaks: 'Calls inside calls. Every way costs the same here, and the depth alone ends a program that asks on from terrace to terrace.', catches: ['ask-on'] },
    { name: 'Largest price of all', size: 100000, make: (r, n) => ({ heights: range(0, n).map((i) => (i % 2 ? 10000 : 0)), reach: 1 }), want: ({ heights }) => (heights.length - 1) * 10000, breaks: 'A start value that is too small. The price reaches 999,990,000 coins, more than many take for “endless”. And calls inside calls go 100,000 deep.', catches: ['ask-on: js, python'] },
  ],
  random: (r, n = null) => (n ? { heights: r.ints(n, 0, 10000), reach: 20 } : { heights: r.ints(r.int(2, 8), 0, r.pick([9, 30])), reach: r.int(1, 4) }),
  worst: (n) => ({ heights: range(0, n).map((i) => (i * 7919) % 10000), reach: 20 }),
  approaches: [{ code: { js: `
function cheapestLadders(heights, reach) {
  const prices = [0];                                  //@ begin
  for (let to = 1; to < heights.length; to++) {
    let least = Infinity;
    for (let at = Math.max(0, to - reach); at < to; at++) {
      const price = prices[at] + Math.abs(heights[to] - heights[at]);  //@ look
      if (price < least) least = price;                //@ look
    }
    prices.push(least);                                //@ write
  }
  return prices[heights.length - 1];                   //@ end
}
` } }],
}
