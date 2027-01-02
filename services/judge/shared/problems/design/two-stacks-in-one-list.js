// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const times = (n, call) => range(0, n).map((i) => call(i))
export default {
  level: 'easy',
  sections: ['stacks-and-queues', 'arrays'],
  call: {
    kind: 'class',
    name: 'SharedNotebook',
    takes: {
      size: { type: 'int', label: 'Lines in the notebook', min: 1, max: 200000, most: 10 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: MOST, least: 1, upTo: 200000, most: 14 },
    },
    does: { write: { takes: { who: 'int', number: 'int' }, gives: 'bool' }, erase: { takes: { who: 'int' }, gives: 'int' } },
    valid: ({ calls }) => (calls.every(([, who]) => who === 0 || who === 1) ? undefined : 'A sister is 0 or 1.'),
  },
  examples: [
    { in: { size: 4, calls: [['write', 0, 7], ['write', 1, 5], ['write', 0, 3], ['write', 0, 9], ['write', 1, 8], ['erase', 0], ['write', 1, 8], ['erase', 1], ['erase', 1], ['erase', 1]] }, out: [true, true, true, true, false, 9, true, 8, 5, -1], why: 'Sister 0 may use three of the four lines, because sister 1 needs only one. Then all lines are full, and the 8 has to wait until the 9 is rubbed out. At the end sister 1 has no notes left.' },
    { in: { size: 2, calls: [['erase', 0], ['write', 0, 0], ['erase', 1], ['write', 0, 6], ['write', 0, 4], ['erase', 0], ['erase', 0]] }, out: [-1, true, -1, true, false, 6, 0], why: 'An empty stack has nothing to rub out, also when the other sister has notes. The number 0 is a note like any other.' },
  ],
  hidden: [
    { name: 'A single call', in: { size: 1, calls: [['write', 1, 4]] }, breaks: 'Giving the only line to sister 0 from the start. Sister 1 comes first here, and the line is free.', catches: ['Half of the lines for each sister', 'Says full while one line is free'] },
    { name: 'One line for both', in: { size: 1, calls: [['write', 1, 4], ['write', 0, 2], ['erase', 0], ['erase', 1], ['write', 0, 2], ['erase', 0]] }, breaks: 'Letting both write into the same line. The 2 has to be refused, and sister 0 has nothing to rub out yet.', catches: ['Writes one note too many', 'Rubs out the latest note of anybody'] },
    { name: 'Only sister 1 writes', in: { size: 5, calls: [...[11, 12, 13, 14, 15, 16].map((x) => ['write', 1, x]), ['erase', 1], ['erase', 1]] }, breaks: 'A border in the middle. Sister 0 writes nothing here, so all five lines belong to the other one.', catches: ['Half of the lines for each sister', 'Says full while one line is free', 'Writes one note too many'] },
    { name: 'The very last line', in: { size: 3, calls: [['write', 0, 31], ['write', 1, 32], ['write', 0, 33], ['erase', 1], ['erase', 0]] }, breaks: 'Saying full one line too early. Two notes stand in the notebook, and the third one still has a line.', catches: ['Says full while one line is free'] },
    { name: 'One more than there is room', in: { size: 2, calls: [['write', 0, 21], ['write', 1, 22], ['write', 0, 23], ['erase', 1], ['erase', 0]] }, breaks: 'Noticing one call too late that the two stacks have met. The 23 would be written over the 22 of the other sister.', catches: ['Writes one note too many'] },
    { name: 'Nothing to rub out', in: { size: 2, calls: [['erase', 0], ['erase', 1], ['write', 0, 1], ['write', 1, 2], ['write', 0, 3], ['write', 1, 4]] }, breaks: 'Moving the end of an empty stack. Two useless calls at the beginning must not make two more lines.', catches: ['Moves the end of an empty stack'] },
    { name: 'The other one wrote last', in: { size: 6, calls: [['write', 0, 41], ['write', 1, 42], ['write', 1, 43], ['erase', 0], ['erase', 0], ['erase', 1], ['erase', 1]] }, breaks: 'Rubbing out whatever was written last. Sister 0 has to get her own 41 and not the 43 of her sister.', catches: ['Rubs out the latest note of anybody'] },
    { name: 'Notes that are 0', in: { size: 4, calls: [['write', 0, 0], ['write', 1, 0], ['write', 1, 0], ['erase', 1], ['erase', 0], ['erase', 0], ['erase', 1], ['erase', 1]] }, breaks: 'Taking the number 0 for an empty line. Three notes are 0 here, and each one has to come back as 0.', catches: ['Takes a note 0 for an empty line'] },
    { name: 'Largest numbers, same line again', in: { size: 2, calls: [['write', 0, MOST], ['erase', 0], ['write', 1, 0], ['write', 1, MOST], ['erase', 1], ['write', 0, 999999999], ['erase', 0], ['erase', 1]] }, breaks: 'Numbers that stay behind in a line that was rubbed out. Both lines are used by both sisters here, one after the other.', catches: ['Half of the lines for each sister', 'Takes a note 0 for an empty line'] },
    { name: 'Largest size, nothing of her own', size: 200000, make: 'worst', want: ({ calls }) => calls.map(([verb]) => (verb === 'write' ? true : -1)), breaks: 'Searching for the last own note in a common row. Sister 0 has none, so 100,000 times all 100,000 notes are looked at.', catches: ['one-row-with-names'] },
    { name: 'Largest size, notes far below', size: 200000, make: (r, n) => { const a = n >> 2, b = n - 2 * a; return { size: a + b, calls: [...times(a, (i) => ['write', 0, i]), ...times(b, (i) => ['write', 1, MOST - i]), ...times(a, () => ['erase', 0])] } }, want: ({ size, calls }) => { const a = calls.length - size; return calls.map((c, i) => (i < size ? true : a - 1 - (i - size))) }, breaks: 'Searching for the last own note in a common row. The notes of sister 0 lie below 100,000 notes of the other one.', catches: ['one-row-with-names', 'Half of the lines for each sister', 'Rubs out the latest note of anybody'] },
    { name: 'Largest size, all lines for one', size: 200000, make: (r, n) => ({ size: n, calls: times(n, (i) => ['write', 1, i]) }), breaks: 'A border in the middle. One sister fills the whole notebook, and every one of the 200,000 lines is hers.', catches: ['Half of the lines for each sister', 'Says full while one line is free'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'A border that is wrong by one line. The notebook is full and has room again thousands of times.', catches: ['Half of the lines for each sister', 'Says full while one line is free', 'Writes one note too many', 'Moves the end of an empty stack', 'Rubs out the latest note of anybody'] },
  ],
  random(r, n = r.int(3, 12)) {
    const small = n <= 12
    return { size: small ? r.int(1, 5) : 60, calls: r.list(n, () => (r.chance(small ? 0.62 : 0.51) ? ['write', r.int(0, 1), r.int(0, small ? 9 : MOST)] : ['erase', r.int(0, 1)])) }
  },
  worst: (n) => ({ size: Math.max(1, n >> 1), calls: times(n, (i) => (i < n >> 1 ? ['write', 1, i] : ['erase', 0])) }),
  approaches: [{ code: { js: `
class SharedNotebook {
  constructor(size) {
    this.lines = new Array(size).fill(0);        //@ begin
    this.front = 0;                              //@ begin
    this.back = size;                            //@ begin
  }
  write(who, number) {
    if (this.front === this.back) return false;   //@ full refuse
    if (who === 0) this.lines[this.front++] = number;   //@ left
    else this.lines[--this.back] = number;       //@ right
    return true;
  }
  erase(who) {
    if (who === 0) {
      if (this.front === 0) return -1;           //@ noneLeft
      return this.lines[--this.front];           //@ offLeft
    }
    if (this.back === this.lines.length) return -1;   //@ noneRight
    return this.lines[this.back++];              //@ offRight
  }
}
` } }],
}
