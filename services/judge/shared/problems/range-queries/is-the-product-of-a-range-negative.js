// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    kind: 'class',
    name: 'SignalChain',
    takes: {
      factors: { type: 'int[]', label: 'Factor of each box', min: -1000, max: 1000, least: 1, upTo: 50000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: -1000, max: 49999, least: 1, upTo: 50000, most: 8 },
    },
    does: { set: { takes: { i: 'int', factor: 'int' } }, sign: { takes: { first: 'int', last: 'int' }, gives: 'int' } },
    valid({ factors, calls }) {
      for (const [verb, a, b] of calls) {
        if (a < 0 || a >= factors.length || (verb === 'sign' && (b < 0 || b >= factors.length))) return `Calls: the boxes go from 0 to ${factors.length - 1}.`
        if (verb === 'set' && b > 1000) return 'Calls: a factor goes from -1000 to 1000.'
        if (verb === 'sign' && a > b) return `Calls: sign ${a} ${b} ends before it begins.`
      }
      return undefined
    },
  },
  examples: [
    { in: { factors: [4, -3, 2, -5, 6, 0, -2, 7], calls: [['sign', 0, 4], ['set', 1, -9], ['sign', 3, 6], ['set', 4, -6], ['set', 5, 1], ['sign', 3, 6]] }, out: [1, null, 0, null, null, -1], why: 'Two minus signs in boxes 0 to 4 cancel each other. The 0 silences boxes 3 to 6. Once it is gone, −5, −6 and −2 are left there: three minus signs.' },
    { in: { factors: [300, 200, 500, 100], calls: [['sign', 0, 3], ['set', 2, -1], ['sign', 1, 3]] }, out: [1, null, -1], why: 'All four are positive, so the answer is 1. Their product is 3,000,000,000 and does not fit into 32 bits, but nobody asked for it.' },
    { in: { factors: [0, -7, -1], calls: [['sign', 1, 2], ['sign', 0, 2], ['sign', 2, 2]] }, out: [1, 0, -1], why: 'The 0 stands in front of the first range and does not matter there.' },
  ],
  cases: [
    { name: 'One box', in: { factors: [-9], calls: [['sign', 0, 0], ['set', 0, 0], ['sign', 0, 0], ['set', 0, 9], ['sign', 0, 0]] } },
    { name: 'Two zeros, one of them goes', in: { factors: [2, 0, 3, 0, -4], calls: [['set', 1, 5], ['sign', 0, 4], ['sign', 0, 2], ['set', 3, 5], ['sign', 0, 4]] } },
    { name: 'A new number of the same kind', in: { factors: [3, -3, 3, -3], calls: [['set', 1, -900], ['set', 2, 1], ['sign', 0, 3], ['sign', 1, 2]] } },
    { name: 'A minus next to a zero', in: { factors: [1, 1, 0, 1], calls: [['set', 3, -1], ['sign', 0, 3], ['sign', 3, 3], ['set', 2, 1], ['sign', 0, 3]] } },
    { name: 'Zeros on both sides of the range', in: { factors: [0, -2, 5, 0], calls: [['sign', 1, 2], ['sign', 0, 2], ['sign', 1, 3]] } },
    { name: 'Only minus signs, all ranges', in: { factors: [-1, -1, -1, -1, -1], calls: range(0, 5).flatMap((a) => range(a, 5).map((b) => ['sign', a, b])) } },
    { name: 'A product no number can hold', in: { factors: range(0, 120).map((i) => (i % 40 ? 1000 : -1000)), calls: [['sign', 0, 119], ['sign', 1, 119], ['set', 60, 0], ['sign', 0, 119]] } },
    { name: 'A single 0', in: { factors: [0], calls: [['sign', 0, 0]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    const large = n > 8, top = large ? 1000 : 9, zero = large ? 2 / n : 0.12, factor = () => (r.chance(zero) ? 0 : r.int(1, top) * (r.chance(0.5) ? 1 : -1))
    return {
      factors: r.list(n, factor),
      calls: r.list(large ? n : r.int(1, 7), () => { if (r.chance(0.4)) return ['set', r.int(0, n - 1), factor()]; const a = r.int(0, n - 1); return ['sign', a, r.int(a, n - 1)] }),
    }
  },
  worst: (n) => ({ factors: range(0, n).map((i) => (i % 3 ? 7 : -7)), calls: range(0, n).map((i) => (i % 2 ? ['set', 0, i % 4 === 1 ? 5 : -5] : ['sign', 0, n - 1])) }),
  approaches: [{ code: { js: `
class SignalChain {
  constructor(factors) {
    this.size = 1;
    while (this.size < factors.length) this.size *= 2;
    this.cells = Array(2 * this.size).fill(1);
    factors.forEach((x, i) => { this.cells[this.size + i] = Math.sign(x); });
    for (let i = this.size - 1; i > 0; i--) {
      this.cells[i] = this.cells[2 * i] * this.cells[2 * i + 1];   //@ build
    }
  }
  set(i, factor) {
    let sign = Math.sign(factor);
    i += this.size;
    while (i > 0 && this.cells[i] !== sign) {       //@ same
      this.cells[i] = sign;                         //@ turn
      i >>= 1;
      sign = this.cells[2 * i] * this.cells[2 * i + 1];
    }
  }
  sign(first, last) {
    let sign = 1, lo = first + this.size, hi = last + this.size + 1;
    while (lo < hi) {
      if (lo % 2 === 1) sign *= this.cells[lo++];   //@ left
      if (hi % 2 === 1) sign *= this.cells[--hi];   //@ right
      lo >>= 1;
      hi >>= 1;
    }
    return sign || 0;                               //@ answer
  }
}
` } }],
}
