// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const bag = () => {
  const all = [], at = new Map()
  return {
    size: () => all.length,
    has: (x) => at.has(x),
    put: (x) => { at.set(x, all.length); all.push(x) },
    take: (i) => { const x = all[i], last = all.pop(); at.delete(x); if (last !== x) { all[i] = last; at.set(last, i) } return x },
  }
}
export default {
  level: 'medium',
  sections: ['range-queries', 'design'],
  call: {
    kind: 'class',
    name: 'LockersInUse',
    takes: {
      limit: { type: 'int', label: 'Largest locker number, limit', min: 1, max: 100000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 1, max: 100000, least: 1, upTo: 100000, most: 12 },
    },
    does: { add: { takes: { number: 'int' } }, remove: { takes: { number: 'int' } }, kth: { takes: { k: 'int' }, gives: 'int' }, smaller: { takes: { number: 'int' }, gives: 'int' } },
    valid({ limit, calls }) {
      const used = new Set()
      for (const [verb, x] of calls) {
        if (verb === 'kth') { if (x > used.size) return `kth ${x}: only ${used.size} ${used.size === 1 ? 'number is' : 'numbers are'} in use at that time.`; continue }
        if (x > limit) return `${verb} ${x}: the numbers go only up to ${limit}.`
        if (verb === 'add') { if (used.has(x)) return `add ${x}: this number is in use already.`; used.add(x) }
        if (verb === 'remove' && !used.delete(x)) return `remove ${x}: this number is not in use.`
      }
      return undefined
    },
  },
  examples: [
    { in: { limit: 8, calls: [['add', 5], ['add', 2], ['add', 7], ['kth', 2], ['add', 4], ['kth', 2], ['smaller', 6], ['remove', 2], ['kth', 2]] }, out: [null, null, null, 5, null, 4, 3, null, 5], why: 'With 2, 5 and 7 the second smallest is 5. After the 4 has come it is 4, and three numbers are smaller than 6. Without the 2 it is 5 again.' },
    { in: { limit: 6, calls: [['add', 3], ['smaller', 3], ['add', 1], ['smaller', 3], ['smaller', 1]] }, out: [null, 0, null, 1, 0], why: 'The 3 is not smaller than itself. As soon as the 1 is there, one number is.' },
    { in: { limit: 1, calls: [['smaller', 1], ['add', 1], ['kth', 1]] }, out: [0, null, 1], why: 'With a single locker only the 1 can be in use.' },
  ],
  cases: [
    { name: 'All in use, all asked for', in: { limit: 4, calls: [['add', 3], ['add', 1], ['add', 4], ['add', 2], ['kth', 1], ['kth', 2], ['kth', 3], ['kth', 4]] } },
    { name: 'Smallest and largest number', in: { limit: 8, calls: [['add', 8], ['add', 1], ['kth', 1], ['kth', 2], ['smaller', 1], ['smaller', 8]] } },
    { name: 'Taken, given back, taken again', in: { limit: 5, calls: [['add', 3], ['remove', 3], ['smaller', 5], ['add', 3], ['kth', 1], ['smaller', 5]] } },
    { name: 'Asked about a number in use', in: { limit: 7, calls: [['add', 2], ['add', 4], ['add', 6], ['smaller', 4], ['smaller', 6], ['smaller', 2]] } },
    { name: 'Nobody there', in: { limit: 8, calls: [['smaller', 8], ['add', 6], ['remove', 6], ['smaller', 8]] } },
    { name: 'The limit is no power of two', in: { limit: 6, calls: [['add', 6], ['add', 5], ['kth', 2], ['kth', 1], ['remove', 5], ['kth', 1]] } },
    { name: 'Neighbours in the upper half', in: { limit: 7, calls: [['add', 7], ['add', 6], ['add', 5], ['kth', 3], ['kth', 2], ['smaller', 7]] } },
    { name: 'A large limit, few numbers', in: { limit: 100000, calls: [['add', 99999], ['add', 65536], ['add', 65537], ['kth', 2], ['kth', 3], ['smaller', 100000], ['smaller', 65536]] } },
    { name: 'One question and no number', in: { limit: 5, calls: [['smaller', 5]] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(4, 12)) {
    const limit = n > 12 ? n : r.int(3, 8), used = bag(), calls = []
    while (calls.length < n) {
      const what = r.int(0, 9)
      if (what < 4 || !used.size()) {
        const x = r.int(1, limit)
        if (used.has(x)) calls.push(['smaller', x])
        else { used.put(x); calls.push(['add', x]) }
      } else if (what < 6) calls.push(['remove', used.take(r.int(0, used.size() - 1))])
      else calls.push(what < 8 ? ['kth', r.int(1, used.size())] : ['smaller', r.int(1, limit)])
    }
    return { limit, calls }
  },
  worst(n) {
    const half = (n >> 1) + 1, front = 100001 - half
    return { limit: 100000, calls: Array.from({ length: n }, (_, i) => (i < half ? ['add', 100000 - i] : [['remove', front], ['kth', half - 1], ['add', front], ['smaller', 100000]][(i - half) % 4])) }
  },
  approaches: [{ code: { js: `
class LockersInUse {
  constructor(limit) {
    this.cells = Array(limit + 1).fill(0);         //@ begin
  }
  add(number) { this.change(number, 1); }
  remove(number) { this.change(number, -1); }

  change(number, by) {
    let i = number;
    while (i < this.cells.length) {
      this.cells[i] += by;                         //@ change
      i += i & -i;                                 //@ change
    }
  }
  smaller(number) {
    let total = 0, i = number - 1;
    while (i > 0) {                                //@ sum
      total += this.cells[i];                      //@ cell
      i -= i & -i;                                 //@ cell
    }
    return total;                                  //@ total
  }
  kth(k) {
    let place = 0;                                 //@ start
    // 2 to the power of 17 is above every limit
    for (let jump = 1 << 17; jump > 0; jump >>= 1) {
      const next = place + jump;
      if (next < this.cells.length && this.cells[next] < k) {   //@ look
        k -= this.cells[next];                     //@ jump
        place = next;                              //@ jump
      }
    }
    return place + 1;                              //@ found
  }
}
` } }],
}
