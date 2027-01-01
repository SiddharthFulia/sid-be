// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'easy',
  sections: ['advanced-graphs'],
  call: {
    kind: 'class',
    name: 'PhoneNet',
    takes: {
      n: { type: 'int', label: 'Farms', min: 2, max: 25000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 24999, least: 1, upTo: 50000, most: 14 },
    },
    does: { addLine: { takes: { a: 'int', b: 'int' } }, canCall: { takes: { a: 'int', b: 'int' }, gives: 'bool' } },
    valid({ n, calls }) {
      for (const [verb, a, b] of calls) {
        if (Math.max(a, b) >= n) return `There is no farm ${Math.max(a, b)}. With ${n} farms the last one is ${n - 1}.`
        if (a === b) return `${verb} ${a} ${b}: take two different farms.`
      }
    },
  },
  examples: [
    { in: { n: 5, calls: [['addLine', 0, 1], ['addLine', 2, 3], ['canCall', 0, 3], ['addLine', 1, 2], ['canCall', 0, 3], ['addLine', 0, 2], ['canCall', 4, 1], ['addLine', 3, 4], ['canCall', 4, 0]] }, out: [null, null, false, null, true, null, false, null, true], why: 'There are 5 farms. 0 reaches 3 only after the line between 1 and 2 is there, and then without a line of its own. Farm 4 gets its first line at the very end.' },
    { in: { n: 3, calls: [['addLine', 0, 1], ['addLine', 2, 1], ['canCall', 0, 2]] }, out: [null, null, true], why: 'There are 3 farms. Both 0 and 2 have a line to 1, so 0 can call 2.' },
  ],
  cases: [
    { name: 'Only a question', in: { n: 2, calls: [['canCall', 0, 1]] } },
    { name: 'One line', in: { n: 2, calls: [['addLine', 1, 0], ['canCall', 0, 1], ['canCall', 1, 0]] } },
    { name: 'The same line twice', in: { n: 3, calls: [['addLine', 0, 2], ['addLine', 2, 0], ['canCall', 2, 1], ['canCall', 0, 2]] } },
    { name: 'A chain from both ends', in: { n: 6, calls: [['addLine', 0, 1], ['addLine', 5, 4], ['addLine', 1, 2], ['addLine', 4, 3], ['canCall', 0, 5], ['addLine', 3, 2], ['canCall', 0, 5], ['canCall', 5, 1]] } },
    { name: 'All lines lead to one farm', in: { n: 7, calls: [['addLine', 0, 6], ['addLine', 1, 6], ['addLine', 2, 6], ['addLine', 3, 6], ['canCall', 0, 3], ['canCall', 1, 4], ['addLine', 6, 4], ['canCall', 4, 1]] } },
    { name: 'Two large groups meet', in: { n: 8, calls: [['addLine', 0, 1], ['addLine', 2, 1], ['addLine', 2, 3], ['addLine', 4, 5], ['addLine', 6, 5], ['addLine', 6, 7], ['canCall', 3, 7], ['addLine', 7, 0], ['canCall', 3, 4], ['canCall', 6, 2]] } },
    { name: 'A ring', in: { n: 4, calls: [['addLine', 0, 1], ['addLine', 1, 2], ['addLine', 2, 3], ['addLine', 3, 0], ['canCall', 1, 3]] } },
  ],
  large: [2000, 50000],
  random(r, size) {
    const n = size ? size >> 1 : r.int(3, 8), pair = () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n] }
    return { n, calls: r.list(size ?? r.int(4, 14), () => [r.chance(0.55) ? 'addLine' : 'canCall', ...pair()]) }
  },
  worst: (size) => { const n = Math.floor(size / 2); return { n, calls: Array.from({ length: size }, (_, i) => (i < n - 1 ? ['addLine', i, i + 1] : ['canCall', 0, n - 1])) } },
  approaches: [{ code: { js: `
class PhoneNet {
  constructor(n) {
    this.parent = Array.from({ length: n }, (_, farm) => farm);   //@ begin
    this.size = Array(n).fill(1);              //@ begin
  }

  top(farm) {
    const parent = this.parent;
    while (parent[farm] !== farm) {            //@ climb
      parent[farm] = parent[parent[farm]];     //@ up
      farm = parent[farm];                     //@ up
    }
    return farm;                               //@ climb
  }

  addLine(p, q) {
    let a = this.top(p), b = this.top(q);      //@ add
    if (a === b) return;                       //@ add same
    if (this.size[a] < this.size[b]) [a, b] = [b, a];   //@ join swap
    this.parent[b] = a;                        //@ join
    this.size[a] += this.size[b];              //@ join
  }

  canCall(a, b) {
    return this.top(a) === this.top(b);        //@ ask
  }
}
` } }],
}
