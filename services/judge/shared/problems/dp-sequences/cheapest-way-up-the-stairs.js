// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'cheapestClimb',
    takes: { price: { type: 'int[]', label: 'Price of each stair', min: 0, max: 1000, least: 2, upTo: 100000, most: 7 } },
    gives: 'int',
  },
  examples: [
    { in: { price: [3, 4, 9, 2, 6] }, out: 6, why: 'Stair 1 for 4 and stair 3 for 2, then over stair 4 to the top. Beginning with the cheaper stair 0 costs at least 9.' },
    { in: { price: [5, 1, 1, 9, 1] }, out: 3, why: 'The stairs 1, 2 and 4 cost 1 each. Here two stairs in a row are worth it, to get past the 9.' },
    { in: { price: [6, 4] }, out: 4, why: 'Step over stair 0, pay 4, and the next step is the top.' },
  ],
  cases: [
    { name: 'Two stairs with the same price', in: { price: [7, 7] } },
    { name: 'Nobody wants anything', in: { price: [0, 0, 0, 0] } },
    { name: 'All prices equal', in: { price: [2, 2, 2, 2, 2] } },
    { name: 'The last stair is free', in: { price: [4, 3, 8, 0] } },
    { name: 'A very dear stair in the middle', in: { price: [2, 3, 1000, 4, 1] } },
    { name: 'Dear stairs, two apart', in: { price: [8, 1, 1, 8, 1, 1, 8] } },
    { name: 'The cheap beginning is a trap', in: { price: [1, 2, 9, 1] } },
    { name: 'Prices that rise', in: { price: [1, 2, 3, 4, 5, 6] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(2, 7)) => ({ price: r.ints(n, 0, n > 7 ? 1000 : r.pick([4, 9, 20])) }),
  worst: (n) => ({ price: range(0, n).map((i) => (i * 7919) % 1001) }),
  approaches: [{ code: { js: `
function cheapestClimb(price) {
  let two = price[0], one = price[1];            //@ ground
  for (let i = 2; i < price.length; i++) {
    const here = price[i] + Math.min(one, two);  //@ next
    two = one;                                   //@ move
    one = here;                                  //@ move
  }
  return Math.min(one, two);                     //@ top
}
` } }],
}
