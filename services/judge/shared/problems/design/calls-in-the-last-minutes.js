// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['sliding-window', 'stacks-and-queues'],
  call: {
    kind: 'class',
    name: 'CallLog',
    takes: {
      span: { type: 'int', label: 'Seconds that count', min: 1, max: 300, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000000, least: 1, upTo: 20000, most: 12 },
    },
    does: { ring: { takes: { time: 'int' } }, recent: { takes: { time: 'int' }, gives: 'int' } },
    valid({ calls }) {
      const i = calls.findIndex(([, t], j) => j && t < calls[j - 1][1])
      if (i > 0) return `After second ${calls[i - 1][1]} comes ${calls[i][1]}. The time cannot go back.`
    },
  },
  examples: [
    { in: { span: 6, calls: [['ring', 3], ['ring', 3], ['ring', 5], ['recent', 6], ['ring', 9], ['recent', 9], ['recent', 12], ['ring', 17], ['recent', 17]] }, out: [null, null, null, 3, null, 2, 1, null, 1], why: 'At second 9 the seconds 4 to 9 count, so both calls of second 3 are too old by now. At 12 only the 9 is left, at 17 only the 17.' },
    { in: { span: 1, calls: [['ring', 4], ['ring', 4], ['recent', 4], ['recent', 5]] }, out: [null, null, 2, 0], why: 'Only the present second counts. One second later nobody has rung.' },
    { in: { span: 4, calls: [['recent', 0], ['ring', 0], ['ring', 1], ['ring', 3], ['recent', 3], ['recent', 4], ['recent', 8]] }, out: [0, null, null, null, 3, 2, 0], why: 'At second 4 the call of second 0 is just too old. At 8 all of them are.' },
  ],
  hidden: [
    { name: 'It never rings', in: { span: 5, calls: [['recent', 0], ['recent', 100]] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Just inside and just outside', in: { span: 5, calls: [['ring', 10], ['recent', 14], ['recent', 15]] }, breaks: 'Code that adds all counters, also those that are out of date.', catches: ['Counts a call that is exactly one span ago', 'Adds all counters, also those that are out of date'] },
    { name: 'Many in one second', in: { span: 3, calls: [['ring', 7], ['ring', 7], ['ring', 7], ['ring', 7], ['recent', 7], ['recent', 9], ['recent', 10]] }, breaks: 'Code that takes only one old call off for each question.', catches: ['Counts a call that is exactly one span ago', 'Takes only one old call off for each question', 'Adds all counters, also those that are out of date'] },
    { name: 'One in every second', in: { span: 3, calls: [['ring', 1], ['ring', 2], ['ring', 3], ['ring', 4], ['ring', 5], ['recent', 5], ['ring', 6], ['recent', 7]] }, breaks: 'Code that goes on counting on top of an old second.', catches: ['Counts a call that is exactly one span ago', 'Takes only one old call off for each question', 'Adds all counters, also those that are out of date', 'Goes on counting on top of an old second'] },
    { name: 'A pause of exactly one span', in: { span: 4, calls: [['ring', 2], ['ring', 6], ['recent', 6], ['ring', 10], ['recent', 13]] }, breaks: 'Code that counts a call that is exactly one span ago.', catches: ['Counts a call that is exactly one span ago', 'Goes on counting on top of an old second'] },
    { name: 'A long pause', in: { span: 6, calls: [['ring', 1], ['ring', 2], ['ring', 4], ['recent', 50], ['ring', 50], ['recent', 53]] }, breaks: 'Code that takes only one old call off for each question, or that goes on counting on top of an old second.', catches: ['Takes only one old call off for each question', 'Adds all counters, also those that are out of date', 'Goes on counting on top of an old second'] },
    { name: 'Second 0', in: { span: 2, calls: [['ring', 0], ['ring', 0], ['recent', 0], ['recent', 1], ['recent', 2]] }, breaks: 'Code that adds all counters, also those that are out of date.', catches: ['Counts a call that is exactly one span ago', 'Takes only one old call off for each question', 'Adds all counters, also those that are out of date'] },
    { name: 'Five minutes, late in time', in: { span: 300, calls: [['ring', 999999700], ['ring', 999999701], ['ring', 999999999], ['recent', 1000000000], ['ring', 1000000000], ['recent', 1000000000]] }, breaks: 'Code that counts a call that is exactly one span ago, or that goes on counting on top of an old second.', catches: ['Counts a call that is exactly one span ago', 'Adds all counters, also those that are out of date', 'Goes on counting on top of an old second'] },
    { name: 'A question before the first call', in: { span: 1, calls: [['recent', 0]] }, breaks: 'Code that looks at the oldest call before there is one.' },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Code that takes only one old call off for each question.', catches: ['Counts a call that is exactly one span ago', 'Takes only one old call off for each question', 'Adds all counters, also those that are out of date', 'Goes on counting on top of an old second'], near: ['count-all-each-time: python'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Code that counts a call that is exactly one span ago, or that takes only one old call off for each question.', catches: ['Counts a call that is exactly one span ago', 'Takes only one old call off for each question', 'Goes on counting on top of an old second'], near: ['count-all-each-time: python'] },
  ],
  random(r, n = r.int(4, 11)) {
    let t = r.int(0, 3)
    const big = n > 11, span = big ? r.int(150, 300) : r.int(2, 7)
    return { span, calls: r.list(n, () => { t += big ? r.pick([0, 0, 1, 2, 3, 9]) : r.pick([0, 0, 1, 1, 2, 3, 4]); return [r.chance(0.6) ? 'ring' : 'recent', t] }) }
  },
  worst: (n) => ({ span: 300, calls: Array.from({ length: n }, (_, i) => [i % 2 ? 'recent' : 'ring', i >> 3]) }),
  approaches: [{ code: { js: `
class CallLog {
  constructor(span) {
    this.span = span;
    this.second = Array(span).fill(-1);             //@ begin
    this.calls = Array(span).fill(0);               //@ begin
  }
  ring(time) {
    const i = time % this.span;                     //@ place
    if (this.second[i] !== time) {
      this.second[i] = time;                        //@ over
      this.calls[i] = 0;                            //@ over
    }
    this.calls[i]++;                                //@ count
  }
  recent(time) {
    let total = 0;
    for (let i = 0; i < this.span; i++) {           //@ recent
      if (this.second[i] > time - this.span) total += this.calls[i]; //@ recent add
    }
    return total;
  }
}
` } }],
}
