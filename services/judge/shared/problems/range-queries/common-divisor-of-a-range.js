// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    kind: 'class',
    name: 'RangeDivisor',
    takes: {
      ropes: { type: 'int[]', label: 'Length of each rope', min: 1, max: 100000, least: 1, upTo: 20000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 100000, least: 1, upTo: 20000, most: 6 },
    },
    does: { set: { takes: { i: 'int', length: 'int' } }, divisor: { takes: { first: 'int', last: 'int' }, gives: 'int' } },
    valid({ ropes, calls }) {
      for (const [verb, a, b] of calls) {
        if (a >= ropes.length || (verb === 'divisor' && b >= ropes.length)) return `Calls: the places go from 0 to ${ropes.length - 1}.`
        if (verb === 'set' && b < 1) return 'Calls: a rope is at least 1 long.'
        if (verb === 'divisor' && a > b) return `Calls: divisor ${a} ${b} ends before it begins.`
      }
      return undefined
    },
  },
  examples: [
    { in: { ropes: [35, 18, 12, 30, 42, 24, 54, 20], calls: [['divisor', 1, 6], ['set', 3, 27], ['divisor', 1, 6], ['set', 3, 48], ['divisor', 2, 5]] }, out: [6, null, 3, null, 6], why: 'Pieces of 6 fit into 18, 12, 30, 42, 24 and 54. A rope of 27 only allows pieces of 3. With 48 in its place, the ropes 12, 48, 42 and 24 can be cut into sixes again.' },
    { in: { ropes: [6, 10, 15], calls: [['divisor', 0, 1], ['divisor', 1, 2], ['divisor', 0, 2], ['divisor', 2, 2]] }, out: [2, 5, 1, 15], why: '6 and 10 share 2, 10 and 15 share 5. But no number except 1 divides all three. A single rope can stay whole.' },
    { in: { ropes: [8, 8], calls: [['set', 0, 100], ['divisor', 0, 1]] }, out: [null, 4], why: '100 is 25 · 4 and 8 is 2 · 4. Pieces of 8 would leave 4 over on the long rope.' },
  ],
  cases: [
    { name: 'One rope', in: { ropes: [40], calls: [['divisor', 0, 0], ['set', 0, 7], ['divisor', 0, 0]] } },
    { name: 'Neighbours share, all three do not', in: { ropes: [30, 42, 70, 105], calls: [['divisor', 0, 1], ['divisor', 1, 2], ['divisor', 0, 3], ['divisor', 1, 3]] } },
    { name: 'The divisor rises after a change', in: { ropes: [12, 7, 24, 36], calls: [['divisor', 0, 3], ['set', 1, 60], ['divisor', 0, 3], ['divisor', 0, 1]] } },
    { name: 'All ranges of five ropes', in: { ropes: [8, 12, 18, 27, 9], calls: range(0, 5).flatMap((a) => range(a, 5).map((b) => ['divisor', a, b])) } },
    { name: 'The odd one stands at the end', in: { ropes: [20, 40, 60, 80, 90], calls: [['divisor', 0, 3], ['divisor', 0, 4], ['divisor', 3, 4]] } },
    { name: 'All equally long', in: { ropes: [14, 14, 14], calls: [['divisor', 0, 2], ['set', 2, 21], ['divisor', 0, 2], ['set', 2, 14], ['divisor', 0, 2]] } },
    { name: 'Longest and shortest ropes', in: { ropes: [100000, 99999, 1, 100000], calls: [['divisor', 0, 1], ['divisor', 3, 3], ['divisor', 2, 3], ['set', 2, 50000], ['divisor', 2, 3]] } },
    { name: 'A single rope', in: { ropes: [12], calls: [['divisor', 0, 0]] } },
  ],
  large: [1000, 20000],
  random(r, n) {
    const many = n ?? r.int(1, 8), base = r.pick([1, 2, 3, 6, 10]), some = () => (n ? r.int(1, 2000) * r.pick([6, 12, 30, 50]) : base * r.int(1, 12))
    return {
      ropes: r.list(many, some),
      calls: r.list(n ?? r.int(1, 6), () => { if (r.chance(0.4)) return ['set', r.int(0, many - 1), some()]; const a = r.int(0, many - 1); return ['divisor', a, r.int(a, many - 1)] }),
    }
  },
  worst: (n) => ({ ropes: range(0, n).map((i) => 840 * (1 + (i % 100))), calls: range(0, n).map((i) => (i % 2 ? ['set', (i * 7) % n, 840 * (1 + (i % 90))] : ['divisor', 0, n - 1])) }),
  approaches: [{ code: { js: `
function common(a, b) {
  while (b > 0) [a, b] = [b, a % b];
  return a;
}

class RangeDivisor {
  constructor(ropes) {
    this.size = 1;
    while (this.size < ropes.length) this.size *= 2;
    this.parts = Array(2 * this.size).fill(0);
    ropes.forEach((length, i) => { this.parts[this.size + i] = length; });   //@ leaves
    for (let i = this.size - 1; i > 0; i--) this.join(i);   //@ build
  }
  join(i) {
    this.parts[i] = common(this.parts[2 * i], this.parts[2 * i + 1]);   //@ build up
  }
  set(i, length) {
    i += this.size;
    this.parts[i] = length;                             //@ set
    while (i > 1) {
      i >>= 1;                                          //@ up
      this.join(i);                                     //@ up
    }
  }
  divisor(first, last) {
    let lo = first + this.size, hi = last + this.size;  //@ ends
    let piece = 0;
    while (lo <= hi) {
      if (lo % 2 === 1) piece = common(piece, this.parts[lo++]);   //@ left
      if (hi % 2 === 0) piece = common(piece, this.parts[hi--]);   //@ right
      lo >>= 1;                                         //@ level
      hi >>= 1;                                         //@ level
    }
    return piece;                                       //@ answer
  }
}
` } }],
}
