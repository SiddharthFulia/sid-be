// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const plates = (n) => (n === 1 ? '1 plate' : `${n} plates`)
export default {
  level: 'easy',
  sections: ['design', 'bits'],
  call: {
    kind: 'class',
    name: 'PlateBoard',
    takes: {
      plates: { type: 'int[]', label: 'Plates, 1 yellow and 0 black', min: 0, max: 1, least: 1, upTo: 200000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 199999, least: 1, upTo: 200000, most: 8 },
    },
    does: { yellow: { takes: { i: 'int' } }, black: { takes: { i: 'int' } }, turnAll: { takes: {} }, isYellow: { takes: { i: 'int' }, gives: 'bool' }, count: { takes: {}, gives: 'int' } },
    valid({ plates, calls }) {
      return calls.some(([, i]) => i >= plates.length) ? `Calls: the plates go from 0 to ${plates.length - 1}.` : undefined
    },
  },
  examples: [
    { in: { plates: [1, 0, 0, 1, 0], calls: [['turnAll'], ['yellow', 1], ['count'], ['black', 2], ['isYellow', 2], ['turnAll'], ['isYellow', 3], ['count']] }, out: [null, null, 3, null, false, null, true, 3], why: 'After the first turn the board shows 0 1 1 0 1. Plate 1 is yellow already, so 3 plates are. Plate 2 becomes black, and the second turn gives 1 0 1 1 0.' },
    { in: { plates: [0, 0], calls: [['yellow', 0], ['yellow', 0], ['count'], ['turnAll'], ['isYellow', 0], ['count']] }, out: [null, null, 1, null, false, 1], why: 'Making a plate yellow twice still gives one yellow plate. After the turn it is the other one.' },
    { in: { plates: [1], calls: [['turnAll'], ['count'], ['turnAll'], ['count']] }, out: [null, 0, null, 1], why: 'Two turns bring the board back to where it was.' },
  ],
  hidden: [
    { name: 'One plate, one question', in: { plates: [1], calls: [['count']] }, breaks: 'A count that begins at 0 and only follows the calls. This plate is yellow from the start.' },
    { name: 'One plate, turned once', in: { plates: [0], calls: [['turnAll'], ['isYellow', 0], ['count']] }, breaks: 'A count that is only changed by `yellow` and `black`. A turn changes it as well.', catches: ['Leaves the count as it was after a turn', 'Reads the list as if nobody had turned'] },
    { name: 'Turned twice', in: { plates: [1, 0, 0], calls: [['turnAll'], ['turnAll'], ['isYellow', 0], ['count']] }, breaks: 'A note that is switched on by a turn and never off again. The second turn undoes the first.', catches: ['A note that never goes off'] },
    { name: 'The same plate made yellow twice', in: { plates: [0, 0, 0, 0], calls: [['yellow', 1], ['yellow', 1], ['count']] }, breaks: 'Adding 1 for each call. Only a plate that really changes its side counts.', catches: ['Counts a plate that did not change'] },
    { name: 'The same plate made black twice', in: { plates: [1, 1, 1], calls: [['black', 2], ['black', 2], ['count'], ['isYellow', 2]] }, breaks: 'Taking away 1 for each call, also when the plate shows black already.', catches: ['Counts a plate that did not change'] },
    { name: 'One plate set while all are turned', in: { plates: [0, 0, 0, 0], calls: [['turnAll'], ['black', 1], ['isYellow', 1], ['isYellow', 0]] }, breaks: 'Storing 0 for black although the board is turned. Read with the note, that plate shows yellow.', catches: ['Stores the colour without looking at the note'] },
    { name: 'Set before the turn, asked after it', in: { plates: [0, 0, 0], calls: [['yellow', 2], ['turnAll'], ['isYellow', 2], ['isYellow', 0]] }, breaks: 'Reading the stored side alone. Plate 2 was made yellow and was turned afterwards.', catches: ['Reads the list as if nobody had turned'] },
    { name: 'One yellow among seven', in: { plates: [0, 0, 0, 1, 0, 0, 0], calls: [['turnAll'], ['count'], ['yellow', 3], ['count']] }, breaks: 'Keeping the count of 1 after a turn. It becomes 7 − 1, and then plate 3 makes it 7.', catches: ['Leaves the count as it was after a turn', 'Stores the colour without looking at the note'] },
    { name: 'All yellow, then all black', in: { plates: [1, 1, 1, 1], calls: [['count'], ['turnAll'], ['count'], ['turnAll'], ['count']] }, breaks: 'Counts that are only right while both colours are on the board.', catches: ['A note that never goes off'] },
    { name: 'A thousand plates, by chance', size: 1000, make: 'random', breaks: 'Any slip between the stored side and the one that is shown, somewhere in a long mix of calls.', catches: ['Stores the colour without looking at the note', 'Counts a plate that did not change'] },
    { name: 'Largest size, turned all the time', size: 200000, make: (r, n) => ({ plates: r.list(n, (i) => (i % 3 ? 0 : 1)), calls: r.list(n, (i) => (i % 2 ? ['count'] : ['turnAll'])) }), breaks: 'Touching every plate. 100,000 turns and 100,000 counts make 40 billion steps.', catches: ['turn-each-plate'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Going through the board for a turn or a count, and a count that is off after many calls.', catches: ['turn-each-plate', 'Counts a plate that did not change'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 6)
    return {
      plates: r.ints(size, 0, 1),
      calls: r.list(n || r.int(2, 8), () => { const verb = r.pick(['turnAll', 'turnAll', 'yellow', 'black', 'isYellow', 'count', 'count', ...(n ? ['turnAll', 'count'] : [])]); return verb === 'turnAll' || verb === 'count' ? [verb] : [verb, r.int(0, size - 1)] }),
    }
  },
  worst: (n) => ({ plates: range(0, n).map((i) => i % 2), calls: range(0, n).map((i) => (i % 2 ? ['count'] : ['turnAll'])) }),
  approaches: [{ code: { js: `
class PlateBoard {
  constructor(plates) {
    this.side = [...plates];                     //@ begin
    this.turned = 0;                             //@ begin
    this.lit = 0;                                //@ begin
    for (const side of plates) this.lit += side;  //@ begin
  }
  put(i, want) {
    const stored = want ^ this.turned;           //@ want
    if (this.side[i] === stored) return;         //@ want same
    this.side[i] = stored;                       //@ set
    this.lit += want ? 1 : -1;                   //@ set
  }
  yellow(i) {
    this.put(i, 1);
  }
  black(i) {
    this.put(i, 0);
  }
  turnAll() {
    this.turned ^= 1;                            //@ turn
    this.lit = this.side.length - this.lit;      //@ turn
  }
  isYellow(i) {
    return (this.side[i] ^ this.turned) === 1;   //@ look
  }
  count() {
    return this.lit;                             //@ count
  }
}
` } }],
}
