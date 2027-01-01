// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['stacks-and-queues'],
  call: {
    kind: 'class',
    name: 'MinStack',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: -1000000000, max: 1000000000, least: 1, upTo: 100000, most: 14 } },
    does: { push: { takes: { x: 'int' } }, pop: { gives: 'int' }, min: { gives: 'int' } },
    valid({ calls }) {
      let size = 0
      for (const [verb] of calls) {
        if (verb !== 'push' && !size) return `There is a ${verb} while the stack is empty.`
        size += verb === 'push' ? 1 : verb === 'pop' ? -1 : 0
      }
    },
  },
  examples: [
    { in: { calls: [['push', 6], ['push', 3], ['push', 8], ['min'], ['pop'], ['pop'], ['min']] }, out: [null, null, null, 3, 8, 3, 6], why: 'With 6, 3, 8 in the stack the smallest is 3. After 8 and 3 are gone only 6 is left. A push returns nothing.' },
    { in: { calls: [['push', 2], ['push', 2], ['pop'], ['min']] }, out: [null, null, 2, 2], why: 'One of the two equal numbers is still there.' },
  ],
  cases: [
    { name: 'One number', in: { calls: [['push', 5], ['min'], ['pop']] } },
    { name: 'Falling numbers', in: { calls: [['push', 3], ['push', 2], ['push', 1], ['min'], ['pop'], ['min'], ['pop'], ['min']] } },
    { name: 'Rising numbers', in: { calls: [['push', 1], ['push', 2], ['push', 3], ['min'], ['pop'], ['pop'], ['min']] } },
    { name: 'The smallest twice', in: { calls: [['push', 5], ['push', 1], ['push', 1], ['pop'], ['min'], ['pop'], ['min']] } },
    { name: 'Emptied and filled again', in: { calls: [['push', 1], ['pop'], ['push', 9], ['min']] } },
    { name: 'Smallest and largest', in: { calls: [['push', 1000000000], ['min'], ['push', -1000000000], ['min'], ['pop'], ['min']] } },
    { name: 'A single 0', in: { calls: [['push', 0]] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 14)) {
    let size = 0
    return { calls: r.list(n, () => { const verb = size ? r.pick(['push', 'push', 'pop', 'min']) : 'push'; size += verb === 'push' ? 1 : verb === 'pop' ? -1 : 0; return verb === 'push' ? [verb, r.int(-4, 8)] : [verb] }) }
  },
  worst: (n) => ({ calls: Array.from({ length: n }, (_, i) => (i < n / 2 ? ['push', i] : ['min'])) }),
  approaches: [{ code: { js: `
class MinStack {
  constructor() {
    this.numbers = [];
    this.least = [];
  }
  push(x) {
    const before = this.least[this.least.length - 1] ?? x;   //@ push
    this.numbers.push(x);                                    //@ push
    this.least.push(Math.min(x, before));                    //@ least first
  }
  pop() {
    this.least.pop();                                        //@ pop
    return this.numbers.pop();                               //@ pop
  }
  min() {
    return this.least[this.least.length - 1];                //@ min
  }
}
` } }],
}
