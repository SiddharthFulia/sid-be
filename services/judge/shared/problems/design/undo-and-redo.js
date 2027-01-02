// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['stacks-and-queues'],
  call: {
    kind: 'class',
    name: 'Sheet',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000000, least: 1, upTo: 20000, most: 14 } },
    does: { write: { takes: { cell: 'int', value: 'int' } }, read: { takes: { cell: 'int' }, gives: 'int' }, undo: { gives: 'bool' }, redo: { gives: 'bool' } },
  },
  examples: [
    { in: { calls: [['write', 3, 40], ['write', 7, 15], ['write', 3, 60], ['read', 3], ['undo'], ['read', 3], ['undo'], ['read', 7], ['redo'], ['read', 7], ['write', 3, 25], ['redo'], ['read', 3]] }, out: [null, null, null, 60, true, 40, true, -1, true, 15, null, false, 25], why: 'The first undo brings back the 40, the second one empties cell 7 again. The redo repeats the 15. After the 25 is written, the 60 can no longer be repeated.' },
    { in: { calls: [['undo'], ['write', 1, 5], ['undo'], ['redo'], ['undo'], ['read', 1], ['undo'], ['redo'], ['redo']] }, out: [false, null, true, true, true, -1, false, true, false], why: 'A repeated write can be taken back again. The same change goes to and fro as often as you like.' },
  ],
  hidden: [
    { name: 'Nothing was ever written', in: { calls: [['undo'], ['redo'], ['read', 4]] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'One write, taken back', in: { calls: [['write', 2, 9], ['undo'], ['read', 2], ['undo']] }, breaks: 'Code that leaves a 0 in a cell that was empty before.', catches: ['Leaves a 0 in a cell that was empty before'] },
    { name: 'A zero is a value', in: { calls: [['write', 2, 0], ['read', 2], ['write', 2, 8], ['undo'], ['read', 2], ['undo'], ['read', 2]] }, breaks: 'Code that empties the cell instead of bringing back the old value.', catches: ['Empties the cell instead of bringing back the old value', 'Leaves a 0 in a cell that was empty before'] },
    { name: 'The same value written twice', in: { calls: [['write', 5, 6], ['write', 5, 6], ['undo'], ['read', 5], ['undo'], ['read', 5]] }, breaks: 'Code that empties the cell instead of bringing back the old value, or that leaves a 0 in a cell that was empty before.', catches: ['Empties the cell instead of bringing back the old value', 'Leaves a 0 in a cell that was empty before'] },
    { name: 'All the way back and all the way forward', in: { calls: [['write', 1, 10], ['write', 1, 20], ['write', 1, 30], ['undo'], ['undo'], ['undo'], ['read', 1], ['redo'], ['redo'], ['redo'], ['read', 1]] }, breaks: 'Code that leaves a 0 in a cell that was empty before.', catches: ['Leaves a 0 in a cell that was empty before'] },
    { name: 'A new write after two undos', in: { calls: [['write', 1, 10], ['write', 2, 20], ['write', 3, 30], ['undo'], ['undo'], ['write', 4, 40], ['redo'], ['read', 2], ['undo'], ['read', 1]] }, breaks: 'Code that can still repeat after a new write.', catches: ['Can still repeat after a new write', 'Leaves a 0 in a cell that was empty before'] },
    { name: 'Back past a new write', in: { calls: [['write', 1, 10], ['write', 1, 20], ['undo'], ['write', 1, 30], ['undo'], ['read', 1], ['redo'], ['read', 1]] }, breaks: 'Code that empties the cell instead of bringing back the old value.', catches: ['Empties the cell instead of bringing back the old value'] },
    { name: 'Redo and undo in turn', in: { calls: [['write', 6, 1], ['write', 6, 2], ['undo'], ['redo'], ['undo'], ['undo'], ['read', 6], ['redo'], ['read', 6]] }, breaks: 'Code that cannot take back a repeated write.', catches: ['Leaves a 0 in a cell that was empty before', 'Cannot take back a repeated write'] },
    { name: 'Largest numbers', in: { calls: [['write', 1000000000, 1000000000], ['write', 0, 0], ['undo'], ['read', 1000000000], ['read', 0]] }, breaks: 'Code that leaves a 0 in a cell that was empty before.', catches: ['Leaves a 0 in a cell that was empty before'] },
    { name: 'Nothing to bring back', in: { calls: [['redo']] }, breaks: 'Code that brings back a change without looking whether there is one.' },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Code that can still repeat after a new write, or that cannot take back a repeated write.', catches: ['Can still repeat after a new write', 'Empties the cell instead of bringing back the old value', 'Leaves a 0 in a cell that was empty before', 'Cannot take back a repeated write'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.', near: ['one-list-of-all-changes: python'] },
  ],
  random(r, n = r.int(5, 13)) {
    const cells = n > 13 ? 200 : 3
    return { calls: r.list(n, () => {
      const verb = r.pick(['write', 'write', 'write', 'read', 'read', 'undo', 'undo', 'redo'])
      return verb === 'write' ? [verb, r.int(1, cells), r.int(0, n > 13 ? 10000 : 99)] : verb === 'read' ? [verb, r.int(1, cells)] : [verb]
    }) }
  },
  worst: (n) => ({ calls: Array.from({ length: n }, (_, i) => (i < n / 2 ? ['write', i, i % 97] : i % 10 === 0 ? ['undo'] : i % 10 === 5 ? ['redo'] : ['read', i % 7])) }),
  approaches: [{ code: { js: `
class Sheet {
  constructor() {
    this.cells = new Map();                      //@ begin
    this.done = [];                              //@ begin
    this.undone = [];                            //@ begin
  }
  write(cell, value) {
    this.done.push({ cell, before: this.read(cell), after: value });   //@ note
    this.cells.set(cell, value);                 //@ write
    this.undone = [];                            //@ clear
  }
  read(cell) {
    return this.cells.get(cell) ?? -1;           //@ read
  }
  undo() {
    if (!this.done.length) return false;         //@ no-undo
    const change = this.done.pop();              //@ undo
    // -1 stands for empty here too
    this.cells.set(change.cell, change.before);  //@ undo
    this.undone.push(change);                    //@ undo
    return true;
  }
  redo() {
    if (!this.undone.length) return false;       //@ no-redo
    const change = this.undone.pop();            //@ redo
    this.cells.set(change.cell, change.after);   //@ redo
    this.done.push(change);                      //@ redo
    return true;
  }
}
` } }],
}
