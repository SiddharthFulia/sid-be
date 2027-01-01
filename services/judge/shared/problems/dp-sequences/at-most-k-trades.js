// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['dp-grids'],
  call: {
    name: 'largestTradeGain',
    takes: {
      price: { type: 'int[]', label: 'Price on each day', min: 0, max: 1000, least: 1, upTo: 1000, most: 7 },
      permits: { type: 'int', label: 'Permits', min: 1, max: 20, most: 3 },
    },
    gives: 'int',
  },
  examples: [
    { in: { price: [1, 6, 5, 2, 9, 1, 8], permits: 2 }, out: 15, why: 'Keep the first load from 1 to 9, straight through the dip, and the second from 1 to 8: 8 + 7 = 15. The two largest rises alone are only 7 + 7.' },
    { in: { price: [1, 6, 2, 9], permits: 2 }, out: 12, why: '5 + 7 = 12. Whoever takes the largest single gain first, from 1 to 9, has nothing left for the second permit.' },
    { in: { price: [2, 4, 7], permits: 3 }, out: 5, why: 'One trade from 2 to 7 is enough. The other two permits stay unused.' },
  ],
  cases: [
    { name: 'One day', in: { price: [7], permits: 2 } },
    { name: 'Falling all the time', in: { price: [9, 7, 4, 1], permits: 2 } },
    { name: 'Only one permit', in: { price: [1, 6, 5, 2, 9, 1, 8], permits: 1 } },
    { name: 'A permit for each rise', in: { price: [1, 6, 5, 2, 9, 1, 8], permits: 3 } },
    { name: 'More permits than days', in: { price: [3, 8], permits: 3 } },
    { name: 'Three rises, two dips of the same size', in: { price: [2, 5, 4, 7, 6, 9], permits: 2 } },
    { name: 'Sell and buy on neighbouring days', in: { price: [2, 9, 1, 8], permits: 2 } },
    { name: 'The price stays the same', in: { price: [5, 5, 5], permits: 1 } },
    { name: 'A small dip, two large rises', in: { price: [1, 8, 7, 9, 0, 6], permits: 2 } },
  ],
  large: [200, 1000],
  random(r, n = null) {
    if (!n) return { price: r.ints(r.int(1, 7), 0, 9), permits: r.int(1, 3) }
    return { price: r.ints(n, 0, 1000), permits: r.int(15, 20) }
  },
  worst: (n) => ({ price: range(0, n).map((d) => Math.floor((d * 1000) / n)), permits: 20 }),
  approaches: [{ code: { js: `
function largestTradeGain(price, permits) {
  let above = new Array(price.length).fill(0);       //@ begin
  for (let t = 1; t <= permits; t++) {
    const row = [0];                                 //@ row
    let purse = -price[0];                           //@ row
    for (let d = 1; d < price.length; d++) {
      row.push(Math.max(row[d - 1], purse + price[d]));   //@ sell
      purse = Math.max(purse, above[d] - price[d]);  //@ buy
    }
    above = row;
  }
  return above[price.length - 1];                    //@ end
}
` } }],
}
