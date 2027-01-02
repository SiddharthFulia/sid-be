// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['stacks-and-queues'],
  call: {
    kind: 'class',
    name: 'RingQueue',
    takes: {
      room: { type: 'int', label: 'Room', min: 1, max: 20000, most: 5 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 12 },
    },
    does: { put: { takes: { x: 'int' }, gives: 'bool' }, take: { takes: {}, gives: 'int' }, front: { takes: {}, gives: 'int' }, back: { takes: {}, gives: 'int' } },
  },
  examples: [
    { in: { room: 4, calls: [['put', 6], ['put', 2], ['put', 9], ['take'], ['front'], ['put', 8], ['put', 7], ['put', 5], ['back'], ['take']] }, out: [true, true, true, 6, 2, true, true, false, 7, 2], why: 'With room for 4, the 7 still fits because the 6 has left. The 5 does not, so the 7 stays the last one.' },
    { in: { room: 1, calls: [['put', 3], ['put', 1], ['front'], ['back'], ['take'], ['take']] }, out: [true, false, 3, 3, 3, -1], why: 'With room for 1, the same number is at the front and at the back. The second take finds nothing.' },
    { in: { room: 2, calls: [['back'], ['put', 0], ['put', 5], ['take'], ['put', 4], ['take'], ['back']] }, out: [-1, true, true, 0, true, 5, 4], why: 'Room for 2. At first there is no back, so the answer is -1. 0 is a number like any other.' },
  ],
  hidden: [
    { name: 'Nothing in it yet', in: { room: 3, calls: [['take'], ['front'], ['back']] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Full to the last place', in: { room: 3, calls: [['put', 1], ['put', 2], ['put', 3], ['put', 4], ['front'], ['back']] }, breaks: 'Code that pushes out the front when there is no room.', catches: ['Takes a full queue for an empty one', 'Pushes out the front when there is no room', 'Goes one place back from place 0 and lands outside'] },
    { name: 'Filled, emptied, filled again', in: { room: 2, calls: [['put', 1], ['put', 2], ['take'], ['take'], ['take'], ['put', 3], ['put', 4], ['front'], ['back'], ['put', 5]] }, breaks: 'Code that goes one place back from place 0 and lands outside.', catches: ['Never comes back to the places that became free', 'Takes a full queue for an empty one', 'Goes one place back from place 0 and lands outside'] },
    { name: 'Three times round the ring', in: { room: 2, calls: [['put', 1], ['put', 2], ['take'], ['put', 3], ['take'], ['put', 4], ['take'], ['put', 5], ['take'], ['put', 6], ['front'], ['back']] }, breaks: 'Code that never comes back to the places that became free.', catches: ['Never comes back to the places that became free', 'Takes a full queue for an empty one', 'Goes one place back from place 0 and lands outside'] },
    { name: 'The back on the last place', in: { room: 3, calls: [['put', 1], ['put', 2], ['take'], ['put', 3], ['back'], ['front'], ['put', 4], ['back']] }, breaks: 'Code that takes a full queue for an empty one.', catches: ['Never comes back to the places that became free', 'Takes a full queue for an empty one', 'Goes one place back from place 0 and lands outside'] },
    { name: 'One place, used over and over', in: { room: 1, calls: [['put', 1], ['take'], ['put', 2], ['back'], ['take'], ['put', 3], ['put', 4], ['front']] }, breaks: 'Code that pushes out the front when there is no room, or that never comes back to the places that became free.', catches: ['Never comes back to the places that became free', 'Takes a full queue for an empty one', 'Pushes out the front when there is no room'] },
    { name: 'A take on empty, then a put', in: { room: 3, calls: [['take'], ['put', 7], ['front'], ['back'], ['take'], ['front']] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'The number 0', in: { room: 2, calls: [['put', 0], ['front'], ['back'], ['take'], ['take']] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'The largest number', in: { room: 2, calls: [['put', 1000000000], ['back'], ['take']] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Nothing to take', in: { room: 1, calls: [['take']] }, breaks: 'Code that hands out what an empty place happens to hold.' },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that goes one place back from place 0 and lands outside, or that takes a full queue for an empty one.', catches: ['Never comes back to the places that became free', 'Takes a full queue for an empty one', 'Pushes out the front when there is no room', 'Goes one place back from place 0 and lands outside'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Everybody moves up” runs out of time here in Python.', catches: ['everybody-moves-up: python', 'Never comes back to the places that became free', 'Takes a full queue for an empty one'] },
  ],
  random(r, n = r.int(5, 12)) {
    const room = n > 12 ? r.int(1, n >> 2) : r.int(1, 4)
    return { room, calls: r.list(n, () => (r.chance(0.55) ? ['put', r.int(0, 99)] : [r.pick(['take', 'take', 'front', 'back'])])) }
  },
  worst(n) {
    const room = Math.max(1, Math.floor(n * 0.4))
    return { room, calls: Array.from({ length: n }, (_, i) => (i < room || (i - room) % 2 ? ['put', i] : ['take'])) }
  },
  approaches: [{ code: { js: `
class RingQueue {
  constructor(room) {
    this.places = new Array(room).fill(0);       //@ begin
    this.first = 0;                              //@ begin
    this.size = 0;                               //@ begin
  }
  put(x) {
    if (this.size === this.places.length) return false;   //@ full
    const free = (this.first + this.size) % this.places.length;   //@ put
    this.places[free] = x;                       //@ put
    this.size++;                                 //@ put
    return true;
  }
  take() {
    if (this.size === 0) return -1;              //@ no-take
    const x = this.places[this.first];           //@ take
    this.first = (this.first + 1) % this.places.length;   //@ go-on
    this.size--;                                 //@ go-on
    return x;
  }
  front() {
    if (this.size === 0) return -1;              //@ no-front
    return this.places[this.first];              //@ front
  }
  back() {
    if (this.size === 0) return -1;              //@ no-back
    const last = (this.first + this.size - 1) % this.places.length;   //@ back
    return this.places[last];                    //@ back
  }
}
` } }],
}
