// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    kind: 'class',
    name: 'RangeMinimum',
    takes: {
      nums: { type: 'int[]', label: 'Degrees at each station', min: -99, max: 99, least: 1, upTo: 50000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: -99, max: 49999, least: 1, upTo: 50000, most: 8 },
    },
    does: { set: { takes: { i: 'int', value: 'int' } }, min: { takes: { first: 'int', last: 'int' }, gives: 'int' } },
    valid({ nums, calls }) {
      for (const [verb, a, b] of calls) {
        if (a < 0 || a >= nums.length || (verb === 'min' && b >= nums.length)) return `Calls: the places go from 0 to ${nums.length - 1}.`
        if (verb === 'set' && b > 99) return 'Calls: a new number goes from -99 to 99.'
        if (verb === 'min' && a > b) return `Calls: min ${a} ${b} ends before it begins.`
      }
      return undefined
    },
  },
  examples: [
    { in: { nums: [7, 4, 9, 6, 12, 5, 8, 3], calls: [['min', 2, 5], ['set', 5, 11], ['min', 2, 5], ['min', 0, 6]] }, out: [5, null, 6, 4], why: 'Among 9, 6, 12, 5 the smallest is 5. When it rises to 11, the 6 is next. The 3 at the end is never asked for.' },
    { in: { nums: [2, -8, 0, -1], calls: [['min', 2, 3], ['set', 2, -20], ['min', 0, 3], ['min', 0, 0]] }, out: [-1, null, -20, 2], why: 'The −8 lies outside of the first range. Values may be below zero, and a range may be one place.' },
  ],
  cases: [
    { name: 'One number', in: { nums: [42], calls: [['min', 0, 0], ['set', 0, -7], ['min', 0, 0]] } },
    { name: 'The smallest rises, then falls again', in: { nums: [5, 1, 6, 4], calls: [['set', 1, 9], ['min', 0, 3], ['set', 1, 2], ['min', 0, 3]] } },
    { name: 'The smallest twice, one of them rises', in: { nums: [3, 8, 3, 9], calls: [['set', 0, 10], ['min', 0, 3], ['min', 0, 1]] } },
    { name: 'Smallest at both ends of the range', in: { nums: [9, 2, 7, 7, 1, 9], calls: [['min', 1, 3], ['min', 2, 4], ['min', 1, 4]] } },
    { name: 'All ranges of five numbers', in: { nums: [30, 10, 50, 20, 40], calls: range(0, 5).flatMap((a) => range(a, 5).map((b) => ['min', a, b])) } },
    { name: 'All equal', in: { nums: [6, 6, 6, 6, 6], calls: [['min', 0, 4], ['set', 3, 7], ['min', 3, 3], ['min', 2, 4]] } },
    { name: 'Lowest and highest value', in: { nums: [99, 99, -99], calls: [['min', 0, 1], ['min', 0, 2], ['set', 2, 99], ['min', 0, 2]] } },
    { name: 'A single large number', in: { nums: [99], calls: [['min', 0, 0]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    const big = n > 8, low = big ? -99 : -9, high = big ? 99 : 20
    return {
      nums: r.ints(n, low, high),
      calls: r.list(big ? n : r.int(1, 7), () => { if (r.chance(0.4)) return ['set', r.int(0, n - 1), r.int(low, high)]; const a = r.int(0, n - 1); return ['min', a, r.int(a, n - 1)] }),
    }
  },
  worst: (n) => ({ nums: range(0, n).map((i) => 90 - (i % 100)), calls: range(0, n).map((i) => (i % 2 ? ['set', i % 3, i % 90] : ['min', Math.min(1, n - 1), Math.max(n - 2, Math.min(1, n - 1))])) }),
  approaches: [{ code: { js: `
class RangeMinimum {
  constructor(nums) {
    this.size = 1;
    while (this.size < nums.length) this.size *= 2;
    this.cells = Array(2 * this.size).fill(Infinity);
    nums.forEach((x, i) => { this.cells[this.size + i] = x; });   //@ leaves
    for (let i = this.size - 1; i > 0; i--) {
      this.cells[i] = Math.min(this.cells[2 * i], this.cells[2 * i + 1]);   //@ build
    }
  }
  set(i, value) {
    i += this.size;
    this.cells[i] = value;                              //@ set
    while (i > 1) {
      i = i >> 1;                                       //@ up
      this.cells[i] = Math.min(this.cells[2 * i], this.cells[2 * i + 1]);   //@ up
    }
  }
  min(first, last) {
    const ask = (i, lo, hi) => {
      if (last < lo || hi < first) return Infinity;     //@ outside
      if (first <= lo && hi <= last) return this.cells[i];   //@ whole
      const middle = (lo + hi) >> 1;
      const left = ask(2 * i, lo, middle);              //@ split
      const right = ask(2 * i + 1, middle + 1, hi);     //@ split
      return left < right ? left : right;               //@ split
    };
    return ask(1, 0, this.size - 1);                    //@ answer
  }
}
` } }],
}
