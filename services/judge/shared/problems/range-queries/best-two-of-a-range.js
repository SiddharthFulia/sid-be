// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const MOST = 90000000
const two = (r, n) => { const a = r.int(0, n - 2); return [a, r.int(a + 1, n - 1)] }
const calls = (r, n, stretch, ball) => r.list(Math.max(2, n >> 2), (i) => (i % 10 === 4 ? ['charge', ball(i), r.int(-MOST, MOST)] : ['strongest', ...stretch(i)]))
const product = (list) => { const s = [...list].sort((a, b) => a - b); return Math.max(s[0] * s[1], s.at(-1) * s.at(-2)) }
function onlyFirst({ charges, calls: all }) {
  const rest = charges.slice(1).sort((a, b) => a - b), ends = rest.length > 4 ? [rest[0], rest[1], rest.at(-2), rest.at(-1)] : rest
  let first = charges[0]
  return all.map(([verb, , value]) => { if (verb === 'charge') { first = value; return null } return product([first, ...ends]) })
}
export default {
  level: 'medium',
  sections: ['design'],
  call: {
    kind: 'class',
    name: 'ChargedBalls',
    takes: {
      charges: { type: 'int[]', label: 'Charge of each ball', min: -MOST, max: MOST, least: 2, upTo: 200000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: -MOST, max: MOST, least: 1, upTo: 50000, most: 7 },
    },
    does: { charge: { takes: { i: 'int', value: 'int' } }, strongest: { takes: { first: 'int', last: 'int' }, gives: 'long' } },
    valid({ charges, calls: all }) {
      for (const [verb, a, b] of all) {
        if (a < 0 || a >= charges.length) return `Calls: the balls go from 0 to ${charges.length - 1}.`
        if (verb === 'strongest' && b >= charges.length) return `Calls: the last ball is ${charges.length - 1}.`
        if (verb === 'strongest' && a >= b) return 'Calls: strongest needs at least two balls, so the first number is smaller than the second.'
      }
      return undefined
    },
  },
  examples: [
    { in: { charges: [3, -6, 2, 5, -4, 1, -7, 4], calls: [['strongest', 0, 7], ['strongest', 5, 6], ['charge', 1, 9], ['strongest', 1, 4]] }, out: [42, -7, null, 45], why: 'The two most negative balls give -6 · -7 = 42, more than 5 · 4 = 20. Balls 5 and 6 have only the one product 1 · -7. At last ball 1 has 9, and 9 · 5 = 45.' },
    { in: { charges: [8, 8, -1], calls: [['strongest', 0, 2], ['charge', 0, 0], ['strongest', 0, 2], ['strongest', 1, 2]] }, out: [64, null, 0, -8], why: 'Two balls with 8 are two different balls. Without the first 8 the best is a product with 0, and balls 1 and 2 alone can only attract each other.' },
  ],
  hidden: [
    { name: 'Two balls that attract', in: { charges: [5, -3], calls: [['strongest', 0, 1]] }, breaks: 'Starting with 0 as the best so far. The only product is -15.', catches: ['Starts with 0 as the best'] },
    { name: 'Two very negative balls', in: { charges: [-9, 2, 3, -8], calls: [['strongest', 0, 3], ['strongest', 0, 2]] }, breaks: 'Looking only at the two highest charges. They give 6, the two negative ones 72.', catches: ['Takes only the two highest'] },
    { name: 'One large negative charge', in: { charges: [-9, 5, 4, 1], calls: [['strongest', 0, 3]] }, breaks: 'Choosing the two largest charges without their signs. That is -9 and 5, which attract each other.', catches: ['Chooses without looking at the sign'] },
    { name: 'One ball far above the others', in: { charges: [1, 7, 2], calls: [['strongest', 0, 2]] }, breaks: 'Multiplying the 7 by itself. A ball does not push itself away.', catches: ['Uses one ball twice'] },
    { name: 'The same charge twice', in: { charges: [3, 6, 1, 6], calls: [['strongest', 0, 3], ['strongest', 1, 3]] }, breaks: 'Taking the next lower charge for the second highest. Balls 1 and 3 both have 6, so it is 36.', catches: ['Wants two different charges'] },
    { name: 'The best one is the last', in: { charges: [1, 2, 3, 9], calls: [['strongest', 0, 3], ['strongest', 1, 3]] }, breaks: 'Stopping before the last ball of the stretch. Without the 9 the best product is 6.', catches: ['Leaves out the last ball'] },
    { name: 'The strongest ball is charged anew', in: { charges: [4, 8, 6, 1], calls: [['strongest', 0, 3], ['charge', 1, 0], ['strongest', 0, 3], ['charge', 2, -6], ['charge', 3, -9], ['strongest', 0, 3]] }, breaks: 'Mending only a part of the tree. The old 8 would still stand at the root.', catches: ['Does not mend the tree up to the root'] },
    { name: 'A ball without charge', in: { charges: [0, -5, -4], calls: [['strongest', 0, 1], ['strongest', 0, 2], ['charge', 2, 3], ['strongest', 0, 2]] }, breaks: 'Taking 0 for no ball at all. With one negative and one positive ball, 0 is the best that can be had.' },
    { name: 'The largest charges', in: { charges: [90000000, -90000000, 90000000, -90000000], calls: [['strongest', 0, 1], ['strongest', 0, 2], ['charge', 2, -90000000], ['strongest', 1, 3], ['charge', 1, 90000000], ['strongest', 0, 1]] }, breaks: 'Keeping the product in 32 bits. It is 8,100,000,000,000,000.', catches: ['Keeps the product in 32 bits'] },
    { name: 'A product just above 32 bits', in: { charges: [50000, 2, 50000, -70000], calls: [['strongest', 0, 2], ['charge', 1, -40000], ['strongest', 1, 3]] }, breaks: 'Believing that small charges are safe. 50,000 · 50,000 = 2,500,000,000 is too large for an `int`.', catches: ['Keeps the product in 32 bits'] },
    { name: 'Three thousand balls, by chance', size: 3000, make: 'random', breaks: 'Any slip when two parts are joined. 750 calls over stretches of every length.', catches: ['Does not mend the tree up to the root', 'Takes only the two highest', 'Keeps the product in 32 bits'] },
    { name: 'Largest size, always the whole row', size: 200000, make: (r, n) => ({ charges: r.ints(n, -MOST, MOST), calls: calls(r, n, () => [0, n - 1], () => 0) }), want: onlyFirst, breaks: 'Looking at all 200,000 balls for each of the 45,000 questions.', catches: ['look-at-each-ball'] },
    { name: 'Largest size, nearly the whole row', size: 200000, make: (r, n) => ({ charges: r.ints(n, -MOST, MOST), calls: calls(r, n, () => [r.int(0, n >> 3), r.int(n - 1 - (n >> 3), n - 1)], () => r.int(0, n - 1)) }), breaks: 'Keeping old answers in a table. Hardly any stretch is asked for twice, and each one holds 150,000 balls or more.', catches: ['look-at-each-ball'] },
    { name: 'Largest size, all negative', size: 200000, make: (r, n) => ({ charges: range(0, n).map((i) => -MOST + i), calls: calls(r, n, (i) => [i % (n >> 3 || 1), n - 1], (i) => n - 1 - (i % (n >> 3 || 1))) }), breaks: 'A quick way that only keeps the highest charges. Here the two lowest are always the best pair.', catches: ['look-at-each-ball'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(2, 8), top = n ? MOST : 9
    return { charges: r.ints(size, -top, top), calls: n ? calls(r, n, () => two(r, n), () => r.int(0, n - 1)) : r.list(r.int(1, 6), () => (r.int(0, 2) ? ['strongest', ...two(r, size)] : ['charge', r.int(0, size - 1), r.int(-top, top)])) }
  },
  worst: (n) => ({ charges: range(0, n).map((i) => ((i * 7919) % 20011) - 10000), calls: range(0, Math.max(2, n >> 2)).map((i) => (i % 10 === 4 ? ['charge', (i * 31) % n, i % 1000] : ['strongest', 0, n - 1])) }),
  approaches: [{ code: { js: `
const NONE = 1e9;                   // no ball has such a charge

const joined = ([a, a2, a3, a4], [b, b2, b3, b4]) => [
  Math.max(a, b), Math.max(Math.min(a, b), a2, b2),
  Math.min(Math.max(a4, b4), a3, b3), Math.min(a4, b4),
];

class ChargedBalls {
  constructor(charges) {
    this.size = 1;
    while (this.size < charges.length) this.size *= 2;
    this.part = new Array(2 * this.size).fill([-NONE, -NONE, NONE, NONE]);
    charges.forEach((x, i) => { this.part[this.size + i] = [x, -NONE, NONE, x]; });  //@ build
    for (let i = this.size - 1; i > 0; i--) this.join(i);           //@ build
  }
  join(i) {
    this.part[i] = joined(this.part[2 * i], this.part[2 * i + 1]);  //@ mend build
  }
  charge(i, value) {
    let place = i + this.size;                                      //@ leaf
    this.part[place] = [value, -NONE, NONE, value];                 //@ leaf
    while (place > 1) {
      place >>= 1;                                                  //@ mend
      this.join(place);                                             //@ mend
    }
  }
  strongest(first, last) {
    let found = [-NONE, -NONE, NONE, NONE];                         //@ ends
    let i = first + this.size, j = last + this.size + 1;            //@ ends
    for (; i < j; i >>= 1, j >>= 1) {
      if (i & 1) found = joined(found, this.part[i++]);             //@ left
      if (j & 1) found = joined(found, this.part[--j]);             //@ right
    }
    const [high, high2, low2, low] = found;                         //@ best
    return Math.max(high * high2, low * low2);                      //@ best
  }
}
` } }],
}
