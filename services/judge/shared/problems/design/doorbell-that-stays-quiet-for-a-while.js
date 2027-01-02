// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const signOf = (i) => `s${i.toString(36)}`
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    kind: 'class',
    name: 'Doorbell',
    takes: {
      quiet: { type: 'int', label: 'Quiet seconds', min: 1, max: MOST, most: 60 },
      calls: { type: 'calls', label: 'Presses, one after the other', min: 0, max: MOST, least: 1, upTo: 100000, most: 10 },
    },
    does: { press: { takes: { time: 'int', sign: 'string' }, gives: 'bool' } },
    valid({ calls }) {
      let last = 0
      for (const [, time, sign] of calls) {
        if (time < last) return 'The times never go back.'
        if (!/^[a-z0-9]{1,12}$/.test(sign)) return 'A sign has 1 to 12 small letters or digits.'
        last = time
      }
    },
  },
  examples: [
    { in: { quiet: 8, calls: [['press', 2, 'long'], ['press', 5, 'short'], ['press', 7, 'long'], ['press', 10, 'long'], ['press', 12, 'short'], ['press', 13, 'short'], ['press', 14, 'long']] }, out: [true, true, false, true, false, true, false], why: '`long` sounds at 2. At 7 only 5 seconds have passed, so it is swallowed. At 10 it is 8 seconds since second 2, because the swallowed press does not count. `short` has a quiet time of its own, from 5 to 12.' },
    { in: { quiet: 3, calls: [['press', 0, 'tap'], ['press', 0, 'tap'], ['press', 0, 'knock'], ['press', 2, 'tap'], ['press', 3, 'tap']] }, out: [true, false, true, false, true], why: 'Two presses in the same second are possible. The second `tap` is swallowed, and `knock` is another sign. At 3 the quiet time of the first `tap` is over.' },
  ],
  hidden: [
    { name: 'A single press', in: { quiet: 5, calls: [['press', 3, 'a']] }, breaks: 'Swallowing the very first press, because 3 is less than 5. This sign has never sounded before.', catches: ['Takes second 0 for the last ring'] },
    { name: 'Just at the end', in: { quiet: 6, calls: [['press', 20, 'up'], ['press', 25, 'up'], ['press', 26, 'up'], ['press', 31, 'up'], ['press', 32, 'up']] }, breaks: 'Keeping quiet for one second too long. At 26 and at 32 exactly 6 seconds have passed, and the bell sounds.', catches: ['Stays quiet for one second more'] },
    { name: 'Somebody who never stops', in: { quiet: 4, calls: range(10, 20).map((t) => ['press', t, 'on']) }, breaks: 'Beginning the quiet time anew with every press. Then the bell never sounds again, and here it has to at 14 and at 18.', catches: ['Begins anew with every press'] },
    { name: 'All signs in one second', in: { quiet: 30, calls: [['press', 7, 'ab'], ['press', 7, 'ba'], ['press', 7, 'ab'], ['press', 7, 'c'], ['press', 7, 'ba']] }, breaks: 'One quiet time for the whole bell. Three different signs are pressed in one second, and all three are heard.', catches: ['One quiet time for all signs', 'Takes second 0 for the last ring'] },
    { name: 'The first ring at second 0', in: { quiet: 9, calls: [['press', 0, 'x'], ['press', 4, 'x'], ['press', 8, 'x'], ['press', 9, 'x']] }, breaks: 'Taking the time 0 for “has never sounded”. The sign sounded at 0, so 4 and 8 are quiet.', catches: ['Takes a ring at second 0 for none'] },
    { name: 'Quiet for one second', in: { quiet: 1, calls: [['press', 0, 'q'], ['press', 0, 'q'], ['press', 1, 'q'], ['press', 1, 'q'], ['press', 2, 'q']] }, breaks: 'Being off by one where it matters most. Only presses within the same second are swallowed here.', catches: ['Stays quiet for one second more', 'Takes a ring at second 0 for none'] },
    { name: 'Pressed again after every ring', in: { quiet: 10, calls: [['press', 50, 'z'], ['press', 59, 'z'], ['press', 60, 'z'], ['press', 69, 'z'], ['press', 70, 'z'], ['press', 79, 'z']] }, breaks: 'A swallowed press that begins a new quiet time. The presses at 59 and 69 must not hold back those at 60 and 70.', catches: ['Begins anew with every press'] },
    { name: 'A very long quiet time', in: { quiet: MOST, calls: [['press', 0, 'far'], ['press', 999999999, 'far'], ['press', MOST, 'far'], ['press', MOST, 'far']] }, breaks: 'Forgetting a sign after a while to save room. The ring at second 0 still counts one second before a billion.', catches: ['Takes a ring at second 0 for none', 'Begins anew with every press'] },
    { name: 'Largest size, all signs differ', size: 100000, make: 'worst', want: ({ calls }) => calls.map(() => true), breaks: 'Looking back over all rings. None of the 100,000 signs has sounded before, so every look back goes to the very first one.', catches: ['look-back', 'One quiet time for all signs'] },
    { name: 'Largest size, a busy evening', size: 100000, make: (r, n) => ({ quiet: 10, calls: range(0, n).map((i) => ['press', i >> 3, signOf(r.int(0, 29))]) }), breaks: 'Signs that keep quiet for ever after a swallowed press. Thirty signs are pressed again and again, eight presses in each second.', catches: ['Begins anew with every press', 'Stays quiet for one second more', 'One quiet time for all signs'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Looking back over all rings. Thousands of signs are quiet at the same time here, and each press looks for its own.', catches: ['look-back', 'Begins anew with every press'] },
  ],
  random(r, n = r.int(3, 10)) {
    const small = n <= 10, signs = small ? ['a', 'b', 'hi'].slice(0, r.int(1, 3)) : null
    let time = r.int(0, small ? 3 : 1000)
    return { quiet: small ? r.int(1, 6) : n >> 1, calls: r.list(n, () => { time += small ? r.int(0, 4) : r.int(0, 2); return ['press', time, small ? r.pick(signs) : signOf(r.int(0, n >> 1))] }) }
  },
  worst: (n) => ({ quiet: MOST, calls: range(0, n).map((i) => ['press', i >> 2, signOf(i)]) }),
  approaches: [{ code: { js: `
class Doorbell {
  constructor(quiet) {
    this.quiet = quiet;                          //@ begin
    this.free = new Map();                       //@ begin
  }
  press(time, sign) {
    if (time < (this.free.get(sign) ?? 0)) return false;   //@ look swallow
    this.free.set(sign, time + this.quiet);      //@ ring
    return true;                                 //@ ring
  }
}
` } }],
}
