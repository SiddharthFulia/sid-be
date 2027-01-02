// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const P = 1000003
const MOST = 1000000000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const total = (xs) => xs.reduce((a, b) => a + b, 0)
const TWELVE = [827, 828, 829, 830, 831, 832, 833, 834, 835, 836, 837, 848]
const product = (a, b, from) => {
  const long = (row) => BigInt(`0x${[...row].reverse().map((x) => x.toString(16).padStart(14, '0')).join('')}`)
  const text = (long(a) * long(b)).toString(16).padStart(14 * (a.length + b.length), '0'), out = []
  for (let i = from; i < a.length + b.length - 1; i += 2) out.push(Number(BigInt(`0x${text.slice(text.length - 14 * (i + 1), text.length - 14 * i)}`) % BigInt(P)))
  return out
}
const byFraction = ({ coins, price }) => {
  let above = [1], below = coins.reduce((row, c) => range(0, row.length + c).map((s) => ((row[s] ?? 0) - (row[s - c] ?? 0)) % P), [1]).map((x) => (x + P) % P)
  for (let n = price; n > 0; n = Math.floor(n / 2)) {
    const mirror = below.map((x, i) => (i % 2 && x ? P - x : x))
    above = product(above, mirror, n % 2)
    below = product(below, mirror, 0)
  }
  return above[0] ?? 0
}
export default {
  level: 'very hard',
  sections: ['dp-grids', 'dp-advanced'],
  call: {
    name: 'waysToPay',
    takes: {
      coins: { type: 'int[]', label: 'Kinds of coins', min: 1, max: 10000, least: 1, upTo: 12, most: 4 },
      price: { type: 'long', label: 'Price', min: 0, max: MOST, most: 30 },
    },
    gives: 'int',
    valid: ({ coins }) => (new Set(coins).size < coins.length ? 'No kind of coin may stand in the list twice.' : total(coins) > 10000 ? 'All kinds together may be worth at most 10,000.' : undefined),
  },
  examples: [
    { in: { coins: [2, 3, 7], price: 24 }, out: 11, why: 'Without a 7 there are 5 ways, from twelve 2s to eight 3s. With one 7 there are 3 more, with two 7s 2 more, and with three 7s the last one: 7 + 7 + 7 + 3.' },
    { in: { coins: [5, 1], price: 13 }, out: 3, why: 'No 5, one 5 or two of them, and the rest in 1s.' },
    { in: { coins: [6, 4, 10], price: 27 }, out: 0, why: 'All kinds are even, so no odd price can be paid.' },
  ],
  hidden: [
    { name: 'Nothing to pay', in: { coins: [5, 3], price: 0 }, breaks: 'Saying 0. Paying nothing is one way, and all other ways grow out of it.' },
    { name: 'The price is a coin', in: { coins: [9, 4, 13], price: 13 }, breaks: 'Stopping when the price is 1. Then the last coins that were put aside are never counted.', catches: ['Stops when the price is 1'] },
    { name: 'Two kinds odd at once', in: { coins: [1, 3], price: 4 }, breaks: 'Putting only one coin aside. For 1 + 3 it has to be one of each kind.', catches: ['Puts only one coin aside'] },
    { name: 'Odd all the way down', in: { coins: [1, 4, 6], price: 31 }, breaks: 'Keeping the even places also when the price is odd. 31, 15, 7, 3 and 1 all need the odd ones.', catches: ['Always keeps the even places', 'Stops when the price is 1'] },
    { name: 'More than one of a kind', in: { coins: [3, 5, 8], price: 48 }, breaks: 'Using each kind once at most. All three coins together are only worth 16.', catches: ['Uses each kind at most once', 'Counts every order of the coins'] },
    { name: 'As many ways as the prime', in: { coins: [1, 2], price: 2000004 }, breaks: 'Forgetting the remainder. There are exactly 1,000,003 ways, so 0 is left.' },
    { name: 'A longer price', in: { coins: [1, 5, 10, 25, 50, 100], price: 200000 }, breaks: 'Taking the remainder only at the end. In each round the numbers can get 64 times as large, and after nine rounds they are above 2^53.', catches: ['Takes the remainder only at the end'] },
    { name: 'The dearest palace, one large coin', size: MOST, make: (r, n) => ({ coins: [10000], price: n - (n % 10000) }), want: () => 1, breaks: 'Going from price to price, though there is only one way.', catches: ['price-by-price'] },
    { name: 'The dearest palace in 1, 2 and 3', size: MOST, make: (r, n) => ({ coins: [3, 1, 2], price: n }), want: ({ price }) => Number(((BigInt(price) + 3n) ** 2n + 6n) / 12n % BigInt(P)), breaks: 'Going from price to price. The number of ways has 29 digits before the remainder is taken.', catches: ['price-by-price', 'Takes the remainder only at the end'] },
    { name: 'A large price that is never met', size: MOST - 1, make: (r, n) => ({ coins: [2, 4, 6, 10, 200], price: n - 1 + (n % 2) }), want: () => 0, breaks: 'Keeping the even places for an odd price. It cannot be paid with even coins.', catches: ['price-by-price', 'Always keeps the even places'] },
    { name: 'Some kinds by chance, a large price', size: MOST, make: (r, n) => { const coins = new Set(); while (coins.size < 5) coins.add(r.int(1, 60)); return { coins: [...coins], price: r.int(Math.floor(n / 2), n) } }, want: byFraction, breaks: 'Whatever goes wrong only after many rounds.', catches: ['price-by-price', 'Takes the remainder only at the end'] },
    { name: 'The dearest palace, twelve kinds', size: MOST, make: (r, n) => ({ coins: TWELVE, price: n }), want: byFraction, breaks: 'Asking for each price alone. In every round there are up to 10,000 prices, and each one asks for thousands of others.', catches: ['price-by-price', 'ask-for-the-halves'] },
  ],
  random: (r, n = r.int(0, 30)) => {
    const coins = new Set(), kinds = r.int(1, 4)
    while (coins.size < kinds) coins.add(r.int(1, 12))
    return { coins: [...coins], price: Math.min(n, 5000) }
  },
  approaches: [{ code: { js: `
const P = 1000003;

function waysToPay(coins, price) {
  let need = [1];                                    // place j: how often price - j is needed   //@ begin
  while (price > 0) {
    for (const coin of coins) {
      const wide = new Array(need.length + coin).fill(0);
      for (let j = 0; j < need.length; j++) {
        wide[j] += need[j];                          //@ aside
        wide[j + coin] += need[j];                   //@ aside
      }
      need = wide;
    }
    const half = [];
    for (let j = price % 2; j < need.length; j += 2) {
      half.push(need[j] % P);                        //@ halve
    }
    need = half;                                     //@ halve
    price = Math.floor(price / 2);                   //@ halve
  }
  return need[0];                                    //@ end
}
` } }],
}
