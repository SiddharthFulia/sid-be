// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const PRIME = 1000003
function byPieces({ coins, calls }) {
  const cuts = [...new Set([0, coins.length, ...calls.flatMap(([, a, b]) => [a, b + 1])])].sort((a, b) => a - b), at = new Map(cuts.map((c, i) => [c, i]))
  const size = cuts.slice(1).map((c, i) => c - cuts[i]), sum = size.map((s, i) => coins.slice(cuts[i], cuts[i + 1]).reduce((a, b) => (a + b) % PRIME, 0))
  return calls.map(([verb, a, b, x]) => {
    let all = 0
    for (let i = at.get(a), end = at.get(b + 1); i < end; i++) {
      if (verb === 'sum') all += sum[i]
      else sum[i] = (verb === 'add' ? sum[i] + size[i] * x : sum[i] * x) % PRIME
    }
    return verb === 'sum' ? all % PRIME : null
  })
}
const orders = (r, count, border) => r.list(count, (i) => { const [a, b] = border(i), verb = i % 9 === 8 ? 'sum' : i % 2 ? 'add' : 'multiply'; return verb === 'sum' ? [verb, a, b] : [verb, a, b, r.int(1, 1000000)] })
export default {
  level: 'hard',
  sections: ['number-theory'],
  call: {
    kind: 'class',
    name: 'CoinBoxes',
    takes: {
      coins: { type: 'int[]', label: 'Coins in each box', min: 0, max: 1000000, least: 1, upTo: 200000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000, least: 1, upTo: 50000, most: 8 },
    },
    does: { add: { takes: { first: 'int', last: 'int', amount: 'int' } }, multiply: { takes: { first: 'int', last: 'int', factor: 'int' } }, sum: { takes: { first: 'int', last: 'int' }, gives: 'int' } },
    valid({ coins, calls }) {
      for (const [verb, a, b] of calls) {
        if (a >= coins.length || b >= coins.length) return `Calls: the boxes go from 0 to ${coins.length - 1}.`
        if (a > b) return `Calls: ${verb} ${a} ${b} ends before it begins.`
      }
      return undefined
    },
  },
  time: 2000,
  examples: [
    { in: { coins: [1, 4, 0, 2], calls: [['add', 0, 3, 2], ['multiply', 0, 1, 3], ['sum', 1, 2], ['multiply', 2, 3, 0], ['add', 0, 3, 5], ['sum', 0, 2]] }, out: [null, null, 20, null, null, 42], why: 'After two calls the boxes hold 9, 18, 2 and 4, so boxes 1 and 2 have 20. Then boxes 2 and 3 are emptied, and each box gets 5: 14, 23, 5 and 5. The first three make 42.' },
    { in: { coins: [5, 1, 3], calls: [['multiply', 0, 2, 4], ['add', 0, 2, 1], ['sum', 0, 0], ['sum', 0, 2], ['multiply', 0, 2, 0], ['sum', 1, 1]] }, out: [null, null, 21, 39, null, 0], why: 'First times 4, then one more: 21, 5 and 13. The other way round box 0 would have 24. A factor of 0 empties all three.' },
    { in: { coins: [1000, 7], calls: [['multiply', 0, 0, 1001], ['sum', 0, 0], ['sum', 0, 1]] }, out: [null, 997, 1004], why: 'Box 0 holds 1,001,000 coins, and 1,001,000 − 1,000,003 = 997. The 7 coins of box 1 come on top.' },
  ],
  hidden: [
    { name: 'One box and one question', in: { coins: [0], calls: [['sum', 0, 0]] }, breaks: 'A tree that needs at least two boxes. This one is root and leaf at once.' },
    { name: 'Added first, then multiplied', in: { coins: [0, 0], calls: [['add', 0, 1, 4], ['multiply', 0, 1, 3], ['sum', 1, 1]] }, breaks: 'Multiplying the coins, but not the 4 that still wait in the note. Box 1 has 12, not 4.', catches: ['Leaves the waiting coins as they are when it multiplies'] },
    { name: 'Multiplied first, then added', in: { coins: [2, 6], calls: [['multiply', 0, 1, 3], ['add', 0, 1, 4], ['sum', 0, 0]] }, breaks: 'A note that is carried out as “plus, then times”. Box 0 has 2 · 3 + 4 = 10, not (2 + 4) · 3.', catches: ['Carries a note out the wrong way round'] },
    { name: 'The same box asked twice', in: { coins: [1, 1, 1, 1], calls: [['add', 0, 3, 2], ['sum', 0, 0], ['sum', 0, 0], ['sum', 1, 1]] }, breaks: 'A note that is handed down and stays where it was. The second question hands it down again.', catches: ['Hands a note down and keeps it'] },
    { name: 'All emptied, one box asked', in: { coins: [4, 6, 8, 3], calls: [['multiply', 0, 3, 0], ['sum', 2, 2], ['add', 1, 2, 7], ['sum', 0, 2]] }, breaks: 'Taking a factor of 0 for “no note”. The order to empty the boxes never reaches box 2.', catches: ['Takes a factor of 0 for no note'] },
    { name: 'Coins added, then all emptied', in: { coins: [1, 2, 3, 4], calls: [['add', 0, 3, 6], ['multiply', 0, 3, 0], ['sum', 1, 1]] }, breaks: 'Forgetting only the 6 coins that waited. The factor 0 has to go down too, or box 1 still holds its first 2 coins.', catches: ['Takes a factor of 0 for no note'] },
    { name: 'One box, two long products', in: { coins: [999983], calls: [['multiply', 0, 0, 999979], ['multiply', 0, 0, 999961], ['add', 0, 0, 999999], ['sum', 0, 0]] }, breaks: 'Multiplying on without a remainder. After the second factor the number has 18 digits, and JavaScript keeps only 16 of them.', catches: ['Takes the remainder only when asked'] },
    { name: 'A small order after a large one', in: { coins: [1, 2, 3, 4], calls: [['add', 0, 3, 5], ['multiply', 0, 0, 2], ['sum', 0, 0], ['sum', 0, 3]] }, breaks: 'Going below a note that waits. Box 0 is doubled first and gets its 5 coins later, which gives 7 instead of 12.', catches: ['Goes below a note that waits'] },
    { name: 'Two boxes in the middle', in: { coins: [0, 0, 0, 0, 0, 0, 0, 0], calls: [['add', 1, 3, 10], ['sum', 0, 7], ['sum', 2, 5]] }, breaks: 'Adding the amount to the total of a part once. Boxes 2 and 3 form one part, and both get 10.', catches: ['Adds the amount once for a whole part'] },
    { name: 'Two kinds of notes, one above the other', in: { coins: [3, 1, 4, 1, 5], calls: [['add', 0, 1, 2], ['multiply', 0, 3, 3], ['add', 0, 4, 1], ['multiply', 0, 4, 2], ['sum', 1, 1], ['sum', 0, 4]] }, breaks: 'Joining an older note below with a newer one from above in the wrong order.', catches: ['Leaves the waiting coins as they are when it multiplies', 'Carries a note out the wrong way round'] },
    { name: 'The largest factors, three times', in: { coins: [1000000, 999999, 1000000], calls: [['multiply', 0, 2, 1000000], ['multiply', 0, 2, 999999], ['multiply', 0, 2, 999983], ['sum', 0, 2], ['add', 0, 2, 1000000], ['sum', 1, 2]] }, breaks: 'Dividing only at the end. Without a remainder after each product the last digits get lost.', catches: ['Takes the remainder only when asked'] },
    { name: 'Three thousand boxes, by chance', size: 3000, make: 'random', breaks: 'Any slip with the notes, after 750 calls with large numbers.', catches: ['Takes the remainder only when asked', 'Carries a note out the wrong way round', 'Hands a note down and keeps it'] },
    { name: 'Largest size, always the whole row', size: 200000, make: (r, n) => ({ coins: r.ints(n, 0, 1000000), calls: orders(r, n >> 2, () => [0, n - 1]) }), want: byPieces, breaks: 'Going from box to box. About 45,000 orders concern all 200,000 boxes, and each of them needs a remainder.', catches: ['box-by-box'] },
    { name: 'Largest size, nearly the whole row', size: 200000, make: (r, n) => ({ coins: Array(n).fill(1000000), calls: orders(r, n >> 2, (i) => [1 + (i % Math.min(50, n >> 2)), n - 2 - ((i * 7) % Math.min(50, n >> 2))]) }), want: byPieces, breaks: 'Going from box to box. And a tree that takes all its parts instead of the few that lie at the two borders.', catches: ['box-by-box'] },
    { name: 'Largest size, sixty borders by chance', size: 200000, make: (r, n) => { const starts = r.ints(30, 0, n >> 2), ends = r.ints(30, n - 1 - (n >> 2), n - 1); return { coins: r.ints(n, 0, 1000000), calls: orders(r, n >> 2, () => [r.pick(starts), r.pick(ends)]) } }, want: byPieces, breaks: 'Going from box to box, and notes that come out of step when stretches of all lengths overlap.', catches: ['box-by-box'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 8), top = n ? 1000000 : 5
    return {
      coins: r.ints(size, 0, top),
      calls: r.list(n ? Math.max(1, n >> 2) : r.int(3, 8), () => {
        const [a, b] = [r.int(0, size - 1), r.int(0, size - 1)].sort((x, y) => x - y), verb = r.pick(['add', 'multiply', 'sum'])
        return verb === 'sum' ? [verb, a, b] : [verb, a, b, verb === 'multiply' ? r.int(n ? 1 : 0, n ? top : 3) : r.int(0, top)]
      }),
    }
  },
  worst: (n) => ({ coins: range(0, n), calls: range(0, n).map((i) => (i % 3 === 2 ? ['sum', 0, n - 1] : [i % 3 ? 'add' : 'multiply', 0, n - 1, i + 1])) }),
  approaches: [{ code: { js: `
const PRIME = 1000003;

class CoinBoxes {
  constructor(coins) {
    this.size = 1;
    while (this.size < coins.length) this.size *= 2;
    const empty = new Array(this.size - coins.length).fill(0);
    this.total = [...new Array(this.size).fill(0), ...coins, ...empty];    //@ build
    for (let i = this.size - 1; i > 0; i--) {                              //@ build
      this.total[i] = (this.total[2 * i] + this.total[2 * i + 1]) % PRIME;  //@ build
    }
    this.times = new Array(2 * this.size).fill(1);                         //@ build
    this.plus = new Array(2 * this.size).fill(0);                          //@ build
  }
  note(i, boxes, times, plus) {
    this.total[i] = (this.total[i] * times + plus * boxes) % PRIME;        //@ note down
    this.times[i] = (this.times[i] * times) % PRIME;                       //@ note down
    this.plus[i] = (this.plus[i] * times + plus) % PRIME;                  //@ note down
  }
  down(i, half) {
    const times = this.times[i], plus = this.plus[i];
    if (times === 1 && plus === 0) return;
    this.note(2 * i, half, times, plus);                                   //@ down
    this.note(2 * i + 1, half, times, plus);                               //@ down
    this.times[i] = 1;                                                     //@ down
    this.plus[i] = 0;                                                      //@ down
  }
  change(i, left, boxes, first, last, times, plus) {
    if (first <= left && left + boxes - 1 <= last) {
      this.note(i, boxes, times, plus);                                    //@ note
      return;
    }
    const half = boxes / 2, mid = left + half;
    this.down(i, half);
    if (first < mid) this.change(2 * i, left, half, first, last, times, plus);
    if (last >= mid) this.change(2 * i + 1, mid, half, first, last, times, plus);
    this.total[i] = (this.total[2 * i] + this.total[2 * i + 1]) % PRIME;   //@ join
  }
  read(i, left, boxes, first, last) {
    if (first <= left && left + boxes - 1 <= last) return this.total[i];   //@ read
    const half = boxes / 2, mid = left + half;
    this.down(i, half);
    let coins = 0;
    if (first < mid) coins += this.read(2 * i, left, half, first, last);
    if (last >= mid) coins += this.read(2 * i + 1, mid, half, first, last);
    return coins;
  }
  add(first, last, amount) {
    this.change(1, 0, this.size, first, last, 1, amount);
  }
  multiply(first, last, factor) {
    this.change(1, 0, this.size, first, last, factor, 0);
  }
  sum(first, last) {
    return this.read(1, 0, this.size, first, last) % PRIME;                //@ read
  }
}
` } }],
}
