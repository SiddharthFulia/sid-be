// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const oddOnes = (coins) => coins.flatMap((c, i) => (i % 2 ? [] : [{ step: i + 1, coins: c }]))
const xorOdd = (coins) => oddOnes(coins).reduce((x, s) => x ^ s.coins, 0)
export default {
  level: 'very hard',
  call: {
    name: 'canLenaWin',
    takes: { coins: { type: 'int[]', label: 'Coins, from step 1 up', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 5 } },
    gives: 'bool',
    valid: ({ coins }) => (coins.some((c) => c > 0) ? undefined : 'At least one coin has to lie on the stairs.'),
  },
  examples: [
    { in: { coins: [2, 2, 1] }, out: true, why: 'Lena puts 1 coin of step 1 on the street. Now 1, 2 and 1 coins lie on the steps, and she has a good answer to every move of Max.' },
    { in: { coins: [0, 3] }, out: false, why: 'All coins lie on step 2. Whatever Lena brings down to step 1, Max puts on the street at once. So he also moves the last one.' },
    { in: { coins: [0, 0, 2] }, out: true, why: 'Lena carries both coins from step 3 to step 2. Now Max stands before a staircase like the one Lena had in the example above.' },
    { in: { coins: [1, 0, 2, 1, 3] }, out: false, why: 'The odd steps hold 1, 2 and 3 coins, and 3 is 1 + 2. So each part has a partner on another odd step, and Max always has an answer. The coin on step 4 changes nothing.' },
  ],
  cases: [
    { name: 'A single step', in: { coins: [4] } },
    { name: 'One coin on step 4', in: { coins: [0, 0, 0, 1] } },
    { name: 'One coin on every step', in: { coins: [1, 1, 1, 1] } },
    { name: 'Only even steps', in: { coins: [0, 2, 0, 3] } },
    { name: 'The same on steps 1 and 3', in: { coins: [3, 0, 3, 2] } },
    { name: 'Three equal odd steps', in: { coins: [1, 0, 1, 0, 1] } },
    { name: 'Six steps, 2, 3 and 1 on the odd ones', in: { coins: [2, 1, 3, 0, 1, 1] } },
    { name: 'One coin more on step 5', in: { coins: [1, 0, 1, 1, 1, 1] } },
    { name: 'A single step with 536,870,912', in: { coins: [536870912] } },
    { name: 'Seven steps with a single gap', in: { coins: [1, 1, 1, 0, 1, 0, 1] } },
  ],
  large: [16, 100000],
  random(r, size) {
    const n = size ?? r.int(1, 5), odd = r.chance(0.5)
    const coins = size ? r.ints(n, 0, odd ? 536870911 : 1000000000) : r.ints(n, 0, n > 3 ? 2 : 3)
    if (odd) { coins[0] ^= xorOdd(coins); if (size && r.chance(0.3)) coins[0] ^= 2 ** r.int(0, 28) }
    if (!coins.some(Boolean)) coins[r.int(0, n - 1)] = r.int(1, 3)
    return { coins }
  },
  worst: (n) => ({ coins: Array.from({ length: n }, (_, i) => 1000000000 - (i >> 2)) }),
  approaches: [{ code: { js: `
function canLenaWin(coins) {
  let x = 0;                                           //@ begin
  for (let i = 0; i < coins.length; i += 2) {
    x ^= coins[i];                                     //@ take
  }
  return x !== 0;                                      //@ end
}
` } }],
}
