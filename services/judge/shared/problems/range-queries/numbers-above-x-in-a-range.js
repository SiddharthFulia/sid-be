// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  call: {
    kind: 'class',
    name: 'RiverLog',
    takes: {
      levels: { type: 'int[]', label: 'Level in each hour', min: 0, max: 20000, least: 1, upTo: 50000, most: 8 },
      calls: { type: 'calls', label: 'Questions, one after the other', min: 0, max: 49999, least: 1, upTo: 20000, most: 8 },
    },
    does: { above: { takes: { first: 'int', last: 'int', mark: 'int' }, gives: 'int' } },
    valid({ levels, calls }) {
      for (const [, a, b, mark] of calls) {
        if (a >= levels.length || b >= levels.length) return `Questions: the hours go from 0 to ${levels.length - 1}.`
        if (a > b) return `Questions: above ${a} ${b} ends before it begins.`
        if (mark > 20000) return 'Questions: a mark goes up to 20,000.'
      }
      return undefined
    },
  },
  examples: [
    { in: { levels: [4, 9, 2, 6, 8, 6, 5, 3], calls: [['above', 1, 6, 5], ['above', 0, 3, 6], ['above', 2, 7, 8], ['above', 4, 4, 7]] }, out: [4, 1, 0, 1], why: 'In hours 1 to 6 the levels 9, 6, 8 and 6 are higher than 5. The 5 itself is not. In hours 0 to 3 only the 9 is higher than 6. The 9 lies outside of the third range.' },
    { in: { levels: [7, 7, 7], calls: [['above', 0, 2, 7], ['above', 0, 2, 6], ['above', 1, 2, 0]] }, out: [0, 3, 2], why: 'Exactly at the mark is not above it. One millimetre lower, and all three hours count.' },
    { in: { levels: [1200, 800, 1500, 900], calls: [['above', 0, 1, 1000], ['above', 2, 3, 1000], ['above', 0, 3, 850]] }, out: [1, 1, 3], why: 'Each question has a range and a mark of its own.' },
  ],
  cases: [
    { name: 'One hour', in: { levels: [5], calls: [['above', 0, 0, 4], ['above', 0, 0, 5], ['above', 0, 0, 6]] } },
    { name: 'All levels equal', in: { levels: [3, 3, 3, 3, 3], calls: [['above', 0, 4, 3], ['above', 1, 3, 2], ['above', 0, 4, 4]] } },
    { name: 'Rising water', in: { levels: [1, 2, 3, 4, 5, 6, 7, 8], calls: [['above', 0, 7, 4], ['above', 0, 3, 4], ['above', 4, 7, 4], ['above', 1, 6, 6], ['above', 3, 5, 0]] } },
    { name: 'Falling water', in: { levels: [9, 7, 5, 3, 1], calls: [['above', 0, 4, 4], ['above', 1, 3, 5], ['above', 3, 4, 0], ['above', 0, 1, 7]] } },
    { name: 'High water outside of the range', in: { levels: [9, 1, 1, 1, 1, 1, 9], calls: [['above', 1, 5, 1], ['above', 1, 5, 0], ['above', 0, 5, 5], ['above', 1, 6, 5]] } },
    { name: 'All ranges of five hours', in: { levels: [2, 6, 4, 6, 1], calls: range(0, 5).flatMap((a) => range(a, 5).map((b) => ['above', a, b, 3])) } },
    { name: 'Dry and flooded', in: { levels: [0, 20000, 0, 20000], calls: [['above', 0, 3, 0], ['above', 0, 3, 19999], ['above', 0, 3, 20000], ['above', 2, 2, 0]] } },
    { name: 'One question, just at the mark', in: { levels: [7], calls: [['above', 0, 0, 7]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    const large = n > 8, top = large ? 20000 : 9
    return {
      levels: r.ints(n, 0, top),
      calls: r.list(large ? Math.min(n, 20000) : r.int(1, 6), () => { const a = r.int(0, n - 1); return ['above', a, r.int(a, n - 1), r.int(0, top)] }),
    }
  },
  worst: (n) => ({ levels: range(0, n).map((i) => (i * 7919) % 20001), calls: range(0, Math.min(n, 20000)).map((i) => ['above', Math.min(1, n - 1), Math.max(Math.min(1, n - 1), n - 2), 5000 + (i % 10000)]) }),
  approaches: [{ code: { js: `
class RiverLog {
  constructor(levels) {
    this.size = 1;
    while (this.size < levels.length) this.size *= 2;
    this.lists = Array(2 * this.size).fill([]);
    levels.forEach((x, h) => { this.lists[this.size + h] = [x]; });   //@ leaf
    for (let i = this.size - 1; i > 0; i--) {
      this.lists[i] = this.merge(this.lists[2 * i], this.lists[2 * i + 1]);
    }
  }
  merge(a, b) {
    const out = [];
    let i = 0, j = 0;
    while (i < a.length || j < b.length) {
      if (j === b.length || a[i] <= b[j]) out.push(a[i++]);   //@ merge
      else out.push(b[j++]);                  //@ merge
    }
    return out;
  }
  higher(list, mark) {
    let lo = 0, hi = list.length;
    while (lo < hi) {
      const middle = (lo + hi) >> 1;
      if (list[middle] > mark) hi = middle;   //@ cut
      else lo = middle + 1;                   //@ cut
    }
    return list.length - lo;                  //@ cut
  }
  above(first, last, mark) {
    let a = first + this.size, b = last + this.size + 1, count = 0;
    while (a < b) {
      if (a % 2 === 1) count += this.higher(this.lists[a++], mark);   //@ part
      if (b % 2 === 1) count += this.higher(this.lists[--b], mark);   //@ part
      a >>= 1;
      b >>= 1;
    }
    return count;                             //@ answer
  }
}
` } }],
}
