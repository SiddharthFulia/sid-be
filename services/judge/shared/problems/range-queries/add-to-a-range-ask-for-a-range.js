// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['design'],
  call: {
    kind: 'class',
    name: 'WateredBeds',
    takes: {
      nums: { type: 'int[]', label: 'Litres per bed at the start', min: 0, max: 99, least: 1, upTo: 50000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: -1000000, max: 1000000, least: 1, upTo: 50000, most: 8 },
    },
    does: { add: { takes: { first: 'int', last: 'int', amount: 'int' } }, sum: { takes: { first: 'int', last: 'int' }, gives: 'long' } },
    valid({ nums, calls }) {
      for (const [verb, a, b, v] of calls) {
        if (a < 0 || b < 0 || a >= nums.length || b >= nums.length) return `Calls: the beds go from 0 to ${nums.length - 1}.`
        if (a > b) return `Calls: ${verb} ${a} ${b} ends before it begins.`
      }
      return undefined
    },
  },
  examples: [
    { in: { nums: [2, 0, 1, 3, 0, 2, 1, 0], calls: [['add', 2, 5, 3], ['sum', 1, 3], ['add', 0, 3, -1], ['sum', 3, 6]] }, out: [null, 10, null, 14], why: 'Beds 2 to 5 get 3 litres each, so beds 1 to 3 have 0 + 4 + 6 = 10. Then beds 0 to 3 lose one each. Beds 3 to 6 have 5 + 3 + 5 + 1 = 14.' },
    { in: { nums: [1, 1, 1, 1], calls: [['add', 0, 3, 5], ['add', 0, 3, 2], ['sum', 0, 3], ['sum', 2, 2]] }, out: [null, null, 32, 8], why: 'Two additions to the same beds count both. Each bed has 1 + 5 + 2 = 8.' },
    { in: { nums: [4], calls: [['sum', 0, 0], ['add', 0, 0, -4], ['sum', 0, 0]] }, out: [4, null, 0], why: 'One bed, and all of its water was noted by mistake.' },
  ],
  cases: [
    { name: 'One bed', in: { nums: [0], calls: [['add', 0, 0, 7], ['sum', 0, 0]] } },
    { name: 'Water all, ask for each bed', in: { nums: [0, 1, 2, 3], calls: [['add', 0, 3, 10], ['sum', 0, 0], ['sum', 1, 1], ['sum', 2, 2], ['sum', 3, 3]] } },
    { name: 'Beds behind the watered ones', in: { nums: [5, 5, 5, 5, 5], calls: [['add', 0, 1, 4], ['sum', 2, 4], ['sum', 0, 4]] } },
    { name: 'A large stretch, then a small one inside', in: { nums: [0, 0, 0, 0, 0, 0, 0, 0], calls: [['add', 0, 7, 2], ['add', 3, 4, 5], ['sum', 0, 3], ['sum', 4, 7], ['sum', 3, 3]] } },
    { name: 'Overlapping at one bed', in: { nums: [1, 2, 3, 4, 5], calls: [['add', 0, 2, 10], ['add', 2, 4, 20], ['sum', 2, 2], ['sum', 0, 2], ['sum', 2, 4]] } },
    { name: 'Given and taken back', in: { nums: [8, 6, 4], calls: [['add', 1, 2, 9], ['add', 1, 2, -9], ['sum', 0, 2], ['sum', 1, 1]] } },
    { name: 'Below zero', in: { nums: [0, 0, 0], calls: [['add', 0, 2, -99], ['sum', 0, 2], ['add', 1, 1, 99], ['sum', 0, 1]] } },
    { name: 'More than 32 bits can hold', in: { nums: range(0, 3000).map(() => 0), calls: [['add', 0, 2999, 1000000], ['sum', 0, 2999], ['add', 0, 2499, 999999], ['sum', 1, 2998], ['add', 0, 2999, -1000000], ['sum', 0, 2999]] } },
    { name: 'All ranges after two additions', in: { nums: [3, 1, 4, 1, 5], calls: [['add', 1, 3, 10], ['add', 0, 2, 1], ...range(0, 5).flatMap((a) => range(a, 5).map((b) => ['sum', a, b]))] } },
    { name: 'One question and nothing added', in: { nums: [7], calls: [['sum', 0, 0]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    const big = n > 8, top = big ? 99 : 9
    return {
      nums: r.ints(n, 0, top),
      calls: r.list(big ? n : r.int(2, 7), () => { const a = r.int(0, n - 1), b = r.int(a, n - 1); return r.chance(0.5) ? ['add', a, b, r.int(-top, top)] : ['sum', a, b] }),
    }
  },
  worst: (n) => ({ nums: range(0, n).map((i) => i % 100), calls: range(0, n).map((i) => (i % 2 ? ['sum', Math.min(1, n - 1), Math.max(n - 2, Math.min(1, n - 1))] : ['add', i % 3 < n ? i % 3 : 0, n - 1, 1000000 - (i % 5)])) }),
  approaches: [{ code: { js: `
class WateredBeds {
  constructor(nums) {
    this.start = [0];
    nums.forEach((x, i) => this.start.push(this.start[i] + x));   //@ build
    this.amounts = Array(nums.length + 1).fill(0);      //@ build
    this.times = Array(nums.length + 1).fill(0);        //@ build
  }
  note(place, amount) {
    for (let i = place + 1; i < this.amounts.length; i += i & -i) {   //@ note
      this.amounts[i] += amount;                        //@ note
      this.times[i] += amount * place;                  //@ note
    }
  }
  add(first, last, amount) {
    this.note(first, amount);
    this.note(last + 1, -amount);
  }
  beginning(k) {
    let amounts = 0, times = 0;
    for (let i = k; i > 0; i -= i & -i) {
      amounts += this.amounts[i];                       //@ beginning
      times += this.times[i];                           //@ beginning
    }
    return this.start[k] + amounts * k - times;         //@ beginning
  }
  sum(first, last) {
    return this.beginning(last + 1) - this.beginning(first);   //@ answer
  }
}
` } }],
}
