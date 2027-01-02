// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const P = 7340033
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const fill = (n, f) => Array.from({ length: n }, (_, i) => f(i))
export default {
  level: 'very hard',
  sections: ['dp-advanced'],
  time: 3000,
  call: {
    name: 'waysForEachPrice',
    takes: {
      rolls: { type: 'int[]', label: 'Rolls for each price', min: 0, max: P - 1, least: 1, upTo: 100000, most: 3 },
      drinks: { type: 'int[]', label: 'Drinks for each price', min: 0, max: P - 1, least: 1, upTo: 100000, most: 2 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { rolls: [3, 1, 2], drinks: [1, 4] }, out: [3, 13, 6, 8], why: 'For 1 cent there are 3 · 4 breakfasts with a free roll and 1 · 1 with a free drink, together 13. For 3 cents only the 2 rolls with the 4 drinks.' },
    { in: { rolls: [2, 0, 5], drinks: [3, 1] }, out: [6, 2, 15, 5], why: 'For 2 cents there are only the 5 dearest rolls with the 3 free drinks. No roll costs 1 cent, so none goes with the drink for 1 cent.' },
    { in: { rolls: [9000], drinks: [900, 1] }, out: [759967, 9000], why: 'For 0 cents there are 9000 · 900 = 8,100,000 breakfasts. That is more than the prime, and the remainder is 759,967.' },
    { in: { rolls: [4, 6, 0], drinks: [0, 2] }, out: [0, 8, 12, 0], why: 'No roll costs 2 cents. Still the list has its place for 3 cents, with a 0.' },
  ],
  hidden: [
    { name: 'One price each', in: { rolls: [5], drinks: [7] }, breaks: 'Halving a row that has a single place. Here nothing is to be folded, and the answer is 35.' },
    { name: 'Nothing for the highest price', in: { rolls: [2, 0, 0], drinks: [1, 3, 0] }, breaks: 'Cutting off the zeros at the end. Five prices are possible, so five places are asked for.', catches: ['Cuts off the zeros at the end'] },
    { name: 'Eight places exactly', in: { rolls: [1, 2, 3, 4, 5], drinks: [6, 7, 8, 9] }, breaks: 'Leaving out the division at the end. The answer has exactly 8 places, and without it each count is 8 times too large.', catches: ['Forgets to divide by the number of points'] },
    { name: 'One place more than eight', in: { rolls: [9, 1, 1, 1, 2], drinks: [3, 1, 1, 1, 4] }, breaks: 'Taking 8 points for 9 places. The breakfasts for 8 cents are then added to the free ones.', catches: ['Makes the circle as long as one list'] },
    { name: 'The largest counts', in: { rolls: [7340032, 7340032, 7340032], drinks: [7340032, 7340032] }, breaks: 'Products in 32 bits, or a difference that stays below 0. Each count is −1 by this prime, so the answer is 1, 2, 2, 1.', catches: ['Forgets to divide by the number of points'] },
    { name: 'Only the dearest', in: { rolls: [0, 0, 0, 0, 0, 1], drinks: [0, 0, 0, 1] }, breaks: 'Multiplying what stands at the same place. There only zeros meet, but one breakfast costs 8 cents.', catches: ['Multiplies place by place'] },
    { name: 'One price of rolls, four of drinks', in: { rolls: [2], drinks: [1, 3, 5, 7] }, breaks: 'Choosing the number of points by the rolls alone. They have a single place, the answer has four.', catches: ['Measures only the first list'] },
    { name: 'The dearest drink', in: { rolls: [0, 1], drinks: [0, 0, 0, 0, 0, 0, 1] }, breaks: 'The same trap with zeros: the only breakfast costs 7 cents, and a circle for two rolls has no such place.', catches: ['Measures only the first list', 'Multiplies place by place'] },
    { name: 'Nothing to buy', in: { rolls: [0, 0, 0], drinks: [0, 0] }, breaks: 'Returning an empty list because all coefficients are 0. Four places are asked for.', catches: ['Cuts off the zeros at the end'] },
    { name: 'Three thousand prices, by chance', size: 3000, make: 'random', breaks: 'Working with decimals. The sums have up to 17 digits before the remainder is taken, one or two too many.', catches: ['Works with sines and cosines', 'Leaves remainders below 0'] },
    { name: 'A long list and a short one', size: 100000, make: (r, n) => ({ rolls: r.ints(n, 0, P - 1), drinks: r.ints(Math.min(20, n), 0, P - 1) }), breaks: 'Taking the size from one list and assuming that the other is as long.', catches: ['Multiplies place by place', 'Leaves remainders below 0'] },
    { name: 'A short list and a long one', size: 100000, make: (r, n) => ({ rolls: r.ints(Math.min(20, n), 0, P - 1), drinks: r.ints(n, 0, P - 1) }), breaks: 'The same the other way round. Here the drinks are the long list.', catches: ['Measures only the first list', 'Multiplies place by place'] },
    { name: 'Largest size, all counts at the top', size: 100000, make: (r, n) => ({ rolls: Array(n).fill(P - 1), drinks: Array(n).fill(P - 1) }), want: ({ rolls: { length: n } }) => range(0, 2 * n - 1).map((i) => Math.min(i + 1, 2 * n - 1 - i)), breaks: 'Every roll with every drink. 10 billion products are far too many.', catches: ['every-pair', 'Works with sines and cosines'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'The same number of products, and every mistake with the length of the circle.', catches: ['every-pair', 'Makes the circle as long as one list', 'Works with sines and cosines'] },
  ],
  random: (r, n) => {
    if (n) return { rolls: r.ints(n, 0, P - 1), drinks: r.ints(n, 0, P - 1) }
    const top = r.pick([3, 9, 9, 99])
    return { rolls: r.ints(r.int(1, 3), 0, top), drinks: r.ints(r.int(1, 2), 0, top) }
  },
  worst: (n) => ({ rolls: Array.from({ length: n }, (_, i) => P - 1 - (i % 7)), drinks: Array.from({ length: n }, (_, i) => P - 1 - (i % 5)) }),
  approaches: [{ code: { js: `
const P = 7340033;

function power(base, exponent) {
  let result = 1;
  for (let e = exponent; e > 0; e = Math.floor(e / 2)) {
    if (e % 2 === 1) result = result * base % P;
    base = base * base % P;
  }
  return result;
}

function fold(row, powers) {
  const n = row.length, half = n / 2;
  for (let step = 1; step < n; step *= 2) {
    const next = new Array(n);
    for (let i = 0; i < half; i++) {
      const a = row[i], b = row[i + half];
      next[2 * i] = (a + b) % P;                             //@ fold
      next[2 * i + 1] = (a - b + P) * powers[i - i % step] % P;   //@ fold
    }
    row = next;
  }
  return row;
}

function unfold(row, inverses) {
  const n = row.length, half = n / 2;
  for (let step = half; step >= 1; step /= 2) {
    const next = new Array(n);
    for (let i = 0; i < half; i++) {
      const a = row[2 * i], b = row[2 * i + 1] * inverses[i - i % step] % P;
      next[i] = (a + b) % P;                                 //@ unfold
      next[i + half] = (a - b + P) % P;                      //@ unfold
    }
    row = next;
  }
  return row;
}

function padded(list, n) {
  const row = new Array(n).fill(0);
  for (let i = 0; i < list.length; i++) row[i] = list[i];
  return row;
}

function waysForEachPrice(rolls, drinks) {
  const length = rolls.length + drinks.length - 1;           //@ size
  let n = 1;                                                 //@ size
  while (n < length) n *= 2;                                 //@ size
  const w = power(3, (P - 1) / n);                           //@ points
  const powers = new Array(n).fill(1), inverses = new Array(n).fill(1);   //@ points
  for (let i = 1; i < n; i++) powers[i] = powers[i - 1] * w % P;          //@ points
  for (let i = 1; i < n; i++) inverses[i] = powers[n - i];
  const a = fold(padded(rolls, n), powers);
  const b = fold(padded(drinks, n), powers);
  let row = a.map((x, i) => x * b[i] % P);                   //@ times
  row = unfold(row, inverses);
  const share = power(n, P - 2);                             //@ share
  return row.slice(0, length).map((x) => x * share % P);     //@ end
}
` } }],
}
