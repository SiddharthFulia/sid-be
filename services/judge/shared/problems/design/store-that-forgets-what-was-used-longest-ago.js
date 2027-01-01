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
  cases: [
    { name: 'Reading an empty store', in: { room: 2, calls: [['get', 3]] } },
    { name: 'A new value while the store is full', in: { room: 3, calls: [['put', 1, 1], ['put', 2, 2], ['put', 3, 3], ['put', 3, 33], ['get', 1], ['get', 2], ['get', 3]] } },
    { name: 'Reading saves a pair', in: { room: 2, calls: [['put', 1, 10], ['put', 2, 20], ['get', 1], ['put', 3, 30], ['get', 1], ['get', 2]] } },
    { name: 'A new value saves a pair', in: { room: 2, calls: [['put', 1, 10], ['put', 2, 20], ['put', 1, 11], ['put', 3, 30], ['get', 1], ['get', 2]] } },
    { name: 'A search without result saves nothing', in: { room: 2, calls: [['put', 1, 10], ['put', 2, 20], ['get', 7], ['put', 3, 30], ['get', 1], ['get', 2]] } },
    { name: 'A pair comes back', in: { room: 1, calls: [['put', 1, 10], ['put', 2, 20], ['put', 1, 12], ['get', 1], ['get', 2]] } },
    { name: 'The middle one is read', in: { room: 3, calls: [['put', 1, 1], ['put', 2, 2], ['put', 3, 3], ['get', 2], ['put', 4, 4], ['put', 5, 5], ['get', 2], ['get', 3]] } },
    { name: 'The same key again and again', in: { room: 2, calls: [['put', 3, 1], ['put', 1, 1], ['put', 1, 2], ['put', 1, 3], ['get', 3], ['get', 1]] } },
    { name: 'The value 0', in: { room: 1, calls: [['put', 0, 0], ['get', 0]] } },
    { name: 'The largest key and value', in: { room: 1, calls: [['put', 1000000000, 1000000000], ['get', 1000000000]] } },
  ],
  large: [1000, 50000],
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
