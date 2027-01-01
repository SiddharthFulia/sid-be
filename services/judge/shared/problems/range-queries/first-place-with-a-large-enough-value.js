// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    kind: 'class',
    name: 'HutTrail',
    takes: {
      beds: { type: 'int[]', label: 'Free beds in each hut', min: 0, max: 1000, least: 1, upTo: 50000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 49999, least: 1, upTo: 50000, most: 8 },
    },
    does: { set: { takes: { i: 'int', free: 'int' } }, find: { takes: { start: 'int', need: 'int' }, gives: 'int' } },
    valid({ beds, calls }) {
      for (const [verb, a, b] of calls) {
        if (a >= beds.length) return `Calls: the huts go from 0 to ${beds.length - 1}.`
        if (b > 1000) return 'Calls: the number of beds goes up to 1000.'
        if (verb === 'find' && b < 1) return 'Calls: a group needs at least 1 bed.'
      }
      return undefined
    },
  },
  examples: [
    { in: { beds: [4, 2, 6, 3, 5, 1, 9, 7], calls: [['find', 1, 5], ['find', 1, 8], ['set', 6, 3], ['find', 1, 8], ['find', 4, 6]] }, out: [2, 6, null, -1, 7], why: 'From hut 1 on the first with 5 beds or more is hut 2. For 8 beds it is hut 6, until that one has only 3 left. From hut 4 on nobody turns back to hut 2, so 6 beds are found in hut 7.' },
    { in: { beds: [3, 3, 8], calls: [['find', 0, 3], ['find', 1, 4], ['find', 0, 9]] }, out: [0, 2, -1], why: 'Exactly 3 beds are enough for 3 people, and the hut where the group stands counts too. Nine beds are nowhere.' },
    { in: { beds: [5, 0, 1], calls: [['find', 1, 2], ['set', 2, 2], ['find', 1, 2]] }, out: [-1, null, 2], why: 'The 5 lies behind the group. Later hut 2 gets a second bed.' },
  ],
  cases: [
    { name: 'One hut', in: { beds: [2], calls: [['find', 0, 2], ['find', 0, 3], ['set', 0, 3], ['find', 0, 3]] } },
    { name: 'The hut where the group stands', in: { beds: [1, 9, 9, 9, 1], calls: [['find', 1, 9], ['find', 2, 9], ['find', 3, 1], ['find', 4, 1]] } },
    { name: 'Room only behind the group', in: { beds: [9, 8, 7, 1, 1, 1, 1, 1], calls: [['find', 3, 2], ['find', 2, 7], ['find', 1, 9]] } },
    { name: 'The last hut', in: { beds: [0, 0, 0, 0, 0, 0, 4], calls: [['find', 0, 4], ['find', 5, 1], ['find', 6, 4], ['find', 0, 5]] } },
    { name: 'The largest number falls', in: { beds: [2, 9, 3, 4], calls: [['set', 1, 1], ['find', 0, 5], ['find', 0, 4], ['find', 0, 2], ['set', 3, 0], ['find', 0, 4], ['find', 1, 3]] } },
    { name: 'Several large ones, all starts', in: { beds: [1, 6, 1, 7, 6], calls: range(0, 5).flatMap((s) => [5, 7].map((x) => ['find', s, x])) } },
    { name: 'Nothing free, then everything', in: { beds: [0, 0, 0], calls: [['find', 0, 1], ['set', 1, 1000], ['find', 0, 1000], ['find', 2, 1]] } },
    { name: 'No hut has a bed', in: { beds: [0], calls: [['find', 0, 1]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    const large = n > 8, top = large ? 1000 : 9
    return {
      beds: r.list(n, () => (large && r.chance(0.97) ? r.int(0, 700) : r.int(0, top))),
      calls: r.list(large ? n : r.int(2, 7), () => { const i = r.int(0, n - 1); return r.chance(0.35) ? ['set', i, r.int(0, large && r.chance(0.99) ? 700 : top)] : ['find', i, large ? r.int(600, top) : r.int(1, top)] }),
    }
  },
  worst: (n) => ({ beds: range(0, n).map((i) => (i === n - 1 ? 1000 : i % 500)), calls: range(0, n).map((i) => (i % 2 ? ['set', i % 7 < n ? i % 7 : 0, i % 400] : ['find', i % 3 < n ? i % 3 : 0, 900])) }),
  approaches: [{ code: { js: `
class HutTrail {
  constructor(beds) {
    this.size = 1;
    while (this.size < beds.length) this.size *= 2;
    this.cells = Array(2 * this.size).fill(0);
    beds.forEach((x, i) => { this.cells[this.size + i] = x; });
    for (let i = this.size - 1; i > 0; i--) {
      this.cells[i] = Math.max(this.cells[2 * i], this.cells[2 * i + 1]);   //@ build
    }
  }
  set(i, free) {
    i += this.size;
    this.cells[i] = free;                     //@ set
    while (i > 1) {
      i >>= 1;
      this.cells[i] = Math.max(this.cells[2 * i], this.cells[2 * i + 1]);   //@ set
    }
  }
  find(start, need) {
    const { cells, size } = this;
    let i = start + size;
    while (cells[i] < need) {                 //@ refuse enough
      while (i % 2 === 1) i >>= 1;            //@ next
      if (i === 0) return -1;                 //@ none
      i++;                                    //@ next
    }
    while (i < size) {
      i *= 2;                                 //@ left
      if (cells[i] < need) i++;               //@ right
    }
    return i - size;                          //@ found
  }
}
` } }],
}
