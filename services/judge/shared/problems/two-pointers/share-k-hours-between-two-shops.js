// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const totalsOf = (pays) => pays.reduce((s, x) => (s.push(s.at(-1) + x), s), [0])
const falling = (xs) => xs.sort((a, b) => b - a)
export default {
  level: 'medium',
  sections: ['dp-advanced', 'greedy'],
  call: {
    name: 'bestTotals',
    takes: {
      bakery: { type: 'int[]', label: 'Bakery, total for x hours', min: -50000000, max: 50000000, least: 1, upTo: 100001, most: 6 },
      florist: { type: 'int[]', label: 'Florist, total for x hours', min: -50000000, max: 50000000, least: 1, upTo: 100001, most: 6 },
    },
    gives: 'int[]',
    valid: ({ bakery, florist }) => {
      for (const [name, totals] of [['bakery', bakery], ['florist', florist]]) {
        if (totals[0] !== 0) return `The list of the ${name} has to begin with 0, for 0 hours.`
        for (let x = 1; x < totals.length; x++) {
          const pay = totals[x] - totals[x - 1]
          if (Math.abs(pay) > 500) return `In the ${name} a single hour brings between -500 and 500.`
          if (x > 1 && pay > totals[x - 1] - totals[x - 2]) return `In the ${name} hour ${x} brings more than hour ${x - 1}. That is not allowed.`
        }
      }
      return undefined
    },
  },
  examples: [
    { in: { bakery: [0, 9, 15, 16, 14], florist: [0, 7, 14, 17] }, out: [0, 9, 16, 23, 29, 32, 33, 31], why: 'For 3 hours the best share is 1 in the bakery and 2 at the florist, 9 + 14 = 23. For 7 hours you have to work everywhere to the end, 14 + 17 = 31.' },
    { in: { bakery: [0, 3, 6, 9], florist: [0, 8] }, out: [0, 8, 11, 14, 17], why: 'The first hour is best spent at the florist. All others bring 3 each in the bakery.' },
    { in: { bakery: [0, -2, -5], florist: [0, 4, 3] }, out: [0, 4, 3, 1, -2], why: 'From the second hour on every hour costs something. But k hours have to be worked, so the total falls.' },
  ],
  hidden: [
    { name: 'No work anywhere', in: { bakery: [0], florist: [0] }, breaks: 'Looking at the first hour without asking whether there is one. Only 0 hours are possible, and the answer is [0].' },
    { name: 'Only the florist has work', in: { bakery: [0], florist: [0, 5, 8] }, breaks: 'Ending the walk as soon as one shop has no hours left. Here that is so from the beginning.', catches: ['Ends when one shop has no hours left'] },
    { name: 'The higher total misleads', in: { bakery: [0, 9, 10], florist: [0, 6, 12] }, breaks: 'Comparing the totals 10 and 6 for the second hour. What counts is what the hour adds, and that is 1 against 6.', catches: ['Compares the totals, not the next hours', 'Works in one shop as long as it can'] },
    { name: 'The first hours are the good ones', in: { bakery: [0, 10, 10], florist: [0, 10, 10] }, breaks: 'Staying in one shop. The second hour there brings nothing, and the first one in the other shop brings 10.', catches: ['Works in one shop as long as it can', 'Compares the totals, not the next hours'] },
    { name: 'Every hour costs something', in: { bakery: [0, -1, -4], florist: [0, -2] }, breaks: 'Starting the search for the largest total with 0. Every true total is below that, but k hours have to be worked.', catches: ['Begins with 0 as the best total', 'Keeps the total when an hour costs something', 'Takes an hour for 0 in a shop without work'] },
    { name: 'A last hour that costs something', in: { bakery: [0, 5, 2], florist: [0, 4] }, breaks: 'Counting the next hour of a shop without work as 0. That looks better than -3, but there is no such hour.', catches: ['Takes an hour for 0 in a shop without work', 'Keeps the total when an hour costs something'] },
    { name: 'The same pay everywhere', in: { bakery: [0, 4, 8], florist: [0, 4, 8] }, breaks: 'A comparison that does not know what to do with equal hours. Either shop is right, but one of them has to move on.', catches: ['Ends when one shop has no hours left'] },
    { name: 'Long work against a single hour', size: 100000, make: (r, n) => ({ bakery: totalsOf(falling(r.ints(n, -500, 500))), florist: [0, 120] }), breaks: 'Code that expects lists of equal length. One shop has 100,000 hours and the other a single one, somewhere in the middle.', catches: ['Ends when one shop has no hours left'] },
    { name: 'Largest size, one pays and one costs', size: 100000, make: (r, n) => ({ bakery: totalsOf(Array(n).fill(500)), florist: totalsOf(Array(n).fill(-500)) }), want: ({ bakery }) => { const n = bakery.length - 1; return range(0, 2 * n + 1).map((k) => 500 * Math.min(k, 2 * n - k)) }, breaks: 'Trying every share for every k. That is 10 billion sums, and only the florist is left when the bakery is used up.', catches: ['every-share', 'Keeps the total when an hour costs something'] },
    { name: 'Largest size, every hour pays 500', size: 100000, make: (r, n) => ({ bakery: totalsOf(Array(n).fill(500)), florist: totalsOf(Array(n).fill(500)) }), want: ({ bakery }) => range(0, 2 * bakery.length - 1).map((k) => 500 * k), breaks: 'Trying every share for every k. All shares are equally good here, so no early stop helps either.', catches: ['every-share'] },
    { name: 'Largest size, every hour costs 500', size: 100000, make: (r, n) => ({ bakery: totalsOf(Array(n).fill(-500)), florist: totalsOf(Array(n).fill(-500)) }), want: ({ bakery }) => range(0, 2 * bakery.length - 1).map((k) => (k ? -500 * k : 0)), breaks: 'Starting the search for the largest total with a number that seems small enough, such as -1,000,000. Here the totals go down to -100,000,000.', catches: ['every-share', 'Keeps the total when an hour costs something'] },
    { name: 'Largest size, the shops take turns', size: 100000, make: (r, n) => { const pay = (t) => 500 - Math.floor((1000 * t) / (2 * n - 1)); return { bakery: totalsOf(range(0, n).map((i) => pay(2 * i))), florist: totalsOf(range(0, n).map((i) => pay(2 * i + 1))) } }, want: ({ bakery }) => { const n = bakery.length - 1; return totalsOf(range(0, 2 * n).map((t) => 500 - Math.floor((1000 * t) / (2 * n - 1)))) }, breaks: 'Filling one shop first. Here the two shops pay nearly the same all the way down, and the best share is always half and half.', catches: ['every-share', 'Works in one shop as long as it can'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Trying every share for every k. 100,000 hours in each shop give 10 billion sums.', catches: ['every-share', 'Compares the totals, not the next hours'] },
  ],
  random: (r, n) => {
    const shop = (k, low, high) => totalsOf(falling(r.ints(k, low, high)))
    return n === undefined ? { bakery: shop(r.int(0, 4), -4, 9), florist: shop(r.int(0, 4), -4, 9) } : { bakery: shop(n, -500, 500), florist: shop(n, -500, 500) }
  },
  worst: (n) => ({ bakery: totalsOf(falling(range(0, n).map((i) => ((i * 37) % 901) - 400))), florist: totalsOf(falling(range(0, n).map((i) => ((i * 53) % 801) - 300))) }),
  approaches: [{ code: { js: `
function bestTotals(bakery, florist) {
  const n = bakery.length - 1, m = florist.length - 1;    //@ begin
  const best = [0];                                       //@ begin
  let i = 0, j = 0;                                       //@ begin
  while (i < n || j < m) {
    const a = i < n ? bakery[i + 1] - bakery[i] : -Infinity;  //@ next
    const b = j < m ? florist[j + 1] - florist[j] : -Infinity;  //@ next
    if (a >= b) i++;                                      //@ next bakery
    else j++;                                             //@ florist
    best.push(bakery[i] + florist[j]);                    //@ keep
  }
  return best;                                            //@ end
}
` } }],
}
