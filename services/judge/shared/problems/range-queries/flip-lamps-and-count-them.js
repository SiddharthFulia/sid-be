// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    kind: 'class',
    name: 'LampRow',
    takes: {
      lamps: { type: 'int[]', label: 'Lamps, 1 on and 0 off', min: 0, max: 1, least: 1, upTo: 50000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 49999, least: 1, upTo: 50000, most: 8 },
    },
    does: { flip: { takes: { first: 'int', last: 'int' } }, count: { takes: { first: 'int', last: 'int' }, gives: 'int' } },
    valid({ lamps, calls }) {
      for (const [verb, a, b] of calls) {
        if (a >= lamps.length || b >= lamps.length) return `Calls: the lamps go from 0 to ${lamps.length - 1}.`
        if (a > b) return `Calls: ${verb} ${a} ${b} ends before it begins.`
      }
      return undefined
    },
  },
  examples: [
    { in: { lamps: [1, 0, 1, 1, 0, 0, 1, 0], calls: [['flip', 0, 3], ['count', 1, 2], ['flip', 0, 7], ['count', 1, 5], ['flip', 2, 3], ['count', 0, 7]] }, out: [null, 1, null, 4, null, 4], why: 'The first flip gives 0 1 0 0 for lamps 0 to 3, so of lamps 1 and 2 one is on. The second one brings these four back to 1 0 1 1 and turns the others.' },
    { in: { lamps: [0, 1, 0, 1, 1], calls: [['flip', 1, 4], ['flip', 1, 4], ['count', 0, 4], ['flip', 0, 4], ['count', 0, 4]] }, out: [null, null, 3, null, 2], why: 'Two equal flips change nothing. When all five are flipped, the 3 that were on go off and the other 2 go on.' },
    { in: { lamps: [1, 1, 1], calls: [['flip', 1, 1], ['count', 0, 2], ['count', 1, 1]] }, out: [null, 2, 0], why: 'A stretch can be a single lamp. Here it goes off.' },
  ],
  cases: [
    { name: 'One lamp', in: { lamps: [0], calls: [['count', 0, 0], ['flip', 0, 0], ['count', 0, 0], ['flip', 0, 0], ['count', 0, 0]] } },
    { name: 'The same stretch three times', in: { lamps: [1, 0, 0, 0, 1, 1, 0, 1], calls: [['flip', 0, 3], ['flip', 0, 3], ['flip', 0, 3], ['count', 0, 3], ['count', 0, 1], ['count', 3, 4]] } },
    { name: 'The same stretch twice', in: { lamps: [1, 1, 0, 0], calls: [['flip', 0, 3], ['flip', 0, 3], ['count', 0, 0], ['count', 1, 2], ['flip', 2, 3], ['flip', 2, 3], ['count', 3, 3]] } },
    { name: 'A flip inside of a flipped part', in: { lamps: [0, 0, 0, 0, 0, 0, 0, 0], calls: [['flip', 0, 7], ['flip', 2, 3], ['count', 0, 7], ['count', 0, 3], ['count', 2, 2]] } },
    { name: 'Three flips around one lamp', in: { lamps: [0, 0, 0, 0, 0, 0, 0, 0], calls: [['flip', 0, 7], ['flip', 0, 3], ['flip', 2, 3], ['count', 3, 3], ['count', 1, 1], ['count', 4, 7], ['count', 1, 4]] } },
    { name: 'Two flips that overlap', in: { lamps: [1, 1, 0, 0, 1, 0], calls: [['flip', 0, 3], ['flip', 2, 5], ['count', 0, 5], ['count', 2, 3], ['count', 4, 5]] } },
    { name: 'All on, then all off', in: { lamps: [1, 1, 1, 1, 1, 1, 1], calls: [['count', 0, 6], ['flip', 0, 6], ['count', 0, 6], ['count', 3, 5]] } },
    { name: 'All stretches after three flips', in: { lamps: [0, 1, 1, 0, 1], calls: [['flip', 1, 3], ['flip', 0, 1], ['flip', 0, 4], ...range(0, 5).flatMap((a) => range(a, 5).map((b) => ['count', a, b]))] } },
    { name: 'One question and no flip', in: { lamps: [1], calls: [['count', 0, 0]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    return {
      lamps: r.ints(n, 0, 1),
      calls: r.list(n > 8 ? n : r.int(2, 8), () => { const a = r.int(0, n - 1); return [r.chance(0.55) ? 'flip' : 'count', a, r.int(a, n - 1)] }),
    }
  },
  worst: (n) => ({ lamps: range(0, n).map((i) => (i % 3 ? 0 : 1)), calls: range(0, n).map((i) => (i % 2 ? ['count', Math.min(1, n - 1), Math.max(n - 2, Math.min(1, n - 1))] : ['flip', i % 5 < n ? i % 5 : 0, n - 1])) }),
  approaches: [{ code: { js: `
class LampRow {
  constructor(lamps) {
    this.size = 1;
    while (this.size < lamps.length) this.size *= 2;
    this.on = Array(2 * this.size).fill(0);
    this.turned = Array(2 * this.size).fill(false);
    lamps.forEach((x, i) => { this.on[this.size + i] = x; });
    for (let i = this.size - 1; i > 0; i--) {
      this.on[i] = this.on[2 * i] + this.on[2 * i + 1];   //@ build
    }
  }
  flip(first, last) {
    const { on, turned } = this;
    const visit = (i, lo, hi) => {
      if (last < lo || hi < first) return;
      if (first <= lo && hi <= last) {
        on[i] = hi - lo + 1 - on[i];                    //@ whole
        turned[i] = !turned[i];                         //@ whole
        return;
      }
      const middle = (lo + hi) >> 1;
      visit(2 * i, lo, middle);                         //@ cut
      visit(2 * i + 1, middle + 1, hi);                 //@ cut
      const both = on[2 * i] + on[2 * i + 1];           //@ join
      on[i] = turned[i] ? hi - lo + 1 - both : both;    //@ join
    };
    visit(1, 0, this.size - 1);
  }
  count(first, last) {
    const { on, turned } = this;
    const ask = (i, lo, hi, odd) => {
      if (last < lo || hi < first) return 0;
      if (first <= lo && hi <= last) return odd ? hi - lo + 1 - on[i] : on[i];   //@ take
      const middle = (lo + hi) >> 1;
      const below = odd !== turned[i];                  //@ carry
      return ask(2 * i, lo, middle, below) + ask(2 * i + 1, middle + 1, hi, below);
    };
    return ask(1, 0, this.size - 1, false);             //@ answer
  }
}
` } }],
}
