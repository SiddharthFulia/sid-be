// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const list = (orders, tone = {}) => ({ rows: [0, 1].map((f) => orders.map((o) => o[f])), left: ['flour', 'eggs'], tone: Object.fromEntries(Object.entries(tone).map(([name, ids]) => [name, ids.flatMap((i) => [[0, i], [1, i]])])) })
export default {
  level: 'medium',
  call: {
    name: 'mostOrders',
    takes: {
      orders: { type: 'int[][]', label: 'Orders [flour, eggs]', min: 0, max: 100, least: 1, upTo: 300, most: 6, width: 2 },
      flour: { type: 'int', label: 'Kilos of flour', min: 0, max: 100, most: 6 },
      eggs: { type: 'int', label: 'Trays of eggs', min: 0, max: 100, most: 6 },
    },
    gives: 'int',
  },
  examples: [
    { in: { orders: [[2, 1], [5, 0], [5, 2], [0, 1], [3, 3], [1, 3]], flour: 6, eggs: 4 }, out: 3, why: 'The second, the fourth and the last order use 5 + 0 + 1 = 6 kilos of flour and 0 + 1 + 3 = 4 trays of eggs. The order [2, 1] looks small, but with it there are only two.' },
    { in: { orders: [[2, 0], [0, 3], [4, 0], [0, 2]], flour: 3, eggs: 2 }, out: 2, why: 'The first order takes 2 kilos, the last one 2 trays. For the others the store is 1 kilo or 1 tray short.' },
    { in: { orders: [[1, 1], [2, 2]], flour: 6, eggs: 0 }, out: 0, why: 'Without eggs neither of them can be baked, however much flour there is.' },
  ],
  hidden: [
    { name: 'One order that needs nothing', in: { orders: [[0, 0]], flour: 0, eggs: 0 }, breaks: 'Giving up when a stock is empty. This order needs neither flour nor eggs, so it can be baked.', catches: ['Gives up when a stock is empty'] },
    { name: 'No eggs in the house', in: { orders: [[2, 0], [1, 1], [3, 0]], flour: 5, eggs: 0 }, breaks: 'Returning 0 as soon as one stock is empty. Two of these orders do not need eggs.', catches: ['Gives up when a stock is empty'] },
    { name: 'One order, plenty of everything', in: { orders: [[1, 1]], flour: 5, eggs: 5 }, breaks: 'Going through the flour from the small end. The order then finds itself in the table and is baked five times.', catches: ['Goes through the flour from the front'] },
    { name: 'An order without flour', in: { orders: [[0, 1], [3, 2]], flour: 2, eggs: 4 }, breaks: 'Going through the eggs from the small end. With flour this goes well, but an order without flour reads its own row.', catches: ['Goes through the eggs from the front'] },
    { name: 'Exactly enough', in: { orders: [[2, 3], [4, 4], [3, 2]], flour: 5, eggs: 5 }, breaks: 'A loop that stops one place too early. The first and the last order use up both stocks to the last bit.', catches: ['Wants something to be left over'] },
    { name: 'One stock has more than enough', in: { orders: [[2, 2], [3, 0], [2, 3]], flour: 4, eggs: 6 }, breaks: 'Sorting by flour and eggs together. The order with the smallest sum takes flour that two others need.', catches: ['Takes the smallest orders first'] },
    { name: 'Flour people and egg people', in: { orders: [[0, 3], [0, 3], [3, 0], [3, 0]], flour: 3, eggs: 3 }, breaks: 'Looking at each stock alone. Three orders go by flour and three by eggs, but not the same three.', catches: ['Looks at each stock alone'] },
    { name: 'The other stock cannot help', in: { orders: [[0, 2], [0, 2], [0, 1]], flour: 6, eggs: 3 }, breaks: 'Adding both stocks into one. 9 units are there for orders of 5, but 6 of them are flour.', catches: ['Adds flour and eggs together'] },
    { name: 'Largest size, orders for nothing', size: 300, make: (r, n) => ({ orders: r.list(n, () => [0, 0]), flour: 0, eggs: 0 }), want: ({ orders }) => orders.length, breaks: 'Trying both possibilities for each order. Nothing ever becomes too much, so no branch ends early.', catches: ['take-or-leave', 'Gives up when a stock is empty'] },
    { name: 'Largest size, one unit each', size: 300, make: (r, n) => ({ orders: r.list(n, (i) => (i === 0 ? [100, 100] : i % 2 ? [1, 0] : [0, 1])), flour: 100, eggs: 100 }), want: () => 200, breaks: 'Looking at each stock alone: about 250 orders go by flour and as many by eggs, but only 100 of each kind can be baked.', catches: ['Looks at each stock alone', 'take-or-leave'] },
    { name: 'Largest size, flour runs short', size: 300, make: (r, n) => ({ orders: r.list(n, (i) => (i % 2 ? [3, 0] : [2, 2])), flour: 100, eggs: 100 }), want: () => 50, breaks: 'Going by the sum of both needs. The orders of 3 kilos and no eggs look small, but after 33 of them the flour is gone.', catches: ['Takes the smallest orders first', 'take-or-leave'] },
    { name: 'Largest size, by chance', size: 300, make: 'random', breaks: 'Looking at each stock alone. Many orders need little flour but many eggs, or the other way round, and count for only one of the two.', catches: ['Looks at each stock alone', 'take-or-leave'] },
  ],
  random: (r, n) => (n
    ? { orders: r.list(n, () => (r.chance(0.02) ? [r.int(0, 100), r.int(0, 100)] : [r.int(0, 12), r.int(0, 12)])), flour: 100, eggs: 100 }
    : { orders: r.list(r.int(1, 5), () => [r.int(0, 4), r.int(0, 4)]), flour: r.int(0, 6), eggs: r.int(0, 6) }),
  approaches: [{ code: { js: `
function mostOrders(orders, flour, eggs) {
  const most = Array.from({ length: flour + 1 }, () => new Array(eggs + 1).fill(0));   //@ begin
  for (const [a, b] of orders) {                           //@ order
    for (let f = flour; f >= a; f--) {
      for (let e = eggs; e >= b; e--) {                    //@ look
        most[f][e] = Math.max(most[f][e], most[f - a][e - b] + 1);   //@ look
      }
    }
  }
  return most[flour][eggs];                                //@ end
}
` } }],
}
