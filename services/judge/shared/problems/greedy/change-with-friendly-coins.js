// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'fewestCoins',
    takes: {
      coins: { type: 'int[]', label: 'Coin values', min: 1, max: 10000000, least: 1, upTo: 24, most: 4 },
      amount: { type: 'int', label: 'Amount', min: 0, max: 10000000, most: 20 },
    },
    gives: 'int',
    valid({ coins }) {
      if (coins[0] !== 1) return 'The first coin has to be worth 1.'
      const odd = coins.findIndex((c, i) => i && (c <= coins[i - 1] || c % coins[i - 1]))
      if (odd > 0) return `${coins[odd]} is not worth a whole number of ${coins[odd - 1]}s. Each coin has to be a multiple of the one before.`
    },
  },
  examples: [
    { in: { coins: [1, 3, 6], amount: 17 }, out: 5, why: '6 + 6 + 3 + 1 + 1 = 17.' },
    { in: { coins: [1, 5, 20], amount: 19 }, out: 7, why: 'The 20 is too large by one. 5 + 5 + 5 and four single ones are seven coins.' },
    { in: { coins: [1, 2, 8], amount: 10 }, out: 2, why: '8 + 2. Five coins of 2 would be right too, but that is more.' },
  ],
  cases: [
    { name: 'Nothing to pay', in: { coins: [1, 4], amount: 0 } },
    { name: 'Only coins of 1', in: { coins: [1], amount: 9 } },
    { name: 'Exactly the largest coin', in: { coins: [1, 2, 10], amount: 10 } },
    { name: 'Many of the largest', in: { coins: [1, 2, 4], amount: 20 } },
    { name: 'The large coins are too large', in: { coins: [1, 10, 1000, 100000], amount: 35 } },
    { name: 'One less than a coin', in: { coins: [1, 2, 4, 8], amount: 15 } },
    { name: 'A middle coin is not needed', in: { coins: [1, 3, 9], amount: 19 } },
    { name: 'Nines in every place', in: { coins: [1, 10, 100, 1000, 10000], amount: 99999 } },
    { name: 'A coin far larger than the amount', in: { coins: [1, 10000000], amount: 8 } },
  ],
  large: [1000, 100000, 10000000],
  random(r, n = null) {
    const coins = [1], most = n ? 24 : r.int(1, 4), top = n ?? 12
    while (coins.length < most) { const next = coins.at(-1) * r.pick(n ? [2, 3, 5] : [2, 2, 3, 4]); if (next > top) break; coins.push(next) }
    return { coins, amount: n ? r.int(Math.floor(n * 0.9), n) : r.int(0, 20) }
  },
  worst(n) {
    const coins = [1]
    while (coins.at(-1) * 2 <= n) coins.push(coins.at(-1) * 2)
    return { coins, amount: n }
  },
  approaches: [{ code: { js: `
function fewestCoins(coins, amount) {
  let rest = amount, count = 0;                  //@ begin
  for (let k = coins.length - 1; k >= 0; k--) {
    count += Math.floor(rest / coins[k]);        //@ fit
    rest %= coins[k];                            //@ rest
  }
  return count;                                  //@ end
}
` } }],
}
