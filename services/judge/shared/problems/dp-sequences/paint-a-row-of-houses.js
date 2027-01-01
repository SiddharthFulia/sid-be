// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'cheapestPainting',
    takes: { price: { type: 'int[][]', label: 'Price of each house and colour', min: 0, max: 1000, least: 1, upTo: 1000, most: 5 } },
    gives: 'int',
    valid({ price }) {
      const k = price[0].length
      if (price.some((row) => row.length !== k)) return 'Every house needs a price for the same number of colours.'
      if (k < 2 || k > 100) return 'There have to be 2 to 100 colours.'
      return undefined
    },
  },
  examples: [
    { in: { price: [[5, 6, 9], [2, 8, 9], [7, 3, 4], [6, 4, 9]] }, out: 16, why: 'Colours 1, 0, 2, 1 cost 6 + 2 + 4 + 4. The first house is not painted in its cheapest colour, so that the second one can be.' },
    { in: { price: [[3, 1], [2, 9], [8, 4]] }, out: 7, why: 'With two colours they have to take turns: 1, 0, 1 costs 1 + 2 + 4, and 0, 1, 0 costs 20.' },
    { in: { price: [[7, 7, 2, 7]] }, out: 2, why: 'A single house has no neighbour, so it gets its cheapest colour.' },
  ],
  cases: [
    { name: 'One house, two colours', in: { price: [[4, 9]] } },
    { name: 'All prices alike', in: { price: [[2, 2, 2], [2, 2, 2], [2, 2, 2]] } },
    { name: 'One colour is always cheapest', in: { price: [[1, 5, 6], [1, 6, 5], [1, 5, 6]] } },
    { name: 'Two colours, the first is dear', in: { price: [[9, 1], [1, 9], [9, 1], [1, 9]] } },
    { name: 'The cheap colour comes later', in: { price: [[3, 4, 9], [0, 9, 9]] } },
    { name: 'Two colours equally cheap', in: { price: [[2, 2, 9], [1, 1, 9], [4, 9, 9]] } },
    { name: 'The first and the last look alike', in: { price: [[0, 9, 9], [9, 0, 9], [0, 9, 9]] } },
    { name: 'Three colours have to be mixed', in: { price: [[1, 9, 9], [9, 1, 9], [9, 9, 1]] } },
    { name: 'Highest and lowest price', in: { price: [[1000, 0], [1000, 0]] } },
    { name: 'The second choice is needed at the end', in: { price: [[7, 0], [5, 10], [3, 17]] } },
  ],
  large: [100, 1000],
  random(r, n = null) {
    const k = n ? Math.min(100, Math.max(2, Math.ceil(n / 10))) : r.int(2, 4), most = n ? 1000 : r.pick([4, 9, 20])
    return { price: r.list(n ?? r.int(1, 5), () => r.ints(k, 0, most)) }
  },
  worst: (n) => ({ price: range(0, n).map((h) => range(0, Math.min(100, Math.max(3, n))).map((c) => (h * 37 + c * 61 + h * c * 7) % 1001)) }),
  approaches: [{ code: { js: `
function cheapestPainting(price) {
  let low = 0, second = 0, lowColour = -1;           //@ begin
  for (const row of price) {
    let newLow = Infinity, newSecond = Infinity, newColour = -1;
    for (let colour = 0; colour < row.length; colour++) {
      const total = row[colour] + (colour === lowColour ? second : low);   //@ add
      if (total < newLow) {                          //@ keep
        newSecond = newLow;
        newLow = total;                              //@ keep
        newColour = colour;
      } else if (total < newSecond) {                //@ keep
        newSecond = total;                           //@ keep
      }
    }
    [low, second, lowColour] = [newLow, newSecond, newColour];   //@ write
  }
  return low;                                        //@ end
}
` } }],
}
