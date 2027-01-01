// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['heaps'],
  call: {
    kind: 'class',
    name: 'ReadingRoom',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 1, max: 1000000000, least: 1, upTo: 20000, most: 12 } },
    does: { take: { gives: 'int' }, leave: { takes: { seat: 'int' } } },
  },
  examples: [
    { in: { calls: [['take'], ['take'], ['take'], ['leave', 3], ['leave', 1], ['take'], ['leave', 2], ['leave', 2], ['take'], ['take'], ['take']] }, out: [1, 2, 3, null, null, 1, null, null, 2, 3, 4], why: 'Seats 3 and 1 are left, and the 1 is given out first. The second leave for seat 2 finds nobody there, so the 2 is given out only once.' },
    { in: { calls: [['leave', 5], ['take'], ['take'], ['leave', 1], ['take'], ['take']] }, out: [null, 1, 2, null, 1, 3], why: 'Nobody has ever been on seat 5, so nothing happens. After the 1 is taken again, 3 is the smallest.' },
    { in: { calls: [['take'], ['take'], ['take'], ['take'], ['leave', 4], ['leave', 2], ['leave', 3], ['take'], ['take']] }, out: [1, 2, 3, 4, null, null, null, 2, 3], why: 'It does not matter who left first. What counts is the smallest number.' },
  ],
  cases: [
    { name: 'Nobody leaves', in: { calls: [['take'], ['take'], ['take'], ['take']] } },
    { name: 'One seat again and again', in: { calls: [['take'], ['leave', 1], ['take'], ['leave', 1], ['take'], ['take']] } },
    { name: 'All leave, in any order', in: { calls: [['take'], ['take'], ['take'], ['take'], ['leave', 4], ['leave', 1], ['leave', 3], ['leave', 2], ['take'], ['take'], ['take']] } },
    { name: 'All leave, from the back', in: { calls: [['take'], ['take'], ['take'], ['leave', 3], ['leave', 2], ['leave', 1], ['take'], ['take'], ['take'], ['take']] } },
    { name: 'Left twice', in: { calls: [['take'], ['leave', 1], ['leave', 1], ['take'], ['take'], ['take']] } },
    { name: 'A seat that comes later', in: { calls: [['take'], ['leave', 2], ['take'], ['take'], ['take']] } },
    { name: 'A number far away', in: { calls: [['leave', 1000000000], ['take'], ['leave', 1000000000], ['take']] } },
    { name: 'Left, taken and left again', in: { calls: [['take'], ['take'], ['leave', 1], ['take'], ['leave', 1], ['leave', 2], ['take'], ['take'], ['take']] } },
    { name: 'Only one guest', in: { calls: [['take']] } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(5, 12)) {
    const big = n > 12
    let most = 0, free = []
    return { calls: r.list(n, () => {
      if (r.chance(0.6)) { if (free.length) free.pop(); else most++; return ['take'] }
      const seat = r.int(1, big ? Math.max(1, most) : most + 1)
      if (seat <= most) free.push(seat)
      return ['leave', seat]
    }) }
  },
  worst: (n) => ({ calls: Array.from({ length: n }, (_, i) => (i < n / 2 ? ['take'] : i % 2 ? ['take'] : ['leave', Math.max(1, (n >> 1) - (i % 14))])) }),
  approaches: [{ code: { js: `
class ReadingRoom {
  constructor() {
    this.taken = new Set();                         //@ begin
    this.left = [];                                 //@ begin
    this.fresh = 1;                                 //@ begin
  }
  take() {
    let seat;
    if (this.left.length) seat = this.pop();        //@ again
    else seat = this.fresh++;                       //@ fresh
    this.taken.add(seat);
    return seat;
  }
  leave(seat) {
    if (!this.taken.has(seat)) return;              //@ nobody
    this.taken.delete(seat);                        //@ leave
    this.push(seat);                                //@ leave
  }
  push(seat) {
    const heap = this.left;
    let i = heap.push(seat) - 1;
    while (i > 0 && heap[(i - 1) >> 1] > seat) {
      heap[i] = heap[(i - 1) >> 1];
      i = (i - 1) >> 1;
    }
    heap[i] = seat;
  }
  pop() {
    const heap = this.left, top = heap[0], last = heap.pop();
    if (!heap.length) return top;
    let i = 0;
    for (let k = 1; k < heap.length; k = 2 * i + 1) {
      if (k + 1 < heap.length && heap[k + 1] < heap[k]) k++;
      if (heap[k] >= last) break;
      heap[i] = heap[k];
      i = k;
    }
    heap[i] = last;
    return top;
  }
}
` } }],
}
