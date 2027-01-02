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
  hidden: [
    { name: 'Nothing typed yet', in: { calls: [['show'], ['erase', 3], ['move', -1], ['move', 1], ['show']] }, breaks: 'Code that only knows a text after the first word was typed.' },
    { name: 'Exactly five letters', in: { calls: [['write', 'stone'], ['show'], ['write', 's'], ['show']] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'All erased and typed again', in: { calls: [['write', 'abc'], ['erase', 3], ['show'], ['write', 'de'], ['show']] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Always at the front', in: { calls: [['write', 'c'], ['move', -1], ['write', 'b'], ['move', -1], ['write', 'a'], ['show'], ['move', 2], ['show']] }, breaks: 'Code that moves several letters to the other stack as one piece.', catches: ['Shows the end of the text, not what stands before the cursor', 'Leaves the cursor in front of what was typed', 'Moves several letters to the other stack as one piece'] },
    { name: 'Erase in the middle', in: { calls: [['write', 'abcdefgh'], ['move', -3], ['erase', 2], ['show'], ['move', 3], ['show'], ['erase', 4], ['show']] }, breaks: 'Code that shows the end of the text, not what stands before the cursor.', catches: ['Shows the end of the text, not what stands before the cursor'] },
    { name: 'To and fro over many letters', in: { calls: [['write', 'abcdefghij'], ['move', -10], ['move', 4], ['show'], ['move', -2], ['show'], ['move', 7], ['show'], ['move', 10], ['show']] }, breaks: 'Code that lets the cursor run out of the text.', catches: ['Shows the end of the text, not what stands before the cursor', 'Moves several letters to the other stack as one piece', 'Lets the cursor run out of the text'] },
    { name: 'Not a single step', in: { calls: [['write', 'ab'], ['move', 0], ['show'], ['move', -1], ['move', 0], ['show']] }, breaks: 'Code that shows the end of the text, not what stands before the cursor.', catches: ['Shows the end of the text, not what stands before the cursor'] },
    { name: 'Letters behind the cursor stay', in: { calls: [['write', 'xyz'], ['move', -2], ['erase', 10], ['write', 'ab'], ['show'], ['move', 10], ['show']] }, breaks: 'Code that leaves the cursor in front of what was typed.', catches: ['Shows the end of the text, not what stands before the cursor', 'Leaves the cursor in front of what was typed', 'Lets the cursor run out of the text'] },
    { name: 'One look at an empty text', in: { calls: [['show']] }, breaks: 'Code that only knows a text after the first word was typed.' },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that moves several letters to the other stack as one piece, or that lets the cursor run out of the text.', catches: ['Shows the end of the text, not what stands before the cursor', 'Leaves the cursor in front of what was typed', 'Moves several letters to the other stack as one piece', 'Lets the cursor run out of the text'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Code that leaves the cursor in front of what was typed.', catches: ['Shows the end of the text, not what stands before the cursor', 'Leaves the cursor in front of what was typed'], near: ['one-long-text: js'] },
  ],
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
