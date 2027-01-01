// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const NONE = Infinity
const least = (coins, amount) => {
  const fewest = [0]
  for (let a = 1; a <= amount; a++) fewest.push(Math.min(NONE, ...coins.filter((c) => c <= a).map((c) => fewest[a - c] + 1)))
  return fewest
}
export default {
  level: 'medium',
  call: {
    name: 'fewestCoins',
    takes: {
      coins: { type: 'int[]', label: 'Coin values', min: 1, max: 10000, least: 1, upTo: 12, most: 4 },
      amount: { type: 'int', label: 'Amount', min: 0, max: 10000, most: 9 },
    },
    gives: 'int',
    valid: ({ coins }) => (new Set(coins).size < coins.length ? 'Coin values: each value may come only once.' : undefined),
  },
  examples: [
    { in: { coins: [3, 4, 6], amount: 8 }, out: 2, why: '4 + 4. If you begin with the 6, the 2 that is left cannot be paid.' },
    { in: { coins: [5, 4, 1], amount: 8 }, out: 2, why: '4 + 4. With the 5 first it takes four coins: 5 + 1 + 1 + 1.' },
    { in: { coins: [4, 6], amount: 9 }, out: -1, why: 'Sums of 4 and 6 are always even, so 9 cannot be made.' },
  ],
  cases: [
    { name: 'Nothing to pay', in: { coins: [5, 2], amount: 0 } },
    { name: 'Exactly one coin', in: { coins: [2, 7, 9], amount: 7 } },
    { name: 'Every coin is too large', in: { coins: [5, 9], amount: 4 } },
    { name: 'Only one value', in: { coins: [3], amount: 9 } },
    { name: 'One value, and it does not fit', in: { coins: [3], amount: 8 } },
    { name: 'Large and middle coins together', in: { coins: [1, 7, 10], amount: 24 } },
    { name: 'Three middle ones beat the largest', in: { coins: [2, 5, 6], amount: 15 } },
    { name: 'All three values are needed', in: { coins: [4, 6, 9], amount: 19 } },
    { name: 'The largest is useless', in: { coins: [2, 6, 9], amount: 10 } },
    { name: 'A coin as large as the amount', in: { coins: [10000, 3], amount: 10000 } },
  ],
  large: [500, 10000],
  random: (r, n) => (n
    ? { coins: r.shuffle(upTo(Math.floor(n / 3) + 12)).slice(0, 12).map((x) => x + 2), amount: n }
    : { coins: r.shuffle(upTo(r.pick([4, 7, 9]))).slice(0, r.int(1, 4)).map((x) => x + 1), amount: r.int(0, 9) }),
  worst: (n) => ({ coins: upTo(12).map((i) => i + 1), amount: n }),
  approaches: [{ code: { js: `
function fewestCoins(coins, amount) {
  const never = amount + 1;
  const fewest = [0];                                    //@ begin
  for (let a = 1; a <= amount; a++) {
    let best = never;
    for (const coin of coins) {
      if (coin <= a) best = Math.min(best, fewest[a - coin] + 1);   //@ look
    }
    fewest.push(best);                                   //@ write
  }
  return fewest[amount] < never ? fewest[amount] : -1;   //@ end
}
` } }],
}
