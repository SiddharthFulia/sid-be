// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['design'],
  call: {
    kind: 'class',
    name: 'BusLine',
    takes: {
      charges: { type: 'int[]', label: 'Charge of each section', min: -1000, max: 1000, least: 1, upTo: 50000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: -1000, max: 49999, least: 1, upTo: 20000, most: 8 },
    },
    does: { set: { takes: { i: 'int', charge: 'int' } }, gain: { takes: { first: 'int', last: 'int' }, gives: 'int' } },
    valid({ charges, calls }) {
      for (const [verb, a, b] of calls) {
        if (a < 0 || a >= charges.length || (verb === 'gain' && b >= charges.length)) return `Calls: the sections go from 0 to ${charges.length - 1}.`
        if (verb === 'gain' && a > b) return `Calls: gain ${a} ${b} ends before it begins.`
        if (verb === 'set' && b > 1000) return 'Calls: a charge goes from -1000 to 1000.'
      }
      return undefined
    },
  },
  examples: [
    { in: { charges: [2, -4, 3, -1, 5, -6, 4, 2], calls: [['gain', 0, 7], ['gain', 3, 7], ['set', 5, -1], ['gain', 1, 6], ['gain', 5, 5]] }, out: [7, 6, null, 10, -1], why: 'First 3 − 1 + 5 = 7. From section 3 on the 4 + 2 = 6 is better than the 5 alone. With only 1 lost in section 5 it pays to go on: 3 − 1 + 5 − 1 + 4 = 10. A single section has no choice.' },
    { in: { charges: [-5, -2, -9], calls: [['gain', 0, 2], ['gain', 2, 2], ['set', 0, 0], ['gain', 0, 1]] }, out: [-2, -9, null, 0], why: 'One section has to be chosen, also when all of them cost charge.' },
    { in: { charges: [6, -1, 6], calls: [['gain', 0, 2], ['set', 1, -7], ['gain', 0, 2]] }, out: [11, null, 6], why: 'A loss of 1 between two wins is worth it, a loss of 7 is not.' },
  ],
  cases: [
    { name: 'One section', in: { charges: [4], calls: [['gain', 0, 0], ['set', 0, -3], ['gain', 0, 0]] } },
    { name: 'Uphill everywhere', in: { charges: [-3, -1, -4, -1, -5], calls: [['gain', 0, 4], ['gain', 2, 4], ['gain', 4, 4], ['set', 2, -1], ['gain', 1, 3]] } },
    { name: 'Everything is won', in: { charges: [1, 2, 3, 4, 5, 6, 7], calls: [['gain', 0, 6], ['gain', 1, 5], ['gain', 2, 2]] } },
    { name: 'Through a whole part', in: { charges: [-9, 4, 1, 1, 1, 1, 4, -9], calls: [['gain', 0, 7], ['set', 3, -2], ['gain', 0, 7], ['set', 4, -8], ['gain', 0, 7]] } },
    { name: 'The order of the parts matters', in: { charges: [5, -9, 1, 1, -9, 6, -20, 7], calls: [['gain', 1, 5], ['gain', 0, 6], ['gain', 2, 7], ['gain', 1, 4]] } },
    { name: 'All ranges of five sections', in: { charges: [3, -2, 4, -7, 5], calls: range(0, 5).flatMap((a) => range(a, 5).map((b) => ['gain', a, b])) } },
    { name: 'A part that costs too much to cross', in: { charges: [0, 0, 0, 5, 3, -9, -9, 3, 4], calls: [['gain', 0, 8], ['gain', 4, 8], ['set', 5, 1], ['set', 6, 1], ['gain', 0, 8]] } },
    { name: 'Zeros between losses', in: { charges: [-2, 0, -2, 0, 0, -2], calls: [['gain', 0, 5], ['gain', 0, 0], ['gain', 2, 5]] } },
    { name: 'Largest numbers', in: { charges: [1000, 1000, -1000, 1000, 1000], calls: [['gain', 0, 4], ['set', 2, 1000], ['gain', 0, 4], ['set', 2, -1000], ['gain', 1, 3]] } },
    { name: 'A single section that costs', in: { charges: [-5], calls: [['gain', 0, 0]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    const large = n > 8, top = large ? 1000 : 9
    return {
      charges: r.ints(n, -top, top),
      calls: r.list(large ? Math.min(n, 20000) : r.int(1, 7), () => { const a = r.int(0, n - 1); return r.chance(0.35) ? ['set', a, r.int(-top, top)] : ['gain', a, r.int(a, n - 1)] }),
    }
  },
  worst: (n) => ({ charges: range(0, n).map((i) => (i % 3 === 1 ? -900 : 800)), calls: range(0, Math.min(n, 20000)).map((i) => (i % 2 ? ['set', (i * 7) % n, i % 900] : ['gain', Math.min(1, n - 1), Math.max(Math.min(1, n - 1), n - 2)])) }),
  approaches: [{ code: { js: `
class BusLine {
  constructor(charges) {
    this.size = 1;
    while (this.size < charges.length) this.size *= 2;
    this.parts = Array(2 * this.size).fill(null);
    charges.forEach((x, i) => { this.parts[this.size + i] = this.alone(x); });   //@ leaf
    for (let i = this.size - 1; i > 0; i--) this.refresh(i);
  }
  alone(x) {
    return { sum: x, front: x, back: x, best: x };
  }
  join(a, b) {
    if (!a || !b) return a || b;              //@ up
    return {
      sum: a.sum + b.sum,                                //@ sum
      front: Math.max(a.front, a.sum + b.front),         //@ front
      back: Math.max(b.back, b.sum + a.back),            //@ back
      best: Math.max(a.best, b.best, a.back + b.front),  //@ best
    };
  }
  refresh(i) {
    this.parts[i] = this.join(this.parts[2 * i], this.parts[2 * i + 1]);
  }
  set(i, charge) {
    i += this.size;
    this.parts[i] = this.alone(charge);       //@ set
    while (i > 1) {
      i >>= 1;
      this.refresh(i);
    }
  }
  gain(first, last) {
    const ask = (i, lo, hi) => {
      if (last < lo || hi < first) return null;
      if (first <= lo && hi <= last) return this.parts[i];   //@ part
      const middle = (lo + hi) >> 1;
      return this.join(ask(2 * i, lo, middle), ask(2 * i + 1, middle + 1, hi));
    };
    return ask(1, 0, this.size - 1).best;     //@ answer
  }
}
` } }],
}
