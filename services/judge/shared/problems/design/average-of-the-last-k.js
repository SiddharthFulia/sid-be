// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['sliding-window', 'stacks-and-queues'],
  call: {
    kind: 'class',
    name: 'LastValues',
    takes: {
      k: { type: 'int', label: 'How many count (k)', min: 1, max: 25000, most: 6 },
      calls: { type: 'calls', label: 'Numbers, one after the other', min: -1000, max: 1000, least: 1, upTo: 50000, most: 10 },
    },
    does: { add: { takes: { x: 'int' }, gives: 'int[]' } },
  },
  examples: [
    { in: { k: 3, calls: [['add', 5], ['add', 8], ['add', 2], ['add', -4], ['add', 6], ['add', 1]] }, out: [[5, 1], [13, 2], [15, 3], [6, 3], [4, 3], [3, 3]], why: 'The third number makes three. With the -4 the 5 falls out, so 8 + 2 − 4 = 6. The averages are 5, 6.5, 5, 2, about 1.33 and 1.' },
    { in: { k: 1, calls: [['add', 7], ['add', 3], ['add', 3]] }, out: [[7, 1], [3, 1], [3, 1]], why: 'With k = 1 only the newest number counts.' },
    { in: { k: 5, calls: [['add', 10], ['add', 20], ['add', 0]] }, out: [[10, 1], [30, 2], [30, 3]], why: 'Only three numbers have come, so all of them count. A 0 adds nothing to the sum, but it does count.' },
  ],
  cases: [
    { name: 'A single number', in: { k: 4, calls: [['add', -7]] } },
    { name: 'Exactly k numbers', in: { k: 3, calls: [['add', 1], ['add', 2], ['add', 4]] } },
    { name: 'One more than k', in: { k: 3, calls: [['add', 1], ['add', 2], ['add', 4], ['add', 8]] } },
    { name: 'All the same', in: { k: 2, calls: [['add', 6], ['add', 6], ['add', 6], ['add', 6]] } },
    { name: 'The sum comes back to 0', in: { k: 2, calls: [['add', 5], ['add', -5], ['add', 5], ['add', -5], ['add', 0]] } },
    { name: 'Zeros in front', in: { k: 3, calls: [['add', 0], ['add', 0], ['add', 9], ['add', 1], ['add', 1]] } },
    { name: 'The window passes twice over its length', in: { k: 2, calls: [['add', 1], ['add', 2], ['add', 3], ['add', 4], ['add', 5], ['add', 6]] } },
    { name: 'Smallest and largest values', in: { k: 2, calls: [['add', 1000], ['add', 1000], ['add', -1000], ['add', -1000]] } },
  ],
  large: [1000, 50000],
  random: (r, n = r.int(1, 10)) => ({ k: n > 10 ? r.int(1, n >> 1) : r.int(1, 4), calls: r.list(n, () => ['add', n > 10 ? r.int(-1000, 1000) : r.int(-5, 12)]) }),
  worst: (n) => ({ k: Math.max(1, n >> 1), calls: Array.from({ length: n }, (_, i) => ['add', ((i * 37) % 2001) - 1000]) }),
  approaches: [{ code: { js: `
class LastValues {
  constructor(k) {
    this.ring = Array(k).fill(0);                //@ begin
    this.n = 0;                                  //@ begin
    this.sum = 0;                                //@ begin
  }
  add(x) {
    const k = this.ring.length;
    const place = this.n % k;                    //@ place
    this.sum += x - this.ring[place];            //@ write
    this.ring[place] = x;                        //@ write
    this.n++;
    return [this.sum, Math.min(this.n, k)];      //@ answer
  }
}
` } }],
}
