// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const TOP = 1000000000
const LAST = TOP - 1
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const upTo = (list, y) => list.filter((b) => b <= y).length
export default {
  level: 'very hard',
  sections: ['bits', 'search-trees'],
  call: {
    kind: 'class',
    name: 'NumberSet',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: LAST, least: 1, upTo: 200000, most: 9 } },
    does: { turn: { takes: { first: 'int', last: 'int' } }, after: { takes: { number: 'int' }, gives: 'int' } },
    valid: ({ calls }) => (calls.some(([verb, first, last]) => verb === 'turn' && first > last) ? '`first` is never larger than `last`.' : undefined),
  },
  examples: [
    { in: { calls: [['turn', 20, 49], ['after', 0], ['turn', 40, 129], ['after', 35], ['after', 39], ['turn', 20, 39], ['after', 0], ['turn', 50, 129], ['after', 7]] }, out: [null, 20, null, 36, 50, null, 50, null, -1], why: 'After the second `turn` the numbers 40 to 49 are out again, because they were in before. What is left is 20 to 39 and 50 to 129. So 36 follows 35, but 39 is followed by 50. The last two calls of `turn` take out both stretches.' },
    { in: { calls: [['turn', 6, 6], ['turn', 7, 9], ['after', 6], ['turn', 6, 9], ['after', 0], ['turn', 2500, 2500], ['after', 9]] }, out: [null, null, 7, null, -1, null, 2500], why: 'Two stretches that lie side by side go out together. Then a single number is put in, far away from there.' },
  ],
  hidden: [
    { name: 'One number goes in and out', in: { calls: [['turn', 8, 8], ['after', 7], ['after', 8], ['turn', 8, 8], ['after', 0]] }, breaks: 'Returning the number itself. `after(8)` has to look beyond 8, and there is nothing.', catches: ['Puts the border on the last number', 'Takes the next border without asking first'] },
    { name: 'Nothing there yet', in: { calls: [['after', 999999999]] }, breaks: 'Reading behind the end. The set is empty, and there is no number 1,000,000,000, so the answer is -1.' },
    { name: 'One after nothing', in: { calls: [['after', 0], ['turn', 1, 1], ['after', 0], ['after', 1]] }, breaks: 'Putting the second border on the last number. The stretch has only one number, so both borders would meet there and vanish.', catches: ['Puts the border on the last number', 'Takes the next border without asking first'] },
    { name: 'The two ends of the line', in: { calls: [['turn', 0, 0], ['turn', LAST, LAST], ['after', 0], ['after', LAST - 1], ['after', LAST]] }, breaks: 'A search that stops in its own word. From 1 to the next number in the set it is nearly a billion, over all levels.', catches: ['Looks only among the next 32 places', 'Takes the next border without asking first'] },
    { name: 'Side by side', in: { calls: [['turn', 300, 340], ['turn', 341, 400], ['after', 340], ['after', 399], ['after', 400]] }, breaks: 'A stretch that ends one number too early. 340 is followed by 341, and 400 is the last one in the set.', catches: ['Puts the border on the last number'] },
    { name: 'The last place of a word', in: { calls: [['turn', 10, 40], ['after', 30], ['after', 31], ['turn', 63, 63], ['after', 62], ['after', 50]] }, breaks: 'Shifting a word by 32, which does nothing in most languages. Place 31 is the last one of its word, and so is 63.', catches: ['Shifts by 32 at the last place'] },
    { name: 'A word that becomes empty', in: { calls: [['turn', 70, 80], ['turn', 200, 220], ['turn', 70, 80], ['after', 3], ['turn', 1500, 1600], ['turn', 200, 220], ['after', 100]] }, breaks: 'Not telling the words above that a word is empty now. The search goes down to 70, and nothing is there.', catches: ['Does not tell the words above'] },
    { name: 'Turned back in pieces', in: { calls: [['turn', 1000, 2000], ['turn', 1000, 1400], ['after', 0], ['turn', 1600, 2000], ['after', 1599], ['turn', 1401, 1599], ['after', 0]] }, breaks: 'Believing that `turn` only puts numbers in. Three pieces take the whole stretch out again.', catches: ['Takes stretches only in'] },
    { name: 'Inside a long stretch', in: { calls: [['turn', 5, 90000], ['after', 31], ['after', 1023], ['after', 32767], ['turn', 1024, 1024], ['after', 1023], ['after', 1024]] }, breaks: 'Going to the next border at once. Everything between 5 and 90,000 is in the set, so the very next number is the answer.', catches: ['Takes the next border without asking first'] },
    { name: 'The whole billion, again and again', size: 40, make: (r, n) => ({ calls: range(0, n).map((i) => (i % 2 ? ['after', r.int(0, LAST)] : ['turn', i % 4 ? r.int(0, 9) : 0, LAST - (i >> 1)])) }), breaks: 'Touching every number of a stretch. Each `turn` changes nearly a billion numbers, and no memory holds them.', catches: ['one-by-one'] },
    { name: 'Largest size, wide over many small', size: 200000, make: (r, n) => { const small = Math.floor(n / 3), wide = Math.floor(TOP / (small + 2)); return { calls: range(0, n).map((i) => (i < small ? ['turn', wide * (i + 1), wide * (i + 1) + r.int(1, wide - 2)] : i % 2 ? ['turn', r.int(0, 9), LAST - r.int(0, 9)] : ['after', r.int(0, LAST)])) } }, breaks: 'Going through all stretches inside the one that is turned. 66,666 small ones lie there, and all change 66,667 times.', catches: ['one-by-one'], near: ['sorted-borders'] },
    { name: 'Largest size, from the top down', size: 200000, make: 'worst', breaks: 'Keeping the borders in one sorted list. Every new one belongs to the very front, so up to 400,000 others move aside.', catches: ['one-by-one', 'sorted-borders'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Keeping the numbers themselves. A `turn` changes 300 million of them here, so not one call gets through.', catches: ['one-by-one', 'Takes the next border without asking first'], near: ['sorted-borders'] },
  ],
  random(r, n = r.int(3, 9)) {
    const small = n <= 9, end = small ? r.pick([12, 70, 70, 200, 1300]) : TOP, edges = [30, 31, 32, 33, 63, 64]
    const number = () => (small && end > 64 && r.chance(0.35) ? r.pick(edges) : r.int(0, end - 1))
    return { calls: r.list(n, () => { if (r.chance(0.45)) return ['after', number()]; const a = number(), b = small && r.chance(0.3) ? a : number(); return ['turn', Math.min(a, b), Math.max(a, b)] }) }
  },
  worst: (n) => ({ calls: range(0, n).map((i) => { const at = TOP - 4999 * (i + 1); return i === n - 1 ? ['after', 0] : ['turn', at, at + 4000] }) }),
  approaches: [{ code: { js: `
class NumberSet {
  constructor() {
    const words = () => [4, 3, 2, 1, 0].map((k) => new Int32Array(32 ** k));
    this.low = new Map();                        //@ begin
    this.some = words();                         //@ begin
    this.odd = words();                          //@ begin
  }
  turn(first, last) {
    this.border(first);
    this.border(last + 1);
  }
  border(x) {
    let word = x >> 5;
    let here = (this.low.get(word) ?? 0) ^ (1 << (x & 31));   //@ low
    this.low.set(word, here);                    //@ low
    for (let level = 0; level < 5; level++) {
      const bit = 1 << (word & 31), some = this.some[level];
      word >>= 5;
      this.odd[level][word] ^= bit;              //@ odd
      if (here) some[word] |= bit;               //@ some
      else some[word] &= ~bit;                   //@ some
      here = some[word];                         //@ some
    }
  }
  after(number) {
    const y = number + 1;
    return this.isInside(y) ? y : this.nextBorder(y);   //@ inside
  }
  isInside(y) {
    let word = y >> 5;
    let all = (this.low.get(word) ?? 0) & ((2 << (y & 31)) - 1);   //@ count
    for (const odd of this.odd) {
      const place = word & 31;
      word >>= 5;
      all ^= odd[word] & ((1 << place) - 1);     //@ count
    }
    for (let half = 16; half > 0; half >>= 1) all ^= all >>> half;   //@ count
    return (all & 1) === 1;
  }
  nextBorder(y) {
    let word = y >> 5, level = -1;
    let rest = (this.low.get(word) ?? 0) & (-2 << (y & 31));   //@ own
    while (rest === 0) {
      if (++level === 5) return -1;              //@ none
      const place = word & 31;                   //@ climb
      word >>= 5;                                //@ climb
      rest = this.some[level][word] & (-2 << place);   //@ climb
    }
    for (;;) {
      word = (word << 5) | (31 - Math.clz32(rest & -rest));   //@ down
      if (level < 0) return word;                //@ down
      level--;                                   //@ fall
      rest = level < 0 ? this.low.get(word) : this.some[level][word];   //@ fall
    }
  }
}
` } }],
}
