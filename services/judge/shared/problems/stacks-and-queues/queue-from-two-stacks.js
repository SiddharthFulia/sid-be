// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'easy',
  sections: ['design'],
  call: {
    kind: 'class',
    name: 'StackQueue',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: -1000000000, max: 1000000000, least: 1, upTo: 50000, most: 14 } },
    does: { add: { takes: { x: 'int' } }, take: { gives: 'int' }, first: { gives: 'int' } },
    valid({ calls }) {
      let size = 0
      for (const [verb] of calls) {
        if (verb !== 'add' && !size) return `There is a ${verb} while the queue is empty.`
        size += verb === 'add' ? 1 : verb === 'take' ? -1 : 0
      }
    },
  },
  examples: [
    { in: { calls: [['add', 4], ['add', 7], ['add', 1], ['take'], ['add', 9], ['first'], ['take'], ['take'], ['take']] }, out: [null, null, null, 4, null, 7, 7, 1, 9], why: 'The numbers leave in the order 4, 7, 1, 9, just as they came. first names the 7 and leaves it there. An add returns nothing.' },
    { in: { calls: [['add', 5], ['add', 6], ['first'], ['first'], ['take']] }, out: [null, null, 5, 5, 5], why: 'Asking for the first number twice changes nothing.' },
  ],
  cases: [
    { name: 'In and out again', in: { calls: [['add', 3], ['take'], ['add', 8], ['take']] } },
    { name: 'First all in, then all out', in: { calls: [['add', 1], ['add', 2], ['add', 3], ['add', 4], ['take'], ['take'], ['take'], ['take']] } },
    { name: 'New ones come while old ones leave', in: { calls: [['add', 1], ['add', 2], ['take'], ['add', 3], ['take'], ['add', 4], ['take'], ['take']] } },
    { name: 'Only looking', in: { calls: [['add', 2], ['add', 5], ['first'], ['add', 6], ['first']] } },
    { name: 'Emptied, then filled again', in: { calls: [['add', 1], ['add', 2], ['take'], ['take'], ['add', 3], ['add', 4], ['first'], ['take'], ['first']] } },
    { name: 'Equal numbers', in: { calls: [['add', 7], ['add', 7], ['add', 2], ['take'], ['first'], ['take'], ['take']] } },
    { name: 'Smallest and largest values', in: { calls: [['add', 1000000000], ['add', -1000000000], ['add', 0], ['take'], ['take'], ['take']] } },
    { name: 'A single call', in: { calls: [['add', 0]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 14)) {
    let size = 0
    return { calls: r.list(n, () => { const verb = size ? r.pick(['add', 'add', 'take', 'first']) : 'add'; size += verb === 'add' ? 1 : verb === 'take' ? -1 : 0; return verb === 'add' ? [verb, r.int(-9, 20)] : [verb] }) }
  },
  worst: (n) => ({ calls: Array.from({ length: n }, (_, i) => (i < n / 2 ? ['add', i] : ['take'])) }),
  approaches: [{ code: { js: `
class StackQueue {
  constructor() {
    this.entry = [];                             //@ begin
    this.exit = [];                              //@ begin
  }
  add(x) {
    this.entry.push(x);                          //@ add
  }
  take() {
    this.turnOver();
    return this.exit.pop();                      //@ take
  }
  first() {
    this.turnOver();
    return this.exit[this.exit.length - 1];      //@ first
  }
  turnOver() {
    if (this.exit.length) return;                //@ turn
    while (this.entry.length) {                  //@ turn
      this.exit.push(this.entry.pop());          //@ turn
    }
  }
}
` } }],
}
