// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    kind: 'class',
    name: 'CursorText',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: -10, max: 10, least: 1, upTo: 50000, most: 12 } },
    does: { write: { takes: { word: 'string' } }, erase: { takes: { count: 'int' }, gives: 'int' }, move: { takes: { steps: 'int' } }, show: { gives: 'string' } },
    valid({ calls }) {
      for (const [verb, x] of calls) {
        if (verb === 'write' && !/^[a-z]{1,10}$/.test(x)) return 'A word has 1 to 10 small letters from a to z.'
        if (verb === 'erase' && x < 1) return 'erase takes a number from 1 to 10.'
      }
    },
  },
  examples: [
    { in: { calls: [['write', 'hose'], ['move', -2], ['write', 'r'], ['show'], ['move', -10], ['write', 'sea'], ['show'], ['move', 10], ['show'], ['erase', 2], ['show']] }, out: [null, null, null, 'hor', null, null, 'sea', null, 'horse', 2, 'eahor'], why: 'The r goes between o and s. Then the cursor stops at the front, and sea is typed there: seahorse. The last two letters are erased at the end.' },
    { in: { calls: [['write', 'on'], ['move', -1], ['erase', 5], ['show'], ['move', 3], ['show']] }, out: [null, null, 1, '', null, 'n'], why: 'Only the o stands before the cursor, so one letter is erased and nothing is left to show. The n stays.' },
    { in: { calls: [['write', 'abc'], ['move', -3], ['move', 2], ['show'], ['write', 'x'], ['move', 9], ['show']] }, out: [null, null, null, 'ab', null, null, 'abxc'], why: 'Moving to and fro does not change the order of the letters.' },
  ],
  cases: [
    { name: 'Nothing typed yet', in: { calls: [['show'], ['erase', 3], ['move', -1], ['move', 1], ['show']] } },
    { name: 'Exactly five letters', in: { calls: [['write', 'stone'], ['show'], ['write', 's'], ['show']] } },
    { name: 'All erased and typed again', in: { calls: [['write', 'abc'], ['erase', 3], ['show'], ['write', 'de'], ['show']] } },
    { name: 'Always at the front', in: { calls: [['write', 'c'], ['move', -1], ['write', 'b'], ['move', -1], ['write', 'a'], ['show'], ['move', 2], ['show']] } },
    { name: 'Erase in the middle', in: { calls: [['write', 'abcdefgh'], ['move', -3], ['erase', 2], ['show'], ['move', 3], ['show'], ['erase', 4], ['show']] } },
    { name: 'To and fro over many letters', in: { calls: [['write', 'abcdefghij'], ['move', -10], ['move', 4], ['show'], ['move', -2], ['show'], ['move', 7], ['show'], ['move', 10], ['show']] } },
    { name: 'Not a single step', in: { calls: [['write', 'ab'], ['move', 0], ['show'], ['move', -1], ['move', 0], ['show']] } },
    { name: 'Letters behind the cursor stay', in: { calls: [['write', 'xyz'], ['move', -2], ['erase', 10], ['write', 'ab'], ['show'], ['move', 10], ['show']] } },
    { name: 'One look at an empty text', in: { calls: [['show']] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(5, 12)) {
    let room = n > 12 ? Infinity : 11
    return { calls: r.list(n, (i) => {
      const verb = i ? r.pick(n > 12 ? ['write', 'write', 'erase', 'move', 'move', 'show'] : ['write', 'erase', 'move', 'move', 'show', 'show']) : 'write', long = Math.min(room, r.int(1, i ? 3 : 5))
      if (verb === 'write' && long) { room -= long; return [verb, r.word(n > 12 ? r.int(1, 10) : long, 'abcdefghijklmnopqrstuvwxyz')] }
      return verb === 'erase' ? [verb, r.int(1, n > 12 ? 10 : 3)] : verb === 'move' ? [verb, r.int(-4, 4)] : ['show']
    }) }
  },
  worst: (n) => ({ calls: Array.from({ length: n }, (_, i) => (i < n / 2 ? ['write', 'abcdefghij'] : [['move', -10], ['write', 'xy'], ['erase', 1], ['show']][i % 4])) }),
  approaches: [{ code: { js: `
class CursorText {
  constructor() {
    this.left = [];                                 //@ begin
    this.right = [];                                //@ begin
  }
  write(word) {
    for (const letter of word) this.left.push(letter);   //@ write
  }
  erase(count) {
    const gone = Math.min(count, this.left.length);   //@ erase
    for (let i = 0; i < gone; i++) this.left.pop();     //@ erase off
    return gone;                                        //@ gone
  }
  move(steps) {
    for (; steps < 0 && this.left.length; steps++) {    //@ left
      this.right.push(this.left.pop());                 //@ left
    }
    for (; steps > 0 && this.right.length; steps--) {   //@ right
      this.left.push(this.right.pop());                 //@ right
    }
  }
  show() {
    return this.left.slice(-5).join('');            //@ show
  }
}
` } }],
}
