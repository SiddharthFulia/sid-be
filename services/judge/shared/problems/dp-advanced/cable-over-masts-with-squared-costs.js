// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['dp-sequences'],
  call: {
    name: 'cheapestCable',
    takes: {
      heights: { type: 'int[]', label: 'Heights of the masts', min: 0, max: 100000, least: 2, upTo: 2000, most: 6 },
      fee: { type: 'int', label: 'Fee for each piece', min: 0, max: 1000000, most: 99 },
    },
    gives: 'long',
  },
  examples: [
    { in: { heights: [3, 8, 5, 4, 9], fee: 6 }, out: 32, why: 'From 3 to 5 it costs 2 · 2 + 6 = 10, and from 5 to 9 it costs 4 · 4 + 6 = 22. A single piece from 3 to 9 would cost 42.' },
    { in: { heights: [0, 3, 6, 9], fee: 2 }, out: 33, why: 'Three pieces with 3 · 3 + 2 = 11 each. Many small differences are cheaper than one large one, because they are squared.' },
    { in: { heights: [2, 2, 2, 2], fee: 5 }, out: 5, why: 'No difference at all, so one piece is enough, and only its fee has to be paid.' },
    { in: { heights: [7, 1], fee: 0 }, out: 36, why: 'Two masts, one piece. Down costs the same as up.' },
  ],
  hidden: [
    { name: 'A tall mast in between', in: { heights: [4, 30, 5], fee: 3 }, breaks: 'Fastening the cable at every mast. Up to 30 and down again costs more than a thousand.', catches: ['Fastens the cable at every mast'] },
    { name: 'An even slope', in: { heights: [20, 16, 12, 8, 4, 0], fee: 1 }, breaks: 'A single piece from the first to the last mast. It costs 401, five short ones cost 85.', catches: ['Uses one piece for the whole way', 'Pays the fee only once'] },
    { name: 'Nothing to pay at all', in: { heights: [6, 9, 6], fee: 0 }, breaks: 'Starting with 0 for “not known yet”. Here 0 is the right price.', catches: ['Fastens the cable at every mast'] },
    { name: 'The cheapest first piece is a trap', in: { heights: [10, 9, 2, 14, 15], fee: 2 }, breaks: 'Taking the cheapest next piece each time. Down to 9 is cheap, but the way goes up.', catches: ['Always takes the cheapest next piece'] },
    { name: 'A difference of 50,000', in: { heights: [0, 50000], fee: 7 }, breaks: 'Squares in 32 bits. 2.5 billion is more than an int can hold.', catches: ['Squares in 32 bits'] },
    { name: 'From the highest to the lowest', in: { heights: [100000, 0], fee: 1000000 }, breaks: 'The largest price there is, 10 billion and a fee. A start value for “the best so far” has to be larger than that.', catches: ['Squares in 32 bits'] },
    { name: 'Most masts, by chance', size: 2000, make: 'random', breaks: 'Trying every choice of masts. Each one between can be used or not, so the number of ways has 600 digits.', catches: ['try-every-choice', 'Uses one piece for the whole way', 'Fastens the cable at every mast'] },
    { name: 'Most masts, one metre each', size: 2000, make: (r, n) => ({ heights: range(0, n), fee: 0 }), want: ({ heights }) => heights.length - 1, breaks: 'A cable with a piece between every two neighbours. 1,999 pieces for 1 each are the cheapest.', catches: ['try-every-choice', 'Uses one piece for the whole way'] },
    { name: 'Most masts, all equally high', size: 2000, make: (r, n) => ({ heights: range(0, n).map(() => 500), fee: 1000000 }), want: ({ fee }) => fee, breaks: 'The opposite: one piece over all 1,998 masts between, and the fee only once.', catches: ['try-every-choice', 'Fastens the cable at every mast', 'Always takes the cheapest next piece'] },
  ],
  random: (r, n) => (n ? { heights: r.ints(n, 0, 100000), fee: r.int(0, 1000000) } : { heights: r.ints(r.int(2, 6), 0, r.pick([5, 9, 20])), fee: r.int(0, 20) }),
  worst: (n) => ({ heights: range(0, n).map((i) => (i * 37) % 101), fee: 10 }),
  approaches: [{ code: { js: `
function cheapestCable(heights, fee) {
  const price = [0];                           //@ first
  for (let mast = 1; mast < heights.length; mast++) {
    let best = Infinity;
    for (let i = 0; i < mast; i++) {
      const d = heights[mast] - heights[i];
      best = Math.min(best, price[i] + d * d + fee);   //@ try
    }
    price.push(best);                          //@ best
  }
  return price[heights.length - 1];            //@ end
}
` } }],
}
