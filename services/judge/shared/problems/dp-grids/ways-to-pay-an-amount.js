// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'countWays',
    takes: {
      coins: { type: 'int[]', label: 'Coin values', min: 1, max: 10000, least: 1, upTo: 6, most: 4 },
      amount: { type: 'int', label: 'Amount', min: 0, max: 10000, most: 8 },
    },
    gives: 'long',
    valid: ({ coins }) => (new Set(coins).size < coins.length ? 'Coin values: no value may stand there twice.' : undefined),
  },
  examples: [
    { in: { coins: [3, 2, 4], amount: 6 }, out: 3, why: '3 + 3, 2 + 2 + 2 and 2 + 4. The 2 and the 4 in the other order would be the same coins.' },
    { in: { coins: [5, 1], amount: 7 }, out: 2, why: '5 + 1 + 1, or seven coins of 1. Whether the 5 comes first, in the middle or last makes no difference.' },
    { in: { coins: [4, 6], amount: 7 }, out: 0, why: 'With one coin 3 or 1 is missing, and two coins are at least 8.' },
    { in: { coins: [3], amount: 0 }, out: 1, why: 'The bus is free today. You put down nothing, and that is one way.' },
  ],
  hidden: [
    { name: 'Nothing to pay, two values', in: { coins: [7, 3], amount: 0 }, breaks: 'Code that says that the amount 0 cannot be paid.', catches: ['Says that the amount 0 cannot be paid'] },
    { name: 'One value that fits', in: { coins: [4], amount: 8 }, breaks: 'Code that uses each value at most once.', catches: ['Uses each value at most once'] },
    { name: 'One value that does not fit', in: { coins: [5], amount: 7 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Every coin is too large', in: { coins: [7, 9], amount: 5 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Even values, odd amount', in: { coins: [2, 4, 6], amount: 7 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The first sample, values turned round', in: { coins: [4, 2, 3], amount: 6 }, breaks: 'Code that counts every order of the coins.', catches: ['Counts every order of the coins', 'Uses each value at most once'] },
    { name: 'With a 1 every amount works', in: { coins: [5, 3, 1], amount: 8 }, breaks: 'Code that counts every order of the coins, or that uses each value at most once.', catches: ['Counts every order of the coins', 'Uses each value at most once'] },
    { name: 'One coin pays it all', in: { coins: [2, 8, 7], amount: 8 }, breaks: 'Code that uses each value at most once.', catches: ['Uses each value at most once'] },
    { name: 'All six values', in: { coins: [1, 2, 3, 4, 5, 6], amount: 12 }, breaks: 'Code that counts every order of the coins, or that uses each value at most once.', catches: ['Counts every order of the coins', 'Uses each value at most once'] },
    { name: 'The largest coin and amount', in: { coins: [2500, 10000, 4000], amount: 10000 }, breaks: 'Code that uses each value at most once.', catches: ['Uses each value at most once'] },
    { name: 'Billions of ways', size: 1000, make: () => ({ coins: [1, 2, 3, 4, 5, 6], amount: 1000 }), breaks: 'Code that counts with 32 bits. Here there are more than 12 billion ways.', catches: ['how-many-of-each-value', 'Counts with 32 bits'] },
    { name: 'Random, size 10,000', size: 10000, make: 'random', breaks: 'Ways that are right but too slow. “Try how many coins of each value” runs out of time here.', catches: ['how-many-of-each-value', 'Counts every order of the coins', 'Uses each value at most once', 'Counts with 32 bits'] },
    { name: 'Hardest, size 10,000', size: 10000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try how many coins of each value” runs out of time here.', catches: ['how-many-of-each-value', 'Counts every order of the coins', 'Uses each value at most once', 'Counts with 32 bits'] },
  ],
  random: (r, n) => (n
    ? { coins: r.shuffle(upTo(7)).slice(0, 6).map((x) => x + 1), amount: n }
    : { coins: r.shuffle(upTo(r.pick([4, 7]))).slice(0, r.int(1, 4)).map((x) => x + 1), amount: r.int(0, 8) }),
  worst: (n) => ({ coins: upTo(6).map((i) => i + 1), amount: n }),
  approaches: [{ code: { js: `
function countWays(coins, amount) {
  const ways = new Array(amount + 1).fill(0);
  ways[0] = 1;                               //@ begin
  for (const coin of coins) {                //@ value
    for (let a = coin; a <= amount; a++) {
      ways[a] += ways[a - coin];             //@ add
    }
  }
  return ways[amount];                       //@ end
}
` } }],
}
