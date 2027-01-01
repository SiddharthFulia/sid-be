// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const press = (pad, [key, x]) => {
  if (key === 'add') pad.push(x)
  else if (key === 'twice') pad.push(2 * pad.at(-1))
  else if (key === 'both') pad.push(pad.at(-1) + pad.at(-2))
  else if (key === 'undo') pad.pop()
}
const times = (k, call) => Array.from({ length: k }, () => call)
export default {
  level: 'easy',
  sections: ['design'],
  call: {
    kind: 'class',
    name: 'ScorePad',
    takes: { calls: { type: 'calls', label: 'Keys, one after the other', min: -MOST, max: MOST, least: 1, upTo: 200000, most: 12 } },
    does: { add: { takes: { points: 'int' } }, twice: {}, both: {}, undo: {}, total: { gives: 'long' } },
    valid({ calls }) {
      const pad = [], needs = { twice: 1, both: 2, undo: 1 }
      for (const call of calls) {
        if (pad.length < needs[call[0]]) return `\`${call[0]}\` is pressed while ${pad.length === 1 ? 'only one entry is' : 'no entry is'} on the pad.`
        press(pad, call)
        if (Math.abs(pad.at(-1) ?? 0) > MOST) return 'No entry may leave the range from -1,000,000,000 to 1,000,000,000.'
      }
    },
  },
  examples: [
    { in: { calls: [['add', 8], ['add', 3], ['both'], ['total'], ['undo'], ['twice'], ['total'], ['undo'], ['undo'], ['total']] }, out: [null, null, null, 22, null, null, 17, null, null, 8], why: 'The first total is 8 + 3 + 11 = 22. Then the 11 goes, so the last entry is the 3 again, and `twice` writes a 6: 8 + 3 + 6 = 17. After two more steps back only the 8 is left.' },
    { in: { calls: [['add', -4], ['add', 9], ['both'], ['both'], ['total']] }, out: [null, null, null, null, 24], why: 'The first `both` writes -4 + 9 = 5, the second one 9 + 5 = 14. The total is -4 + 9 + 5 + 14 = 24.' },
    { in: { calls: [['total'], ['add', 7], ['undo'], ['total']] }, out: [0, null, null, 0], why: 'An empty pad has the total 0, before the first entry and after the last one is gone.' },
  ],
  hidden: [
    { name: 'Nothing but a total', in: { calls: [['total']] }, breaks: 'Reading the last entry of an empty pad. The total is 0 before anything is written.' },
    { name: 'Two steps back', in: { calls: [['add', 4], ['add', 6], ['add', 9], ['undo'], ['undo'], ['twice'], ['total']] }, breaks: 'Remembering one entry before the last and no more. After two steps back `twice` has to see the 4.', catches: ['Can go back one step only', 'Doubles an entry that was taken back'] },
    { name: 'The last two stay', in: { calls: [['add', 1], ['add', 2], ['both'], ['total']] }, breaks: 'Taking the two numbers off the pad, as a calculator does. Here they stay, so the total is 1 + 2 + 3.', catches: ['Takes the last two away when it adds them'] },
    { name: 'Twice and back', in: { calls: [['add', 5], ['twice'], ['undo'], ['total']] }, breaks: 'Writing the doubled number over the old one. Then `undo` takes the 5 away as well.', catches: ['Writes the doubled entry over the old one'] },
    { name: 'The last two after a step back', in: { calls: [['add', 2], ['add', 3], ['add', 10], ['undo'], ['both'], ['total']] }, breaks: 'Adding up an entry that is gone. The last two are 2 and 3 again, so `both` writes 5.', catches: ['Doubles an entry that was taken back'] },
    { name: 'Points below zero', in: { calls: [['add', -6], ['twice'], ['add', 1], ['both'], ['total']] }, breaks: 'Treating a minus as something special. Twice -6 is -12, and -12 + 1 is -11.', catches: ['Takes the last two away when it adds them'] },
    { name: 'A zero is an entry', in: { calls: [['add', 7], ['add', 0], ['both'], ['twice'], ['undo'], ['undo'], ['twice'], ['total']] }, breaks: 'Taking 0 for “no entry”. After the two steps back the last entry is the 0, and twice 0 is 0.', catches: ['Doubles an entry that was taken back'] },
    { name: 'Three very good rounds', in: { calls: [['add', MOST], ['add', MOST], ['add', MOST], ['total']] }, breaks: 'A total in 32 bits. Three billion do not fit, and the sum turns negative.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, totals at the end', size: 200000, make: 'worst', breaks: 'Adding up the whole pad for each total. 100,000 times 100,000 entries make 10 billion additions.', catches: ['strike-out'] },
    { name: 'Largest size, all taken back', size: 200000, make: (r, n) => ({ calls: [...times(n >> 1, 0).map((_, i) => ['add', i % 2 ? -MOST : MOST]), ...times((n >> 1) - 1, ['undo']), ['total']] }), want: ({ calls }) => calls.map(([key]) => (key === 'total' ? MOST : null)), breaks: 'Walking back over struck entries again and again. With each step back the way gets longer.', catches: ['strike-out'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'A total that drifts away from the pad. Every key has to change both by the same entry.', catches: ['strike-out', 'Doubles an entry that was taken back', 'Takes the last two away when it adds them', 'Adds up in 32 bits'] },
  ],
  random: (r, n = r.int(2, 11)) => {
    const calls = [], pad = [], big = n > 11
    while (calls.length < n) {
      const last = calls.length === n - 1, key = last ? 'total' : r.pick(big ? ['add', 'add', 'add', 'twice', 'both', 'undo', 'total'] : ['add', 'add', 'twice', 'both', 'undo', 'undo', 'total'])
      const call = key === 'add' ? ['add', big ? r.int(-MOST, MOST) : r.int(-6, 9)] : [key], next = pad.slice(-3)
      if (pad.length < ({ twice: 1, both: 2, undo: 1 }[key] ?? 0)) continue
      press(next, call)
      if (Math.abs(next.at(-1) ?? 0) > (big ? MOST : 2000)) continue
      press(pad, call)
      calls.push(call)
    }
    return { calls }
  },
  worst: (n) => ({ calls: times(n, 0).map((_, i) => (i < n >> 1 ? ['add', (i * 7919) % 20001 - 10000] : ['total'])) }),
  approaches: [{ code: { js: `
class ScorePad {
  constructor() {
    this.pad = [];                               //@ begin
    this.sum = 0;                                //@ begin
  }
  add(points) {
    this.pad.push(points);                       //@ write
    this.sum += points;                          //@ write
  }
  twice() {
    this.add(2 * this.pad.at(-1));               //@ twice
  }
  both() {
    this.add(this.pad.at(-1) + this.pad.at(-2));   //@ both
  }
  undo() {
    this.sum -= this.pad.pop();                  //@ undo
  }
  total() {
    return this.sum;                             //@ total
  }
}
` } }],
}
