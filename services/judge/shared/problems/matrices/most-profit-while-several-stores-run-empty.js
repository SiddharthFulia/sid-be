// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function factory(r, n, { low = 0, high = 100, gaps = 0, empty = 0, least = 1 }) {
  return { stores: range(0, n).map(() => (r.chance(empty) ? 0 : r.int(100, 1000))), needs: range(0, n).map(() => range(0, n).map(() => (r.chance(gaps) ? 0 : r.int(low, high)))), profit: range(0, n).map(() => r.int(least, 100)) }
}
const ladder = (n) => ({ stores: range(0, n).map((i) => (i ? 0 : 1000)), needs: range(0, n).map((i) => range(0, n).map((j) => (i === j ? 2 + (i % 3) : i === j + 1 ? -3 : 0))), profit: range(0, n).map((j) => (j === n - 1 ? 100 : -(j % 4))) })
export default {
  level: 'very hard',
  sections: ['greedy', 'geometry'],
  call: {
    name: 'mostProfit',
    takes: {
      stores: { type: 'int[]', label: 'Stores', min: 0, max: 1000, least: 1, upTo: 40, most: 4 },
      needs: { type: 'int[][]', label: 'Needs, a row for each store', min: -100, max: 100, least: 1, upTo: 40, most: 4 },
      profit: { type: 'int[]', label: 'Profit of each product', min: -100, max: 100, least: 1, upTo: 40, most: 3 },
    },
    gives: 'double',
    valid({ stores, needs, profit }) {
      if (needs.length !== stores.length) return 'There has to be one row of needs for each store.'
      if (needs.some((row) => row.length !== profit.length)) return 'Each row of needs has to have one number for each product.'
    },
  },
  examples: [
    { in: { stores: [36, 28, 34], needs: [[3, 0], [1, 2], [2, 2]], profit: [8, 9] }, out: 147, why: '6 litres of product 0 and 11 of product 1 bring 48 and 99. Then stores 1 and 2 are empty. Making as much as possible of product 1 first would only bring 126.' },
    { in: { stores: [11, 0], needs: [[2, 1], [-3, 4]], profit: [-1, 6] }, out: 14, why: 'Product 1 needs material 1, and store 1 is empty. Product 0 costs money, but it leaves this material over: 4 litres of it give 12 kilograms, enough for 3 litres of product 1. That brings 18 - 4 = 14.' },
    { in: { stores: [7, 5], needs: [[2, 1], [1, 3]], profit: [3, 4] }, out: 12, why: 'The best plan is 3.2 litres of product 0 and 0.6 litres of product 1, which is 9.6 + 2.4. With whole litres only, 10 would be the most.' },
    { in: { stores: [7, 9], needs: [[2, -3], [-1, 1]], profit: [5, -2] }, out: -1, why: '3 litres of product 0 and 2 of product 1 together take nothing from store 0, put 1 kilogram into store 1 and bring 15 - 4 = 11. That can be repeated for ever.' },
  ],
  hidden: [
    { name: 'One store and one product', in: { stores: [7], needs: [[2]], profit: [3] }, breaks: 'Whole litres only. The best amount is 3.5 litres.' },
    { name: 'Everything costs money', in: { stores: [10, 10], needs: [[1, 2], [3, 1]], profit: [-2, -100] }, breaks: 'Making something at any price. The best plan is to make nothing, and it brings 0.' },
    { name: 'Products that bring nothing', in: { stores: [8, 6], needs: [[0, 2], [0, 3]], profit: [0, 4] }, breaks: 'A product without limit that brings 0. It makes the amount endless, but not the profit.' },
    { name: 'No store sets a limit', in: { stores: [5, 9], needs: [[-1, 2], [0, 4]], profit: [3, 7] }, breaks: 'Expecting a limit for each product. Product 0 takes from no store at all.', catches: ['Stops at a product without a limit'] },
    { name: 'Endless only together', in: { stores: [3, 4, 6], needs: [[1, -2, 1], [-2, 3, 1], [-1, -1, 2]], profit: [2, 1, 5] }, breaks: 'Looking at each product alone. Two of them leave over what the other one needs, so together they can go on for ever.', catches: ['Stops at a product without a limit', 'Makes only one product'] },
    { name: 'Two stores empty at the same time', in: { stores: [12, 8, 20], needs: [[3, 1], [2, 1], [1, 4]], profit: [5, 4] }, breaks: 'Equal shares. After 4 litres of product 0 two stores are empty at once, and the next step has the length 0.', catches: ['Stops when a step brings nothing'] },
    { name: 'All stores empty from the start', in: { stores: [0, 0, 0], needs: [[1, -2, 1], [-1, 3, -1], [2, 1, -1]], profit: [3, 2, 1] }, breaks: 'Steps of length 0. Without a rule for ties they can lead round in a circle for ever.' },
    { name: 'A loss that pays', in: { stores: [20, 0, 3], needs: [[2, 1, 1], [-4, 1, 3], [0, 2, -1]], profit: [-3, 8, 2] }, breaks: 'Leaving out what costs money. Product 0 fills the store that the others need.', catches: ['Leaves out products that cost money', 'Forgets what comes back into a store'] },
    { name: 'Steps that lead round in a circle', in: { stores: [0, 0, 0, 0, 66], needs: [[0, 0, 4, 2, 0, 0, -29, -7, 0, 0, 37, 0], [-2, 4, 0, 0, -8, 0, 0, 0, 2, 0, 0, 3], [0, 0, 0, 1, 0, 0, -5, -1, 0, 3, 2, 0], [-8, 0, 0, 0, -19, 3, 0, 0, 2, 0, 0, 33], [0, 0, 0, 1, 0, 0, 0, 1, 2, 0, 2, 2]], profit: [-7, 0, 0, 11, -61, 0, -94, -9, 15, 0, -36, -27] }, breaks: 'Always taking the column with the largest gain. With these numbers the same corner comes back after six steps of length 0.', catches: ['Stops when a step brings nothing'] },
    { name: 'By chance, seven of each', size: 7, make: (r, n) => factory(r, Math.min(n, 40), {}), breaks: 'Greedy plans. With seven products that share seven stores, the best one alone is seldom a part of the best plan.', catches: ['Makes the product with the best profit first', 'Makes the product that brings most in the end first', 'Makes only one product'] },
    { name: 'Largest size, each needs everything', size: 40, make: 'random', breaks: 'Trying all corners. Their number has 24 digits.', catches: ['try-every-corner'] },
    { name: 'Largest size, many empty stores', size: 40, make: (r, n) => factory(r, Math.min(n, 40), { low: -100, gaps: 0.8, empty: 0.25, least: -100 }), breaks: 'Ties. A quarter of the stores are empty from the start, so many steps have the length 0.', catches: ['try-every-corner', 'Stops when a step brings nothing', 'Forgets what comes back into a store'] },
    { name: 'Largest size, one feeds the next', size: 40, make: (r, n) => ladder(Math.min(n, 40)), breaks: 'Judging a product by its own profit. Only the last one brings something, and it needs all the others.', catches: ['try-every-corner', 'Leaves out products that cost money', 'Forgets what comes back into a store'] },
    { name: 'Largest size, no limit', size: 40, make: (r, n) => { const k = Math.min(n, 40), one = factory(r, k, { low: 1, least: 1 }); for (const i of range(0, k)) { one.needs[i][0] = i % 2 ? 50 : -50; one.needs[i][k - 1] = i % 2 ? -60 : 40 } return one }, breaks: 'An endless mixture of two products among forty. It is seen only at the end of many steps.', catches: ['try-every-corner', 'Stops at a product without a limit', 'Makes only one product'] },
  ],
  random(r, n) {
    if (n) return factory(r, Math.min(n, 40), {})
    const wide = r.int(1, 3), high = r.int(1, 4), low = r.pick([0, 0, -3, -5])
    return { stores: range(0, high).map(() => (r.chance(0.2) ? 0 : r.int(1, 20))), needs: range(0, high).map(() => range(0, wide).map(() => r.int(low, 6))), profit: range(0, wide).map(() => r.int(r.pick([-4, 1]), 9)) }
  },
  worst(n) {
    const k = Math.min(n, 40)
    return { stores: range(0, k).map((i) => 900 + ((i * 37) % 100)), needs: range(0, k).map((i) => range(0, k).map((j) => ((i + j) % k < 12 ? 1 + ((i * 31 + j * 17) % 100) : 0))), profit: range(0, k).map((j) => 50 + ((j * 29) % 51)) }
  },
  approaches: [{ code: { js: `
function mostProfit(stores, needs, profit) {
  const m = stores.length, n = profit.length;
  const table = [...needs.map((row, i) => [...row, stores[i]]), [...profit, 0]];
  // Number j is the amount of product j, number n + i is the rest in store i.
  const side = stores.map((_, i) => n + i), top = profit.map((_, j) => j);
  for (;;) {
    let c = -1, r = -1, least = 0;
    for (let j = 0; j < n; j++) {
      if (table[m][j] > 1e-9 && (c < 0 || top[j] < top[c])) c = j;                   //@ enter
    }
    if (c < 0) return 0 - table[m][n];   //@ done
    for (let i = 0; i < m; i++) {
      if (table[i][c] < 1e-9) continue;  // this amount does not shrink
      const size = table[i][n] / table[i][c];                //@ leave
      if (r < 0 || size < least - 1e-9 || (size < least + 1e-9 && side[i] < side[r])) {
        r = i;                           //@ leave
        least = size;                    //@ leave
      }
    }
    if (r < 0) return -1;                //@ free

    const pivot = table[r][c];
    for (let i = 0; i <= m; i++) {
      if (i === r) continue;
      const f = table[i][c] / pivot;
      for (let j = 0; j <= n; j++) table[i][j] -= f * table[r][j];                   //@ swap
      table[i][c] = -f;                  //@ swap
    }
    for (let j = 0; j <= n; j++) table[r][j] /= pivot;       //@ swap
    table[r][c] = 1 / pivot;             //@ swap
    [side[r], top[c]] = [top[c], side[r]];                   //@ swap
  }
}
` } }],
}
