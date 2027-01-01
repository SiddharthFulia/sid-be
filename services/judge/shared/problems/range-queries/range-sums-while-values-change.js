// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    kind: 'class',
    name: 'RangeSums',
    takes: {
      nums: { type: 'int[]', label: 'Visitors per day', min: 0, max: 999, least: 1, upTo: 50000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 49999, least: 1, upTo: 50000, most: 8 },
    },
    does: { set: { takes: { i: 'int', value: 'int' } }, sum: { takes: { first: 'int', last: 'int' }, gives: 'int' } },
    valid({ nums, calls }) {
      for (const [verb, a, b] of calls) {
        if (verb === 'set' && a >= nums.length) return `Calls: there is no place ${a}. The last one is ${nums.length - 1}.`
        if (verb === 'set' && b > 999) return 'Calls: a new number goes up to 999.'
        if (verb === 'sum' && a > b) return `Calls: sum ${a} ${b} ends before it begins.`
        if (verb === 'sum' && b >= nums.length) return `Calls: there is no place ${b}. The last one is ${nums.length - 1}.`
      }
      return undefined
    },
  },
  examples: [
    { in: { nums: [3, 5, 2, 7, 1, 4, 6, 2], calls: [['sum', 2, 5], ['set', 3, 1], ['sum', 2, 5], ['sum', 0, 6]] }, out: [14, null, 8, 22], why: 'First 2 + 7 + 1 + 4 = 14. Then the 7 becomes a 1, so the same question gives 8. Places 0 to 6 make 22.' },
    { in: { nums: [10, 20, 30], calls: [['sum', 1, 1], ['set', 1, 0], ['sum', 0, 2], ['set', 1, 25], ['sum', 0, 1]] }, out: [20, null, 40, null, 35], why: 'A range may be a single place. Each `set` replaces the number, nothing is added to it.' },
    { in: { nums: [9], calls: [['set', 0, 4], ['sum', 0, 0]] }, out: [null, 4], why: 'One day, and its number was corrected before the question.' },
  ],
  cases: [
    { name: 'First and last place', in: { nums: [4, 0, 0, 8], calls: [['sum', 0, 0], ['sum', 3, 3], ['sum', 0, 3]] } },
    { name: 'The same place corrected twice', in: { nums: [1, 2, 3, 4, 5], calls: [['set', 2, 10], ['sum', 0, 4], ['set', 2, 6], ['sum', 0, 4], ['sum', 2, 2]] } },
    { name: 'Corrected to the same number', in: { nums: [7, 7, 7], calls: [['set', 1, 7], ['sum', 0, 2], ['sum', 1, 2]] } },
    { name: 'Correction outside of the range', in: { nums: [5, 6, 7, 8], calls: [['set', 0, 50], ['set', 3, 80], ['sum', 1, 2], ['sum', 1, 3]] } },
    { name: 'All ranges of five numbers', in: { nums: [1, 20, 300, 4, 50], calls: range(0, 5).flatMap((a) => range(a, 5).map((b) => ['sum', a, b])) } },
    { name: 'Every number becomes 0', in: { nums: [3, 1, 2], calls: [['set', 0, 0], ['set', 1, 0], ['set', 2, 0], ['sum', 0, 2]] } },
    { name: 'Largest numbers', in: { nums: [999, 999, 999, 0], calls: [['sum', 0, 3], ['set', 3, 999], ['sum', 0, 3]] } },
    { name: 'One question and no change', in: { nums: [9], calls: [['sum', 0, 0]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    const big = n > 8, top = big ? 999 : 20
    return {
      nums: r.ints(n, 0, top),
      calls: r.list(big ? n : r.int(1, 7), () => { if (r.chance(0.4)) return ['set', r.int(0, n - 1), r.int(0, top)]; const a = r.int(0, n - 1); return ['sum', a, r.int(a, n - 1)] }),
    }
  },
  worst: (n) => ({ nums: range(0, n).map((i) => i % 1000), calls: range(0, n).map((i) => (i % 2 ? ['set', i % 3, i % 1000] : ['sum', Math.min(1, n - 1), Math.max(n - 2, Math.min(1, n - 1))])) }),
  approaches: [{ code: { js: `
class RangeSums {
  constructor(nums) {
    this.nums = [...nums];
    this.cells = [0, ...nums];
    for (let i = 1; i < this.cells.length; i++) {
      const above = i + (i & -i);                       //@ build
      if (above < this.cells.length) this.cells[above] += this.cells[i];   //@ build
    }
  }
  set(i, value) {
    const change = value - this.nums[i];                //@ change
    this.nums[i] = value;                               //@ change
    for (let c = i + 1; c < this.cells.length; c += c & -c) {   //@ up
      this.cells[c] += change;                          //@ up
    }
  }
  sum(first, last) {
    return this.start(last + 1) - this.start(first);    //@ answer
  }
  start(count) {
    let total = 0;
    while (count > 0) {
      total += this.cells[count];                       //@ down
      count -= count & -count;                          //@ down
    }
    return total;
  }
}
` } }],
}
