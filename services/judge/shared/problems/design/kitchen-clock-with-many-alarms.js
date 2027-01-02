// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LONG = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const less = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1])
function push(heap, entry) {
  for (let i = heap.push(entry) - 1; i > 0 && less(heap[i], heap[(i - 1) >> 1]); i = (i - 1) >> 1) [heap[i], heap[(i - 1) >> 1]] = [heap[(i - 1) >> 1], heap[i]]
}
function mixed(r, n, stoves, times, steps) {
  const calls = [['turn', 0]]
  let set = 0
  while (calls.length < n) {
    const roll = r.int(0, 99)
    if (roll < 12) calls.push(['turn', r.int(0, stoves - 1)])
    else if (roll < 22 && set > 0) calls.push(['cancel', r.int(0, set - 1)])
    else if (roll < 62) { calls.push(['set', r.int(0, stoves - 1), r.int(1, r.pick(times))]); set++ }
    else calls.push(['later', r.int(1, steps)])
  }
  return { stoves, calls }
}
export default {
  level: 'hard',
  sections: ['heaps', 'stacks-and-queues'],
  call: {
    kind: 'class',
    name: 'Kitchen',
    takes: {
      stoves: { type: 'int', label: 'Number of stoves', min: 1, max: 100000, most: 3 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: LONG, least: 1, upTo: 200000, most: 10 },
    },
    does: { turn: { takes: { stove: 'int' } }, set: { takes: { stove: 'int', seconds: 'int' } }, cancel: { takes: { number: 'int' } }, later: { takes: { seconds: 'int' }, gives: 'int[]' } },
    valid({ stoves, calls }) {
      let set = 0
      for (const [verb, a, b] of calls) {
        if ((verb === 'turn' || verb === 'set') && a >= stoves) return 'The stoves have the numbers from 0 to `stoves` - 1.'
        if (verb === 'set') { set++; if (b < 1) return 'An alarm is set for at least one second.' }
        if (verb === 'cancel' && a >= set) return 'Only an alarm that was set can be called off.'
        if (verb === 'later' && a < 1) return 'At least one second passes.'
      }
    },
  },
  examples: [
    { in: { stoves: 2, calls: [['set', 0, 5], ['turn', 0], ['later', 3], ['set', 1, 4], ['turn', 0], ['turn', 1], ['later', 6], ['turn', 0], ['later', 2]] }, out: [null, null, [], null, null, null, [1], null, [0]], why: 'Alarm 0 has 2 of its 5 seconds left when stove 0 is turned off. So it does not ring in the next 6 seconds, but alarm 1 on the other stove does. After stove 0 has been on for 2 more seconds, alarm 0 rings too.' },
    { in: { stoves: 3, calls: [['turn', 2], ['turn', 0], ['set', 2, 30], ['set', 0, 10], ['set', 0, 30], ['set', 2, 25], ['cancel', 3], ['later', 30], ['cancel', 0], ['later', 5]] }, out: [null, null, null, null, null, null, null, [1, 0, 2], null, []], why: 'Alarm 1 rings first, after 10 seconds. Alarms 0 and 2 ring in the same second, and the smaller number is named first. Alarm 3 was called off. Alarm 0 has rung already, so the second `cancel` changes nothing.' },
  ],
  hidden: [
    { name: 'No alarm at all', in: { stoves: 1, calls: [['later', 1]] }, breaks: 'Returning something else than an empty list when nothing was set.' },
    { name: 'Set while the stove is off', in: { stoves: 1, calls: [['later', 30], ['set', 0, 7], ['later', 20], ['turn', 0], ['later', 6], ['later', 1]] }, breaks: 'Counting from the moment of `set`. The stove is still off for 20 seconds, and the alarm rings 7 seconds after that.', catches: ['Counts while the stove is off'] },
    { name: 'Off and on in the same second', in: { stoves: 1, calls: [['turn', 0], ['set', 0, 5], ['later', 2], ['turn', 0], ['turn', 0], ['later', 3]] }, breaks: 'Counting from the start again after a pause. Two of the five seconds have passed already, and the alarm rings in the last second of the call.', catches: ['Begins again after each pause', 'Leaves out the last second'] },
    { name: 'Two pauses', in: { stoves: 1, calls: [['turn', 0], ['set', 0, 10], ['later', 4], ['turn', 0], ['later', 100], ['turn', 0], ['later', 3], ['turn', 0], ['later', 50], ['turn', 0], ['later', 2], ['later', 1]] }, breaks: 'Taking away only the last pause. The alarm stood still for 150 seconds in all.', catches: ['Counts while the stove is off'] },
    { name: 'Set during a second pause', in: { stoves: 2, calls: [['turn', 1], ['later', 8], ['turn', 1], ['later', 12], ['set', 1, 6], ['later', 5], ['turn', 1], ['later', 5], ['later', 1], ['later', 12]] }, breaks: 'Reading the clock on the wall when the alarm is set. The stove has stood still for 12 seconds by then, and its alarm would ring 12 seconds too late.', catches: ['Reads the clock on the wall'] },
    { name: 'Same second on three stoves', in: { stoves: 3, calls: [['turn', 0], ['turn', 1], ['turn', 2], ['set', 2, 8], ['set', 0, 8], ['set', 1, 8], ['later', 3], ['set', 0, 5], ['later', 5]] }, breaks: 'Going through the stoves one after the other. All four ring in the same second, and only their numbers count then.', catches: ['Names them stove by stove'] },
    { name: 'Four alarms on two stoves', in: { stoves: 2, calls: [['turn', 0], ['turn', 1], ['set', 1, 6], ['set', 0, 9], ['set', 0, 6], ['set', 1, 3], ['later', 9]] }, breaks: 'Collecting the alarms of one stove before those of the other, or all of them by number. The order is 3, 0, 2, 1.', catches: ['Names them by number', 'Names them stove by stove', 'Rings only one alarm of each stove'] },
    { name: 'The next one is called off', in: { stoves: 1, calls: [['turn', 0], ['set', 0, 3], ['set', 0, 4], ['cancel', 0], ['later', 4], ['cancel', 0], ['set', 0, 2], ['later', 2]] }, breaks: 'Losing the alarm behind the one that was called off, or giving its number a second time.', catches: ['Gives a free number again'] },
    { name: 'Called off while it stands still', in: { stoves: 1, calls: [['set', 0, 5], ['set', 0, 9], ['turn', 0], ['later', 1], ['turn', 0], ['cancel', 0], ['later', 9], ['turn', 0], ['later', 4], ['later', 4]] }, breaks: 'Putting an alarm back after the pause although it was called off in between.' },
    { name: 'Called off after it rang', in: { stoves: 1, calls: [['turn', 0], ['set', 0, 2], ['later', 2], ['cancel', 0], ['set', 0, 2], ['cancel', 0], ['later', 2]] }, breaks: 'Calling off the alarm that stands at the place of an old one. Alarm 0 has rung long ago, and alarm 1 still counts.', catches: ['Gives a free number again'] },
    { name: 'A new one before the others', in: { stoves: 1, calls: [['turn', 0], ['set', 0, 100], ['later', 10], ['set', 0, 5], ['set', 0, 90], ['later', 90]] }, breaks: 'Keeping the alarm that was the next one so far. The new one rings long before it, although its number is larger.', catches: ['Names them by number'] },
    { name: 'More than three billion seconds', in: { stoves: 1, calls: [['turn', 0], ['later', LONG], ['later', LONG], ['later', LONG], ['set', 0, LONG], ['set', 0, 1], ['later', 1], ['later', 999999999]] }, breaks: 'Adding up the seconds in 32 bits. They do not fit after the third billion.' },
    { name: 'Largest size, a stove for each alarm', size: 200000, make: (r, n) => ({ stoves: Math.max(1, n >> 1), calls: [...range(0, n >> 2).flatMap((i) => [['turn', i], ['set', i, r.int(1, LONG)]]), ...range(2 * (n >> 2), n).map(() => ['later', r.int(1, Math.min(LONG, Math.floor(4 * LONG / n)))])] }), breaks: 'Looking at every stove or every alarm at each `later`. There are 50,000 of both, and 100,000 calls.', catches: ['each-alarm'] },
    { name: 'Largest size, one stove, many pauses', size: 200000, make: 'worst', breaks: 'Touching every alarm of a stove when it is turned on. Here 75,000 alarms wait on it, and it is turned on 25,000 times.', catches: ['each-alarm', 'one-heap'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Counting down every alarm at each `later`. Most of them are set for a time that never comes.', catches: ['each-alarm'] },
  ],
  random(r, n = r.int(4, 9)) {
    if (n > 9) return mixed(r, n, Math.max(1, Math.min(1000, n >> 2)), [50, 100000, LONG, LONG], 100)
    return mixed(r, n, r.int(1, 3), [9], 9)
  },
  worst(n) {
    const many = n >> 1, rounds = Math.max(1, (n - many - 1) >> 2)
    return { stoves: 1, calls: [['turn', 0], ...range(0, many).map((i) => ['set', 0, i % 4 === 0 ? 1 + (i / 4) % rounds : LONG - 1000000 - i]), ...range(0, rounds).flatMap(() => [['turn', 0], ['later', LONG], ['turn', 0], ['later', 1]])].slice(0, n) }
  },
  approaches: [{ code: { js: `
class Kitchen {
  constructor(stoves) {
    this.now = 0;                                //@ begin
    this.off = Array(stoves).fill(0);            //@ begin
    this.lag = Array(stoves).fill(0);            //@ begin
    this.place = [];                             //@ begin
    this.at = [];                                //@ begin
    this.alarms = Array.from({ length: stoves }, () => new Heap());   //@ begin
    this.next = new Heap();                      //@ begin
  }
  turn(stove) {
    if (this.off[stove] < 0) {
      this.off[stove] = this.now;                //@ stop
      return;
    }
    this.lag[stove] += this.now - this.off[stove];   //@ start
    this.off[stove] = -1;                        //@ start
    this.plan(stove);
  }
  set(stove, seconds) {
    const wall = this.off[stove] < 0 ? this.now : this.off[stove];
    const at = wall - this.lag[stove] + seconds;   //@ set
    this.alarms[stove].push([at, this.at.length]);   //@ set
    this.place.push(stove);                      //@ set
    this.at.push(at);                            //@ set
    this.plan(stove);
  }
  plan(stove) {
    const { list } = this.alarms[stove];
    while (list.length && this.at[list[0][1]] < 0) this.alarms[stove].pop();   //@ clean
    if (list.length && this.off[stove] < 0) {
      this.next.push([list[0][0] + this.lag[stove], list[0][1]]);   //@ plan
    }
  }
  cancel(number) {
    this.at[number] = -1;                        //@ cancel
    this.plan(this.place[number]);
  }
  later(seconds) {
    this.now += seconds;                         //@ later
    const rings = [], { list } = this.next;
    while (list.length && list[0][0] <= this.now) {
      const [moment, number] = this.next.pop();   //@ pop
      const at = this.at[number], stove = this.place[number];
      if (at > 0 && this.off[stove] < 0 && at + this.lag[stove] === moment) {
        rings.push(number);                      //@ ring
        this.at[number] = -1;                    //@ ring
        this.plan(stove);
      }
    }
    return rings;
  }
}
class Heap {
  constructor() { this.list = []; }
  before(a, b) { return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]); }
  push(entry) {
    const a = this.list;
    let i = a.push(entry) - 1;
    for (; i > 0 && this.before(entry, a[(i - 1) >> 1]); i = (i - 1) >> 1) {
      a[i] = a[(i - 1) >> 1];
    }
    a[i] = entry;
  }
  pop() {
    const a = this.list, top = a[0], last = a.pop();
    if (a.length === 0) return top;
    let i = 0;
    for (let c = 1; c < a.length; c = 2 * i + 1) {
      if (c + 1 < a.length && this.before(a[c + 1], a[c])) c++;
      if (!this.before(a[c], last)) break;
      a[i] = a[c];
      i = c;
    }
    a[i] = last;
    return top;
  }
}
` } }],
}
