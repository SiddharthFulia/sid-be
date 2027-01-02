// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const sum = (list) => list.reduce((a, b) => a + b, 0)
const SPREAD = [68008, 68007, 68006, 68004, 68001, 67995, 67984, 67964, 67924, 67847, 67699, 67414, 66844, 65724, 63524, 59201, 50703, 33707]
const doubling = (n) => [...range(0, n - 1).map((i) => 2 ** i), 2 ** (n - 1) - 1]
function spread(r, n, order) {
  if (n < 22) return { weights: n < 19 ? doubling(n) : range(1, n + 1) }
  const more = new Set()
  while (more.size < n - 18) more.add(r.int(100000, 150000))
  return { weights: order([...SPREAD], [...more]) }
}
export default {
  level: 'medium',
  sections: ['hashing', 'number-theory'],
  call: {
    name: 'balance',
    takes: {
      weights: { type: 'int[]', label: 'Weights in the box', min: 1, max: 150000, least: 3, upTo: 22, most: 6 },
    },
    gives: 'int[][]',
    valid({ weights }) {
      if (new Set(weights).size < weights.length) return 'Weights: all of them have to be different.'
      if (sum(weights) >= 2 ** weights.length - 1) return `Weights: ${weights.length} of them have to be lighter than ${2 ** weights.length - 1} together, these are ${sum(weights)}.`
    },
  },
  same: (got, want, { weights }) => Array.isArray(got) && got.length === 2 && got.every((pan) => Array.isArray(pan) && pan.length > 0 && pan.every((w) => weights.includes(w))) && new Set(got.flat()).size === got.flat().length && sum(got[0]) === sum(got[1]),
  examples: [
    { in: { weights: [4, 5, 8, 7, 2] }, out: [[5, 7], [4, 8]], why: 'Both pans hold 12 grams, and the 2 stays in the box. Another right answer is 7 on one pan and 5 + 2 on the other.' },
    { in: { weights: [1, 2, 4, 8, 15] }, out: [[15], [1, 2, 4, 8]], why: 'This is the only way, apart from changing the pans. Without the 15 no two selections are equally heavy.' },
  ],
  hidden: [
    { name: 'Three weights', in: { weights: [2, 1, 3] }, breaks: 'Expecting at least two weights on each pan. Here 3 balances 1 + 2.' },
    { name: 'The heaviest against all others', in: { weights: [1, 2, 4, 8, 16, 32, 63] }, breaks: 'Trying only small groups. The 63 needs all six others on the other pan.', catches: ['Tries only one or two on each pan'] },
    { name: 'The same with six weights', in: { weights: [31, 16, 1, 8, 2, 4] }, breaks: 'Trying only small groups. The 31 needs all five others.', catches: ['Tries only one or two on each pan'] },
    { name: 'An odd sum', in: { weights: [3, 1, 5, 2] }, breaks: 'Putting all weights on the balance. They are 11 grams together, so something has to stay in the box.', catches: ['Puts all weights on the balance'] },
    { name: 'One is far too heavy', in: { weights: [2, 40, 7, 1, 5, 3] }, breaks: 'Using the heaviest weight in any case. The others together have only 18 grams.', catches: ['Puts the next one on the lighter pan', 'Puts all weights on the balance'] },
    { name: 'Two selections that share a weight', in: { weights: [6, 5, 1, 10, 7, 20] }, breaks: 'Stopping at two equal sums that have a weight in common. It can lie on one pan only.', catches: ['Leaves a shared weight on both pans'] },
    { name: 'Neighbours at the upper end', in: { weights: range(0, 22).map((i) => 150000 - i) }, breaks: 'Nothing but heavy weights, all close together. Equal numbers of weights have to lie on both pans.' },
    { name: 'Doubled again and again', in: { weights: doubling(13) }, breaks: 'Giving up too early. The first 12 weights have every sum up to 4,095 exactly once, so only the last one, 4,095, balances against all of them.', catches: ['Tries only one or two on each pan'] },
    { name: 'Eighteen without any pair', size: 22, make: (r, n) => spread(r, n, (list, more) => [...list, ...more]), breaks: 'Comparing each selection with all before it. The first 18 weights have 262,144 selections, and no two are equally heavy.', catches: ['compare-with-all-before', 'Adds up in 16 bits', 'Tries only one or two on each pan'] },
    { name: 'The same, the lightest first', size: 22, make: (r, n) => spread(r, n, (list, more) => [...list.reverse(), ...more]), breaks: 'Comparing each selection with all before it, and sums in 16 bits. Two sums that differ by 65,536 look alike there.', catches: ['compare-with-all-before', 'Adds up in 16 bits'] },
    { name: 'The same eighteen at the end', size: 22, make: (r, n) => spread(r, n, (list, more) => [...more, ...list]), breaks: 'Sums in 16 bits. They look equal long before two selections really are.', catches: ['Adds up in 16 bits'] },
    { name: 'Largest box, by chance', size: 22, make: 'random', breaks: 'Sums in 16 bits, or a weight that lies on both pans.', catches: ['Puts the next one on the lighter pan'] },
  ],
  random(r, size) {
    const n = size ?? r.int(4, 6), most = 2 ** n - 2, far = Math.min(150000, Math.ceil((2.4 * most) / n))
    for (let tries = 0; tries < 50; tries++) {
      const weights = [...new Set(r.list(n, () => r.int(1, far)))]
      if (weights.length === n && sum(weights) <= most) return { weights }
    }
    return { weights: r.shuffle(range(1, n + 1)) }
  },
  worst: (n) => ({ weights: doubling(n) }),
  approaches: [{ code: { js: `
function balance(weights) {
  const pick = (group) => weights.filter((_, i) => (group >> i) & 1);
  const seen = new Map();                             //@ begin
  let x = 25;                                         //@ begin
  while (true) {
    x = (x * 48271) % 2147483647;                     //@ draw
    const group = x % (1 << weights.length);          //@ draw
    const s = pick(group).reduce((a, b) => a + b, 0);  //@ add
    const other = seen.get(s) ?? group;               //@ look
    if (other !== group) {                            //@ look
      return [pick(group & ~other), pick(other & ~group)];  //@ found
    }
    seen.set(s, group);                               //@ keep
  }
}
` } }],
}
