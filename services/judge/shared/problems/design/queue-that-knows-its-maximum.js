// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['stacks-and-queues'],
  call: {
    kind: 'class',
    name: 'Belt',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 1, max: 1000000000, least: 1, upTo: 50000, most: 14 } },
    does: { load: { takes: { kg: 'int' } }, unload: { gives: 'int' }, heaviest: { gives: 'int' } },
    valid({ calls }) {
      let size = 0
      for (const [verb] of calls) {
        if (verb !== 'load' && !size) return `There is a call of ${verb} while the belt is empty.`
        size += verb === 'load' ? 1 : verb === 'unload' ? -1 : 0
      }
    },
  },
  examples: [
    { in: { calls: [['load', 5], ['load', 9], ['load', 4], ['heaviest'], ['load', 7], ['unload'], ['heaviest'], ['unload'], ['heaviest'], ['load', 7], ['unload'], ['unload'], ['heaviest']] }, out: [null, null, null, 9, null, 5, 9, 9, 7, null, 4, 7, 7], why: 'When the 5 leaves, 9 stays the largest. When the 9 itself leaves, it is 7. At the end one 7 leaves, but the second one still lies there.' },
    { in: { calls: [['load', 2], ['load', 3], ['heaviest'], ['load', 8], ['heaviest'], ['unload'], ['unload'], ['heaviest']] }, out: [null, null, 3, null, 8, 2, 3, 8], why: 'The weights rise, so the newest parcel is always the heaviest and stays to the end.' },
  ],
  cases: [
    { name: 'A single parcel', in: { calls: [['load', 6], ['heaviest'], ['unload']] } },
    { name: 'Weights fall', in: { calls: [['load', 9], ['load', 6], ['load', 2], ['heaviest'], ['unload'], ['heaviest'], ['unload'], ['heaviest']] } },
    { name: 'Weights rise', in: { calls: [['load', 1], ['load', 2], ['load', 3], ['unload'], ['heaviest'], ['unload'], ['heaviest'], ['unload']] } },
    { name: 'All equally heavy', in: { calls: [['load', 4], ['load', 4], ['load', 4], ['unload'], ['heaviest'], ['unload'], ['heaviest']] } },
    { name: 'The belt runs empty in between', in: { calls: [['load', 8], ['unload'], ['load', 3], ['heaviest'], ['unload'], ['load', 5], ['heaviest']] } },
    { name: 'The heaviest in the middle', in: { calls: [['load', 2], ['load', 7], ['load', 3], ['load', 5], ['unload'], ['unload'], ['heaviest'], ['unload'], ['heaviest']] } },
    { name: 'Two equal ones around a lighter one', in: { calls: [['load', 9], ['load', 1], ['load', 9], ['unload'], ['heaviest'], ['unload'], ['heaviest']] } },
    { name: 'New ones while old ones leave', in: { calls: [['load', 6], ['load', 2], ['unload'], ['load', 4], ['heaviest'], ['load', 1], ['unload'], ['heaviest'], ['unload'], ['heaviest']] } },
    { name: 'Largest weights', in: { calls: [['load', 1000000000], ['load', 1], ['heaviest'], ['unload'], ['heaviest']] } },
    { name: 'A single parcel, the lightest', in: { calls: [['load', 1]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(4, 13)) {
    let size = 0
    return { calls: r.list(n, () => {
      const verb = size ? r.pick(['load', 'load', 'unload', 'heaviest', 'heaviest']) : 'load'
      size += verb === 'load' ? 1 : verb === 'unload' ? -1 : 0
      return verb === 'load' ? ['load', r.int(1, n > 13 ? 1000 : 9)] : [verb]
    }) }
  },
  worst: (n) => ({ calls: Array.from({ length: n }, (_, i) => (i < n / 2 ? ['load', n - i] : i % 8 ? ['heaviest'] : ['unload'])) }),
  approaches: [{ code: { js: `
// a list that remembers its front
class Queue {
  constructor() {
    this.items = [];
    this.front = 0;
  }
  get empty() { return this.front === this.items.length; }
  get first() { return this.items[this.front]; }
  get last() { return this.items[this.items.length - 1]; }
}

class Belt {
  constructor() {
    this.belt = new Queue();                     //@ begin
    this.hopes = new Queue();                    //@ begin
  }
  load(kg) {
    this.belt.items.push(kg);
    while (!this.hopes.empty && this.hopes.last < kg) {   //@ drive
      this.hopes.items.pop();                    //@ drive
    }
    this.hopes.items.push(kg);                   //@ join
  }
  unload() {
    const kg = this.belt.first;                  //@ unload
    this.belt.front++;                           //@ unload
    if (this.hopes.first === kg) {               //@ both
      this.hopes.front++;                        //@ both
    }
    return kg;
  }
  heaviest() {
    return this.hopes.first;                     //@ ask
  }
}
` } }],
}
