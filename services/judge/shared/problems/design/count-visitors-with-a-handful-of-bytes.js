// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 2 ** 30 - 1
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const cardOf = (c, value, bits, digits) => (2 ** (digits - bits - value + 1) - 1) * 2 ** bits + c
export default {
  level: 'very hard',
  sections: ['hashing', 'range-queries'],
  call: {
    kind: 'class',
    name: 'Gate',
    takes: {
      bits: { type: 'int', label: 'Digits that name a counter', min: 1, max: 11, most: 2 },
      digits: { type: 'int', label: 'Digits on a card', min: 2, max: 30, most: 9 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: MOST, least: 2, upTo: 200000, most: 10 },
    },
    does: { visit: { takes: { card: 'int' } }, guess: { takes: { last: 'int' }, gives: 'int' } },
    valid({ bits, digits, calls }) {
      if (bits >= digits) return 'A card needs more digits than the number of its counter.'
      let visits = 0
      for (const [verb, x] of calls) {
        if (verb === 'visit') { visits++; if (x >= 2 ** digits) return 'A card has a number of `digits` binary digits.' }
        else if (x < 1 || x > visits) return '`last` is at least 1 and at most the number of visits so far.'
      }
    },
  },
  examples: [
    { in: { bits: 2, digits: 8, calls: [['visit', 22], ['visit', 150], ['visit', 93], ['guess', 3], ['visit', 86], ['visit', 200], ['visit', 93], ['guess', 6], ['guess', 3], ['guess', 2]] }, out: [null, null, null, 4, null, null, null, 6, 5, 4], why: 'Card 22 is `000101 10`: counter `10`, value 4. After all six visits the counters show 1, 2, 4 and 0. The sum is 0.5 + 0.25 + 0.0625 + 1, and 11.52 / 1.8125 is about 6.4. The last three visits are 86, 200 and 93. They give 1, 2, 2 and 0, and 11.52 / 2 = 5.76.' },
    { in: { bits: 1, digits: 3, calls: [['visit', 0], ['guess', 1], ['visit', 7], ['guess', 2], ['guess', 1]] }, out: [null, 2, null, 4, 1], why: 'Card 0 is `00 0`. There is no one in front, so both zeros count, and the value is 3. Card 7 has no zero in front, so its counter shows 1. A board with two counters guesses wildly.' },
  ],
  hidden: [
    { name: 'A single visit', in: { bits: 1, digits: 2, calls: [['visit', 2], ['guess', 1]] }, breaks: 'Adding up only the counters that somebody has touched. The other counter shows 0 and counts as a whole 1.', catches: ['Leaves out the counters that show 0'] },
    { name: 'Cards with zeros only', in: { bits: 2, digits: 6, calls: [['visit', 0], ['guess', 1], ['visit', 1], ['guess', 2], ['visit', 3], ['visit', 2], ['guess', 4]] }, breaks: 'Going on counting zeros in the digits that name the counter. In front there are only four, so no value is above 5.', catches: ['Counts zeros in the last digits too'] },
    { name: 'Nothing but zeros in front', in: { bits: 3, digits: 5, calls: [...range(0, 8).map((c) => ['visit', c]), ['guess', 8], ['guess', 4]] }, breaks: 'Counting the zeros of the last three digits as well. All eight counters show 3 here, also those with a 0 in their name.', catches: ['Counts zeros in the last digits too'] },
    { name: 'The best visit is too long ago', in: { bits: 2, digits: 8, calls: [...[[0, 5], [0, 3], [0, 2], [1, 4], [2, 4], [3, 4]].map(([c, v]) => ['visit', cardOf(c, v, 2, 8)]), ['guess', 6], ['guess', 5], ['guess', 4], ['guess', 3]] }, breaks: 'A counter that knows only its best visit. When that one is out of the window, the second best has to take its place.', catches: ['Each counter knows only its best visit', 'Never forgets anything'] },
    { name: 'One guest who comes all day', in: { bits: 1, digits: 5, calls: [['visit', 6], ['visit', 29], ['visit', 6], ['visit', 6], ['guess', 2], ['guess', 1], ['guess', 4]] }, breaks: 'Skipping a card that was seen before. Among the last two visits this guest is there, although he first came long ago.', catches: ['Skips a card that came before'] },
    { name: 'The oldest visit of the window', in: { bits: 2, digits: 7, calls: [['visit', 80], ['visit', 5], ['visit', 127], ['visit', 126], ['guess', 3], ['guess', 2], ['guess', 1]] }, breaks: 'A window that begins one visit too late. The visit of card 5 is just inside of the last three.', catches: ['Begins one visit too late'] },
    { name: 'One wild counter', in: { bits: 2, digits: 30, calls: [['visit', 3], ['visit', MOST], ['visit', MOST - 1], ['visit', MOST - 2], ['visit', MOST - 3], ['guess', 5], ['guess', 4]] }, breaks: 'The plain average of the counters. One of them shows 29 after a single card, and the guess jumps to hundreds.', catches: ['Takes the plain average of the counters'] },
    { name: 'Down the stairs', in: { bits: 2, digits: 9, calls: [...[[0, 6], [0, 5], [0, 4], [0, 3], [0, 2], [0, 1], [1, 5], [2, 5], [3, 5]].map(([c, v]) => ['visit', cardOf(c, v, 2, 9)]), ...range(4, 10).map((last) => ['guess', last])] }, breaks: 'Forgetting a visit too early. Six of them belong to one counter, each with a smaller value than the one before, and all six still count.', catches: ['Each counter knows only its best visit', 'Begins one visit too late'] },
    { name: 'Up the stairs', in: { bits: 1, digits: 8, calls: [...[255, 127, 63, 31, 15].map((c) => ['visit', c]), ['guess', 5], ['guess', 1], ['visit', 200], ['guess', 1], ['guess', 2]] }, breaks: 'Adding the visits of one counter together. Each one beats all before it, so only the last one may count.', catches: ['Never forgets anything'] },
    { name: 'Most counters, longest cards', in: { bits: 11, digits: 30, calls: [['visit', MOST], ['visit', 0], ['guess', 2], ['guess', 1]] }, breaks: 'Leaving out the empty counters. 2,046 of them show 0 here, and together they are nearly the whole sum.', catches: ['Leaves out the counters that show 0'] },
    { name: 'Largest size, all visits each time', size: 200000, make: 'worst', breaks: 'Filling a new board for every guess. 100,000 times it takes in all 100,000 visits.', catches: ['new-board'] },
    { name: 'Largest size, mostly guesses', size: 200000, make: (r, n) => { const first = Math.max(1, n >> 3); return { bits: 11, digits: 30, calls: range(0, n).map((i) => (i < first ? ['visit', r.int(0, MOST)] : ['guess', r.int(1, first)])) } }, breaks: 'Reading the whole board for every guess. 175,000 times 2,048 counters make 358 million looks.', catches: ['new-board', 'stairs: python'], near: ['stairs: cpp, java, js'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Filling a new board for every guess. The windows hold some ten thousand visits each.', catches: ['new-board', 'stairs: python'], near: ['stairs: cpp, java, js'] },
  ],
  random(r, n = r.int(4, 10)) {
    const small = n <= 10, bits = small ? r.int(1, 2) : 11, digits = small ? bits + r.int(1, 6) : 30, seen = []
    return {
      bits, digits,
      calls: r.list(n, (i) => {
        if (i && r.chance(0.5)) return ['guess', r.int(1, seen.length)]
        seen.push(small && i && r.chance(0.3) ? r.pick(seen) : small && r.chance(0.3) ? r.int(0, 2 ** (digits - r.int(0, digits - 1)) - 1) : r.int(0, 2 ** digits - 1))
        return ['visit', seen.at(-1)]
      }),
    }
  },
  worst: (n) => ({ bits: 4, digits: 30, calls: range(0, n).map((i) => (i < (n + 1) >> 1 ? ['visit', (i * 786433 + 12345) % (MOST + 1)] : ['guess', (n + 1) >> 1])) }),
  approaches: [{ code: { js: `
class Gate {
  constructor(bits, digits) {
    this.bits = bits;
    this.empty = 2 ** (digits - bits + 1);       //@ begin
    this.stairs = Array.from({ length: 1 << bits }, () => []);   //@ begin
    this.tree = [0];                             //@ begin
  }
  visit(card) {
    const now = this.tree.length;
    this.tree.push(0);
    const stair = this.stairs[card % this.stairs.length];   //@ read
    const worth = 2 ** (32 - Math.clz32(card >> this.bits));   //@ read
    let behind = this.empty;
    while (stair.length && stair[stair.length - 1].worth >= worth) {
      const old = stair.pop();                   //@ beaten
      this.change(old.time, old.worth - behind);   //@ beaten
      behind = old.worth;
    }
    if (stair.length) this.change(stair[stair.length - 1].time, worth - behind);   //@ lower
    stair.push({ time: now, worth });            //@ put
    this.change(now, this.empty - worth);        //@ put
  }
  change(time, by) {
    for (; time > 0; time &= time - 1) this.tree[time] += by;
  }
  guess(last) {
    const size = this.stairs.length, end = this.tree.length;
    let total = size * this.empty;
    for (let time = end - last; time < end; time += time & -time) {
      total -= this.tree[time];                  //@ add
    }
    return Math.floor((72 * size * size * this.empty) / (100 * total));   //@ guess
  }
}
` } }],
}
