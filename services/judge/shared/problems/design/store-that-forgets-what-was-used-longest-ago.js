// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['linked-lists'],
  call: {
    kind: 'class',
    name: 'RecentStore',
    takes: {
      room: { type: 'int', label: 'Room', min: 1, max: 12500, most: 4 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 12 },
    },
    does: { put: { takes: { key: 'int', value: 'int' } }, get: { takes: { key: 'int' }, gives: 'int' } },
  },
  examples: [
    { in: { room: 3, calls: [['put', 5, 50], ['put', 8, 80], ['put', 2, 20], ['get', 5], ['put', 9, 90], ['get', 8], ['put', 2, 21], ['put', 7, 70], ['get', 5], ['get', 2]] }, out: [null, null, null, 50, null, -1, null, null, -1, 21], why: 'With room for 3, the 9 pushes out the 8, because the 5 was read just before. The 7 pushes out the 5, because the 2 got a new value.' },
    { in: { room: 2, calls: [['put', 1, 10], ['put', 2, 20], ['put', 2, 25], ['get', 1], ['get', 2]] }, out: [null, null, null, 10, 25], why: 'Room for 2, and both are taken. Changing the value of 2 needs no new place, so nothing leaves.' },
    { in: { room: 1, calls: [['put', 4, 7], ['put', 6, 9], ['get', 4], ['get', 6]] }, out: [null, null, -1, 9], why: 'With room for 1 each new key pushes out the one before.' },
  ],
  hidden: [
    { name: 'Reading an empty store', in: { room: 2, calls: [['get', 3]] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'A new value while the store is full', in: { room: 3, calls: [['put', 1, 1], ['put', 2, 2], ['put', 3, 3], ['put', 3, 33], ['get', 1], ['get', 2], ['get', 3]] }, breaks: 'Code that pushes a pair out although the key is already there.', catches: ['Pushes a pair out although the key is already there'] },
    { name: 'Reading saves a pair', in: { room: 2, calls: [['put', 1, 10], ['put', 2, 20], ['get', 1], ['put', 3, 30], ['get', 1], ['get', 2]] }, breaks: 'Code that does not count reading as a use.', catches: ['Does not count reading as a use', 'Keeps one pair more than there is room for'] },
    { name: 'A new value saves a pair', in: { room: 2, calls: [['put', 1, 10], ['put', 2, 20], ['put', 1, 11], ['put', 3, 30], ['get', 1], ['get', 2]] }, breaks: 'Code that does not count a new value as a use.', catches: ['Does not count a new value as a use', 'Keeps one pair more than there is room for'] },
    { name: 'A search without result saves nothing', in: { room: 2, calls: [['put', 1, 10], ['put', 2, 20], ['get', 7], ['put', 3, 30], ['get', 1], ['get', 2]] }, breaks: 'Code that keeps one pair more than there is room for.', catches: ['Keeps one pair more than there is room for'] },
    { name: 'A pair comes back', in: { room: 1, calls: [['put', 1, 10], ['put', 2, 20], ['put', 1, 12], ['get', 1], ['get', 2]] }, breaks: 'Code that keeps one pair more than there is room for.', catches: ['Keeps one pair more than there is room for'] },
    { name: 'The middle one is read', in: { room: 3, calls: [['put', 1, 1], ['put', 2, 2], ['put', 3, 3], ['get', 2], ['put', 4, 4], ['put', 5, 5], ['get', 2], ['get', 3]] }, breaks: 'Code that does not count reading as a use, or that keeps one pair more than there is room for.', catches: ['Does not count reading as a use', 'Keeps one pair more than there is room for'] },
    { name: 'The same key again and again', in: { room: 2, calls: [['put', 3, 1], ['put', 1, 1], ['put', 1, 2], ['put', 1, 3], ['get', 3], ['get', 1]] }, breaks: 'Code that pushes a pair out although the key is already there.', catches: ['Pushes a pair out although the key is already there'] },
    { name: 'The value 0', in: { room: 1, calls: [['put', 0, 0], ['get', 0]] }, breaks: 'Code that takes the value 0 for “not there”.' },
    { name: 'The largest key and value', in: { room: 1, calls: [['put', 1000000000, 1000000000], ['get', 1000000000]] }, breaks: 'A list with a place for every possible key: for the key 1,000,000,000 that takes gigabytes.' },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that does not count a new value as a use, or that pushes a pair out although the key is already there.', catches: ['Does not count reading as a use', 'Does not count a new value as a use', 'Pushes a pair out although the key is already there', 'Keeps one pair more than there is room for'], near: ['list-in-order-of-use: python'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “A list in the order of use” runs out of time here in Python.', catches: ['list-in-order-of-use: python'], near: ['list-in-order-of-use: js'] },
  ],
  random(r, n = r.int(4, 12)) {
    const room = n > 12 ? r.int(1, n >> 2) : r.int(1, 3), keys = n > 12 ? room * 2 : room + 1
    return { room, calls: r.list(n, () => (r.chance(0.6) ? ['put', r.int(1, keys), r.int(0, 99)] : ['get', r.int(1, keys)])) }
  },
  worst(n) {
    const room = Math.max(1, n >> 2)
    return { room, calls: Array.from({ length: n }, (_, i) => (i < 2 * room ? ['put', i, i] : ['get', room + ((i * 7) % room)])) }
  },
  approaches: [{ code: { js: `
class RecentStore {
  constructor(room) {
    this.room = room;                            //@ begin
    this.nodes = new Map();                      //@ begin
    this.guard = {};                             //@ begin
    this.guard.before = this.guard.after = this.guard;   //@ begin
  }
  get(key) {
    const node = this.nodes.get(key);            //@ find
    if (!node) return -1;                        //@ miss
    this.takeOut(node);
    this.putLast(node);
    return node.value;
  }
  put(key, value) {
    let node = this.nodes.get(key);
    if (node) {
      node.value = value;                        //@ change
      this.takeOut(node);
    } else {
      if (this.nodes.size === this.room) {       //@ drop
        const oldest = this.guard.after;         //@ drop
        this.takeOut(oldest);                    //@ drop
        this.nodes.delete(oldest.key);           //@ drop
      }
      node = { key, value, before: null, after: null };   //@ add
      this.nodes.set(key, node);                 //@ add
    }
    this.putLast(node);
  }
  takeOut(node) {
    node.before.after = node.after;              //@ out
    node.after.before = node.before;             //@ out
  }
  putLast(node) {
    const newest = this.guard.before;            //@ last
    node.before = newest;                        //@ last
    node.after = this.guard;                     //@ last
    newest.after = this.guard.before = node;     //@ last
  }
}
` } }],
}
