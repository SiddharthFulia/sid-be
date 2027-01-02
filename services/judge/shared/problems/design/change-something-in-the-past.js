// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['offline-methods', 'range-queries'],
  call: {
    kind: 'class',
    name: 'LineBook',
    takes: {
      moments: { type: 'int', label: 'Moments of the day', min: 1, max: 100000, most: 8 },
      calls: { type: 'calls', label: 'Notes and questions', min: 0, max: MOST, least: 1, upTo: 100000, most: 12 },
    },
    does: { came: { takes: { time: 'int', customer: 'int' } }, served: { takes: { time: 'int' } }, nothing: { takes: { time: 'int' } }, front: { takes: { time: 'int' }, gives: 'int' } },
    valid: ({ moments, calls }) => (calls.every(([, time]) => time >= 1 && time <= moments) ? undefined : `The moments go from 1 to ${moments}.`),
  },
  examples: [
    { in: { moments: 6, calls: [['served', 1], ['came', 2, 40], ['came', 4, 70], ['served', 5], ['front', 6], ['served', 3], ['front', 6], ['came', 1, 90], ['front', 6], ['front', 2]] }, out: [null, null, null, null, 70, null, -1, null, 70, 90], why: 'At moment 1 nobody is there, so 5 serves the 40, and 70 is in front. With a late note for 3, both are served. Then it turns out that 90 came at moment 1: now 3 serves the 90, 5 the 40, and 70 is left. Just after moment 2 the 90 was in front.' },
    { in: { moments: 3, calls: [['came', 3, 8], ['came', 1, 5], ['front', 3], ['nothing', 1], ['front', 3], ['front', 2]] }, out: [null, null, 5, null, 8, -1], why: 'The 5 came earlier than the 8, although it was written down later. When that note is struck out, only the 8 is left, and it was not there yet at moment 2.' },
  ],
  hidden: [
    { name: 'A day with one moment', in: { moments: 1, calls: [['front', 1]] }, breaks: 'Code that needs at least one customer. The book is empty, so the answer is -1.' },
    { name: 'Served before anybody came', in: { moments: 4, calls: [['served', 1], ['came', 2, 7], ['front', 2], ['front', 1]] }, breaks: 'Counting every serving. At moment 1 nobody was there, so the 7 is not gone.', catches: ['Counts every serving'] },
    { name: 'Nobody there in the middle', in: { moments: 6, calls: [['came', 1, 5], ['served', 2], ['served', 3], ['came', 4, 8], ['came', 5, 9], ['front', 5]] }, breaks: 'Comparing only the totals. Three came and two were served, but one of the servings met an empty line, so two still wait.', catches: ['Counts every serving', 'Looks for an empty line only at the end'] },
    { name: 'Somebody came earlier', in: { moments: 5, calls: [['came', 2, 4], ['came', 4, 6], ['served', 5], ['front', 5], ['came', 1, 9], ['front', 5]] }, breaks: 'Keeping who was served. With the 9 at moment 1 the serving at 5 takes the 9, and the 4 stays in front.', catches: ['Keeps who was served when the note was written', 'Lines people up in the order of the notes'] },
    { name: 'Two notes for one moment', in: { moments: 3, calls: [['came', 2, 3], ['came', 2, 8], ['front', 3], ['served', 3], ['front', 3], ['served', 2], ['front', 2]] }, breaks: 'Adding a second note to the first. Only the 8 came at moment 2, and after it was served nobody is left.', catches: ['Adds a second note to the first one'] },
    { name: 'Asked just at the moment', in: { moments: 4, calls: [['came', 3, 5], ['front', 2], ['front', 3], ['served', 4], ['front', 3], ['front', 4]] }, breaks: 'Leaving out the moment itself. At 3 the 5 is already there, and at 4 it is already gone.', catches: ['Stops just before the moment'] },
    { name: 'A serving is struck out', in: { moments: 5, calls: [['came', 1, 2], ['came', 2, 6], ['served', 3], ['served', 4], ['front', 5], ['nothing', 3], ['front', 5], ['nothing', 1], ['front', 5]] }, breaks: 'Bringing back the customer of the struck note. Serving 4 then takes the 2, so the 6 is in front, and without the 2 nobody is.', catches: ['Keeps who was served when the note was written'] },
    { name: 'Everything backwards', in: { moments: 5, calls: [['served', 5], ['came', 4, 1], ['came', 3, 2], ['served', 2], ['came', 1, 3], ['front', 5], ['front', 3]] }, breaks: 'Trusting the order of the notes. The day was written down from the end, and 3 came first, 2 second, 1 last.', catches: ['Lines people up in the order of the notes', 'Keeps who was served when the note was written'] },
    { name: 'Customer 0 and a large one', in: { moments: 3, calls: [['came', 1, 0], ['front', 1], ['came', 2, MOST], ['served', 3], ['front', 2], ['front', 3]] }, breaks: 'Taking customer 0 for an empty place. The 0 is in front at moments 1 and 2.' },
    { name: 'A day played from the start', size: 1000, make: 'random', breaks: 'Any slip in joining two parts of the day. Here every second call is a question about some moment, with many empty lines on the way.', catches: ['Counts every serving', 'Looks for an empty line only at the end', 'Lines people up in the order of the notes', 'Keeps who was served when the note was written', 'Stops just before the moment'] },
    { name: 'Largest size, who is in front now', size: 100000, make: 'worst', breaks: 'Playing the day again. 50,000 questions about the last of 100,000 moments make 5 billion steps.', catches: ['play-again'] },
    { name: 'Largest size, idle hours filled later', size: 100000, make: (r, n) => {
      const q = Math.max(1, Math.floor(n / 5)), idle = range(1, q + 1), at = range(0, 2 * q + 1).map((t) => 2 * t - r.int(0, 1))
      return { moments: n, calls: [...idle.map((t) => ['served', at[t]]), ...idle.map((t) => ['came', at[q + t], t]), ...idle.flatMap((j) => [['came', at[q + 1 - j], q + j], ['front', n]]), ...Array(n - 4 * q).fill(['front', n])] }
    }, want: ({ calls, moments }) => calls.map(([verb], k) => (verb === 'front' ? Math.min((k + 1) >> 1, 2 * Math.floor(moments / 5)) : null)), breaks: 'Playing the day again, or counting every serving. 20,000 notes serve nobody at first, and one after the other a customer takes their place.', catches: ['play-again'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Playing the day again, or keeping what was found out before a correction. Every note can change all that comes after it.', catches: ['play-again'] },
  ],
  random(r, n = r.int(5, 12)) {
    const small = n <= 12, moments = small ? r.int(2, 6) : n
    return { moments, calls: r.list(n, (i) => {
      const verb = i === n - 1 ? 'front' : r.pick(small ? ['came', 'came', 'came', 'served', 'served', 'nothing', 'front', 'front', 'front'] : ['came', 'came', 'came', 'served', 'served', 'served', 'nothing', 'front', 'front', 'front', 'front']), time = r.int(1, moments)
      return verb === 'came' ? [verb, time, small ? r.int(1, 9) : r.int(0, MOST)] : [verb, time]
    }) }
  },
  worst: (n) => ({ moments: n, calls: range(0, n).map((i) => {
    const time = 1 + ((i * 48271 + ((i * i) % 65537)) % n)
    return i >= n >> 1 ? ['front', n] : (i * i + (i >> 3)) % 7 < 3 ? ['served', time] : ['came', time, i]
  }) }),
  approaches: [{ code: { js: `
class LineBook {
  constructor(moments) {
    this.size = 1;
    while (this.size <= moments) this.size *= 2;
    this.total = new Int32Array(2 * this.size);      //@ begin
    this.lowest = new Int32Array(2 * this.size);     //@ begin
    this.arrived = new Int32Array(2 * this.size);    //@ begin
    this.customer = new Int32Array(this.size);       //@ begin
  }
  note(time, change) {
    const { total, lowest, arrived } = this;
    let i = time + this.size;
    total[i] = change;
    lowest[i] = Math.min(0, change);
    arrived[i] = Math.max(0, change);
    while (i > 1) {
      i >>= 1;
      const a = 2 * i, b = a + 1;
      total[i] = total[a] + total[b];                //@ up
      lowest[i] = Math.min(lowest[a], total[a] + lowest[b]);   //@ up
      arrived[i] = arrived[a] + arrived[b];          //@ up
    }
  }
  came(time, customer) {
    this.customer[time] = customer;                  //@ came
    this.note(time, 1);                              //@ came
  }
  served(time) {
    this.note(time, -1);                             //@ served
  }
  nothing(time) {
    this.note(time, 0);                              //@ nothing
  }
  front(time) {
    let i = time + this.size;
    let total = this.total[i], low = this.lowest[i], gone = this.arrived[i];
    while (i > 1) {
      if (i % 2) {
        low = Math.min(this.lowest[i - 1], this.total[i - 1] + low);   //@ join
        total += this.total[i - 1];                  //@ join
        gone += this.arrived[i - 1];
      }
      i >>= 1;
    }
    const length = total - low;                      //@ length
    if (length === 0) return -1;                     //@ nobody
    gone -= length;                                  //@ gone
    while (i < this.size) {
      i *= 2;                                        //@ down
      if (gone >= this.arrived[i]) {                 //@ down
        gone -= this.arrived[i];
        i++;
      }
    }
    return this.customer[i - this.size];             //@ answer
  }
}
` } }],
}
