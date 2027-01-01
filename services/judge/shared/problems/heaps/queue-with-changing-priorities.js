// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['design'],
  call: {
    kind: 'class',
    name: 'WaitingRoom',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 1, max: 1000000000, least: 1, upTo: 20000, most: 12 } },
    does: { set: { takes: { name: 'string', urgency: 'int' } }, take: { gives: 'string' } },
    valid: ({ calls }) => (calls.some(([verb, name]) => verb === 'set' && !/^[a-z]{1,8}$/.test(name)) ? 'A name needs 1 to 8 small letters from a to z.' : undefined),
  },
  examples: [
    {
      in: { calls: [['set', 'a', 4], ['set', 'b', 7], ['set', 'c', 2], ['set', 'd', 5], ['take'], ['set', 'd', 1], ['set', 'c', 9], ['take'], ['take'], ['take'], ['take']] },
      out: [null, null, null, null, 'b', null, null, 'c', 'a', 'd', ''],
      why: 'First b is called with 7. Then d would be next, but it gets better and falls from 5 to 1. And c gets worse, from 2 to 9, so it is called before a. At the end nobody is left.',
    },
    { in: { calls: [['set', 'rex', 3], ['set', 'mia', 3], ['set', 'rex', 3], ['take'], ['take'], ['take']] }, out: [null, null, null, 'mia', 'rex', ''], why: 'Both are equally urgent, so the alphabet decides. The second call for rex changes nothing, he is still only once in the room.' },
    { in: { calls: [['set', 'tom', 5], ['take'], ['set', 'tom', 2], ['set', 'kit', 1], ['take']] }, out: [null, 'tom', null, null, 'tom'], why: 'tom leaves and comes back with another problem. Now his urgency is 2, the 5 no longer counts.' },
  ],
  cases: [
    { name: 'Nobody is there', in: { calls: [['take'], ['set', 'a', 1], ['take'], ['take']] } },
    { name: 'The first one falls behind', in: { calls: [['set', 'a', 9], ['set', 'b', 6], ['set', 'c', 7], ['set', 'a', 3], ['take'], ['take'], ['take']] } },
    { name: 'The last one rises to the top', in: { calls: [['set', 'a', 9], ['set', 'b', 8], ['set', 'c', 7], ['set', 'd', 1], ['set', 'd', 10], ['take'], ['take'], ['take'], ['take']] } },
    { name: 'Up and down again', in: { calls: [['set', 'k', 5], ['set', 'm', 6], ['set', 'k', 8], ['set', 'k', 5], ['take'], ['take'], ['take']] } },
    { name: 'Comes back with the same urgency', in: { calls: [['set', 'a', 4], ['set', 'a', 4], ['take'], ['set', 'a', 4], ['set', 'b', 3], ['take'], ['take'], ['take']] } },
    { name: 'All equally urgent', in: { calls: [['set', 'd', 2], ['set', 'b', 2], ['set', 'e', 2], ['set', 'a', 2], ['set', 'c', 2], ['take'], ['take'], ['take'], ['take'], ['take']] } },
    { name: 'Long names, large numbers', in: { calls: [['set', 'pancakes', 1000000000], ['set', 'pan', 1000000000], ['take'], ['set', 'pancakes', 1], ['set', 'p', 1], ['take'], ['take']] } },
    { name: 'Two leave from the middle of the order', in: { calls: [['set', 'a', 20], ['set', 'b', 11], ['set', 'c', 18], ['set', 'd', 5], ['set', 'e', 9], ['set', 'f', 16], ['set', 'g', 14], ['set', 'e', 25], ['set', 'c', 3], ['take'], ['take'], ['take'], ['take'], ['take'], ['take'], ['take']] } },
    { name: 'All in, then all out', in: { calls: [['set', 'a', 3], ['set', 'b', 8], ['set', 'c', 1], ['set', 'd', 12], ['set', 'e', 6], ['set', 'f', 10], ['set', 'g', 4], ['take'], ['take'], ['take'], ['take'], ['take'], ['take'], ['take']] } },
    { name: 'Nothing to take', in: { calls: [['take']] } },
  ],
  large: [1000, 20000],
  random(r, n) {
    const names = n ? Array.from({ length: Math.ceil(n / 5) }, (_, i) => String.fromCharCode(97 + (i % 26), 97 + (Math.floor(i / 26) % 26), 97 + Math.floor(i / 676))) : ['a', 'b', 'c', 'd', 'e'].slice(0, r.int(2, 5))
    return { calls: r.list(n ?? r.int(3, 12), () => (r.chance(n ? 0.2 : 0.35) ? ['take'] : ['set', r.pick(names), r.int(1, n ? 1000000 : 9)])) }
  },
  worst: (n) => ({ calls: range(0, n).map((i) => (i < n / 2 ? ['set', String.fromCharCode(97 + (i % 26), 97 + (Math.floor(i / 26) % 26), 97 + Math.floor(i / 676)), 1 + i] : ['take'])) }),
  approaches: [{ code: { js: `
class WaitingRoom {
  constructor() {
    this.heap = [];           // names, the most urgent first
    this.urgency = new Map();
    this.place = new Map();
  }
  set(name, urgency) {
    if (!this.place.has(name)) this.put(name, this.heap.length);   //@ new
    this.urgency.set(name, urgency);                      //@ set
    this.up(this.place.get(name));
    this.down(this.place.get(name));
  }
  take() {
    if (this.heap.length === 0) return '';                //@ none
    const top = this.heap[0], last = this.heap.pop();     //@ take
    if (last !== top) {
      this.put(last, 0);                                  //@ fill
      this.down(0);
    }
    this.place.delete(top);                               //@ gone
    return top;                                           //@ gone
  }
  up(i) {
    const name = this.heap[i];
    while (i > 0 && this.before(name, this.heap[(i - 1) >> 1])) {      //@ up
      this.put(this.heap[(i - 1) >> 1], i);               //@ up
      i = (i - 1) >> 1;
    }
    this.put(name, i);                                    //@ up
  }
  down(i) {
    const heap = this.heap, name = heap[i];
    while (2 * i + 1 < heap.length) {
      let child = 2 * i + 1;
      if (child + 1 < heap.length && this.before(heap[child + 1], heap[child])) child++;
      if (!this.before(heap[child], name)) break;         //@ below
      this.put(heap[child], i);                           //@ lift
      i = child;
    }
    this.put(name, i);                                    //@ down
  }
  put(name, i) {
    this.heap[i] = name;
    this.place.set(name, i);
  }
  before(a, b) {
    const x = this.urgency.get(a), y = this.urgency.get(b);
    return x > y || (x === y && a < b);
  }
}
` } }],
}
