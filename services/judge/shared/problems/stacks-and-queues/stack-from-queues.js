// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const QUEUE = `
class Queue {
  constructor() {
    this.size = 0;
  }
  add(value) {
    const node = { value, next: null };
    if (this.size) this.last.next = node;
    else this.first = node;
    this.last = node;
    this.size++;
  }
  take() {
    const { value } = this.first;
    this.first = this.first.next;
    this.size--;
    return value;
  }
}
`
export default {
  level: 'easy',
  sections: ['design'],
  call: {
    kind: 'class',
    name: 'QueueStack',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: -1000000000, max: 1000000000, least: 1, upTo: 1000, most: 14 } },
    does: { push: { takes: { x: 'int' } }, pop: { gives: 'int' }, top: { gives: 'int' } },
    valid({ calls }) {
      let size = 0
      for (const [verb] of calls) {
        if (verb !== 'push' && !size) return `There is a ${verb} while the stack is empty.`
        size += verb === 'push' ? 1 : verb === 'pop' ? -1 : 0
      }
    },
  },
  examples: [
    { in: { calls: [['push', 3], ['push', 8], ['push', 5], ['pop'], ['top'], ['push', 2], ['pop'], ['pop']] }, out: [null, null, null, 5, 8, null, 2, 8], why: 'The newest leaves first. After the 5 is gone the 8 is the newest, until the 2 comes. The 3 is still there at the end.' },
    { in: { calls: [['push', 6], ['push', 1], ['top'], ['top'], ['pop']] }, out: [null, null, 1, 1, 1], why: 'top only names the 1, so it is still there for the pop.' },
  ],
  cases: [
    { name: 'In and out again', in: { calls: [['push', 4], ['pop'], ['push', 9], ['pop']] } },
    { name: 'First all in, then all out', in: { calls: [['push', 1], ['push', 2], ['push', 3], ['push', 4], ['pop'], ['pop'], ['pop'], ['pop']] } },
    { name: 'The top after each pop', in: { calls: [['push', 1], ['push', 2], ['push', 3], ['top'], ['pop'], ['top'], ['pop'], ['top']] } },
    { name: 'Looking, then pushing', in: { calls: [['push', 1], ['push', 2], ['top'], ['push', 3], ['pop'], ['pop'], ['pop']] } },
    { name: 'Emptied, then filled again', in: { calls: [['push', 5], ['push', 6], ['pop'], ['pop'], ['push', 7], ['push', 8], ['top']] } },
    { name: 'Equal numbers', in: { calls: [['push', 2], ['push', 9], ['push', 9], ['pop'], ['top'], ['pop'], ['top']] } },
    { name: 'Smallest and largest values', in: { calls: [['push', -1000000000], ['push', 1000000000], ['push', 0], ['pop'], ['pop'], ['pop']] } },
    { name: 'A single call', in: { calls: [['push', 0]] } },
  ],
  large: [100, 1000],
  random(r, n = r.int(1, 14)) {
    let size = 0
    return { calls: r.list(n, () => { const verb = size ? r.pick(['push', 'push', 'pop', 'top']) : 'push'; size += verb === 'push' ? 1 : verb === 'pop' ? -1 : 0; return verb === 'push' ? [verb, r.int(-9, 20)] : [verb] }) }
  },
  worst: (n) => ({ calls: Array.from({ length: n }, (_, i) => (i < n / 2 ? ['push', i] : ['pop'])) }),
  approaches: [{ code: { js: `
class QueueStack {
  constructor() {
    this.numbers = new Queue();                  //@ begin
  }
  push(x) {
    this.numbers.add(x);                         //@ push
    for (let i = 1; i < this.numbers.size; i++) {   //@ turn
      this.numbers.add(this.numbers.take());     //@ turn
    }
  }
  pop() {
    return this.numbers.take();                  //@ pop
  }
  top() {
    return this.numbers.first.value;             //@ top
  }
}
${QUEUE}` } }],
}
