// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const ringing = (order) => range(0, order.length).filter((i) => order.slice(0, i).every((x) => x < order[i]))
const bells = (order, extra = {}) => ({ cells: order, tone: { good: ringing(order) }, ...extra })
export default {
  level: 'medium',
  sections: ['number-theory'],
  call: {
    name: 'ordersWithBells',
    takes: {
      pumpkins: { type: 'int', label: 'Pumpkins', min: 1, max: 3000, most: 6 },
      bells: { type: 'int', label: 'Times the bell rings', min: 1, max: 3000, most: 7 },
    },
    gives: 'int',
  },
  examples: [
    { in: { pumpkins: 4, bells: 2 }, out: 11, why: 'Call the pumpkins 1 to 4 by their weight. 6 of these orders begin with 3, 3 with 2 and 2 with 1. None begins with 4, because after the heaviest one the bell stays silent.' },
    { in: { pumpkins: 6, bells: 5 }, out: 15, why: 'Exactly one pumpkin stays silent, so it must come right after a heavier one. There are 15 such orders among all 720.' },
    { in: { pumpkins: 3, bells: 5 }, out: 0, why: 'Three pumpkins ring the bell three times at most.' },
  ],
  hidden: [
    { name: 'One pumpkin, one bell', in: { pumpkins: 1, bells: 1 }, breaks: 'A table whose first row is never filled. With one pumpkin there is exactly one order, and it rings once.' },
    { name: 'One bell too many', in: { pumpkins: 4, bells: 5 }, breaks: 'A list as long as the number of pumpkins, in which the bells are looked up. Place 5 is not there.', catches: ['Makes the list as long as the row of pumpkins'] },
    { name: 'Only the first one rings', in: { pumpkins: 5, bells: 1 }, breaks: 'Allowing all 5 pumpkins at a silent place. The heaviest is never silent, so each place has one choice less.', catches: ['Lets every pumpkin be the silent one'] },
    { name: 'A bell for every pumpkin', in: { pumpkins: 6, bells: 6 }, breaks: 'Adding up orders with fewer bells as well. Only the order from light to heavy rings six times.', catches: ['Counts the orders with fewer bells too'] },
    { name: 'Five pumpkins, two bells', in: { pumpkins: 5, bells: 2 }, breaks: 'Counting only after which places the bell rings. Here that gives 4, but each pattern stands for many orders.', catches: ['Counts patterns of the bell, not orders', 'Multiplies by the bells, as for groups'] },
    { name: 'Six pumpkins, three bells', in: { pumpkins: 6, bells: 3 }, breaks: 'One list that is filled from the left. Then a cell is made from its neighbour of the same row, not of the row before.', catches: ['Fills its only list from the left'] },
    { name: 'Two pumpkins, 3,000 bells', in: { pumpkins: 2, bells: 3000 }, breaks: 'Code that reads a cell which was never made. The answer is 0, however large the second number is.', catches: ['Makes the list as long as the row of pumpkins'] },
    { name: '22 pumpkins', size: 22, make: (r, n) => ({ pumpkins: n, bells: 2 }), breaks: 'Taking the remainder only at the end. The count has 21 digits here, and a plain number drops the last ones.', catches: ['Takes the remainder only at the end', 'every-order'] },
    { name: '300 pumpkins', size: 300, make: (r, n) => ({ pumpkins: n, bells: n >> 1 }), breaks: 'Trying orders one by one, and every sum that gets too long before its remainder is taken.', catches: ['Takes the remainder only at the end', 'every-order'] },
    { name: 'Largest size, one bell', size: 3000, make: (r, n) => ({ pumpkins: n, bells: 1 }), breaks: 'A remainder that is taken too late. 2,999 numbers are multiplied with each other.', catches: ['Takes the remainder only at the end', 'every-order'] },
    { name: 'Largest size, half as many bells', size: 3000, make: 'worst', breaks: 'Adding up all places of the heaviest pumpkin for every cell: about 4 billion products.', catches: ['place-of-the-heaviest', 'every-order'] },
    { name: 'Largest size, all ring', size: 3000, make: (r, n) => ({ pumpkins: n, bells: n }), want: () => 1, breaks: 'The same sums over all places, now with as many bells as pumpkins. Besides, only one order fits.', catches: ['Counts the orders with fewer bells too', 'place-of-the-heaviest', 'every-order'] },
  ],
  random: (r, n) => (n ? { pumpkins: n, bells: r.int(Math.ceil(n / 3), Math.ceil(n / 2)) } : { pumpkins: r.int(1, 6), bells: r.int(1, 7) }),
  worst: (n) => ({ pumpkins: n, bells: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function ordersWithBells(pumpkins, bells) {
  const MOD = 1000000007, ways = new Array(bells + 1).fill(0);
  ways[1] = 1;                                                     //@ begin
  for (let m = 2; m <= pumpkins; m++) {
    for (let b = Math.min(m, bells); b >= 1; b--) {
      ways[b] = (ways[b - 1] + (m - 1) * ways[b]) % MOD;           //@ cell
    }
  }
  return ways[bells];                                              //@ end
}
` } }],
}
