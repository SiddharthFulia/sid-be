// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LAST = 999999999
const MOST = 500
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['matrices'],
  call: {
    kind: 'class',
    name: 'Table',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: LAST, least: 1, upTo: 10000, most: 10 } },
    does: { fill: { takes: { top: 'int', left: 'int', bottom: 'int', right: 'int', value: 'int' } }, undo: { takes: {} }, read: { takes: { row: 'int', column: 'int' }, gives: 'int' } },
    valid({ calls }) {
      const strokes = calls.filter(([verb]) => verb === 'fill')
      if (strokes.length > MOST) return 'There are at most 500 strokes.'
      if (strokes.some(([, top, left, bottom, right]) => top > bottom || left > right)) return '`top` is not larger than `bottom`, and `left` is not larger than `right`.'
    },
  },
  examples: [
    { in: { calls: [['fill', 1, 0, 2, 3, 4], ['fill', 0, 2, 3, 2, 7], ['read', 2, 2], ['read', 2, 3], ['undo'], ['read', 2, 2], ['read', 0, 2]] }, out: [null, null, 7, 4, null, 4, 0], why: 'Both strokes cover the cell in row 2 and column 2, and the later one gave it the 7. After `undo()` the 4 of the first stroke can be seen there again, and row 0 was never touched by it.' },
    { in: { calls: [['fill', 0, 0, 3, 3, 6], ['fill', 1, 1, 2, 5, 0], ['read', 1, 2], ['read', 3, 3], ['undo'], ['read', 1, 2], ['undo'], ['undo'], ['fill', 3, 3, 3, 4, 2], ['read', 3, 3]] }, out: [null, null, 0, 6, null, 6, null, null, null, 2], why: 'A stroke may write a 0 as well, and it covers the 6. The third `undo()` finds no stroke and does nothing, also not to the stroke that comes after it.' },
  ],
  hidden: [
    { name: 'An untouched table', in: { calls: [['read', 5, 5]] }, breaks: 'Returning nothing at all if no stroke covers the cell. There is a 0 in it.' },
    { name: 'More undo than strokes', in: { calls: [['undo'], ['undo'], ['fill', 1, 1, 3, 4, 8], ['read', 2, 2], ['undo'], ['undo'], ['fill', 2, 2, 2, 2, 5], ['read', 2, 2]] }, breaks: 'Counting down below zero. Then the next stroke is lost.', catches: ['An undo too many eats the next stroke'] },
    { name: 'Three strokes on one cell', in: { calls: [['fill', 0, 0, 5, 5, 11], ['fill', 2, 2, 4, 4, 12], ['fill', 3, 1, 3, 6, 13], ['read', 3, 3], ['read', 2, 3], ['read', 5, 0], ['read', 3, 6]] }, breaks: 'Letting the first stroke that covers the cell win. The last one counts.', catches: ['Lets the oldest stroke win'] },
    { name: 'Borders of a stroke', in: { calls: [['fill', 2, 3, 4, 6, 9], ['read', 2, 3], ['read', 4, 6], ['read', 4, 3], ['read', 1, 3], ['read', 5, 6], ['read', 4, 7], ['read', 2, 2]] }, breaks: 'Leaving out the last row or the last column of a stroke, or taking one too many.', catches: ['Leaves out the last row and column'] },
    { name: 'A single long row', in: { calls: [['fill', 7, 0, 7, 20, 5], ['read', 7, 20], ['read', 7, 0], ['read', 0, 7], ['read', 20, 7], ['read', 7, 21]] }, breaks: 'Comparing the row with `left` and `right`. This stroke is 1 row high and 21 columns wide.', catches: ['Mixes up rows and columns', 'Leaves out the last row and column'] },
    { name: 'A stroke of 0', in: { calls: [['fill', 0, 0, 4, 4, 3], ['fill', 1, 1, 3, 3, 0], ['read', 2, 2], ['read', 0, 2], ['fill', 2, 2, 2, 2, 1], ['read', 2, 2], ['undo'], ['read', 2, 2]] }, breaks: 'Taking a 0 for a cell that was not found yet. A stroke can write a 0 over a 3.', catches: ['Looks through a stroke of 0'] },
    { name: 'The same cell after each undo', in: { calls: [['fill', 0, 0, 2, 2, 1], ['fill', 1, 1, 3, 3, 2], ['fill', 1, 0, 1, 3, 3], ['read', 1, 1], ['undo'], ['read', 1, 1], ['undo'], ['read', 1, 1], ['undo'], ['read', 1, 1], ['undo'], ['fill', 1, 1, 1, 1, 9], ['read', 1, 1]] }, breaks: 'Taking back the strokes from the first one on, or remembering what the cell was at the last reading.', catches: ['Takes back the first stroke', 'Remembers what it has read', 'An undo too many eats the next stroke'] },
    { name: 'A new stroke after an undo', in: { calls: [['fill', 0, 0, 3, 3, 4], ['fill', 0, 0, 1, 1, 5], ['undo'], ['fill', 1, 1, 2, 2, 6], ['read', 0, 0], ['read', 1, 1], ['undo'], ['read', 1, 1]] }, breaks: 'Bringing back the stroke with the 5. It was taken back before the one with the 6 came.', catches: ['Takes back the first stroke', 'Remembers what it has read'] },
    { name: 'The whole table at once', size: 12, make: (r, n) => ({ calls: [['fill', 0, 0, LAST, LAST, 17], ['read', 0, LAST], ['read', LAST, LAST], ['undo'], ...range(4, n).map((i) => ['read', LAST - i, LAST])] }), breaks: 'Writing into every cell. This single stroke covers a trillion times a million of them.', catches: ['every-cell', 'Leaves out the last row and column'] },
    { name: 'Largest size, only the first one fits', size: 10000, make: 'worst', breaks: 'Writing into the cells. 500 strokes lie on the table, and the cells that are read were covered by the first one only.', catches: ['every-cell'] },
    { name: 'Largest size, one undo after the other', size: 10000, make: (r, n) => { const many = Math.min(MOST, n >> 2), each = Math.max(2, Math.floor((n - many) / many)); return { calls: [...range(0, many).map((i) => ['fill', i, i, LAST - i, LAST - 2 * i, i + 1]), ...range(0, n - many).map((i) => (i % each === 0 ? ['undo'] : ['read', r.int(0, 2 * many), LAST - r.int(0, many)]))] } }, breaks: 'Restoring all cells that a stroke had covered. All 500 strokes cover nearly the whole table, and all are taken back.', catches: ['every-cell', 'Takes back the first stroke', 'Lets the oldest stroke win'] },
    { name: 'Largest size, by chance', size: 10000, make: 'random', breaks: 'Writing into every cell of a stroke. On average there are more than 10^17 of them.', catches: ['every-cell', 'Mixes up rows and columns'] },
  ],
  random(r, n = r.int(4, 9)) {
    const last = n > 9 ? LAST : 5, calls = []
    let strokes = 0
    while (calls.length < n) {
      const roll = r.int(0, 99)
      if (roll < (n > 9 ? 8 : 45) && strokes < MOST) {
        const [top, bottom] = [r.int(0, last), r.int(0, last)].sort((a, b) => a - b), [left, right] = [r.int(0, last), r.int(0, last)].sort((a, b) => a - b)
        calls.push(['fill', top, left, bottom, right, r.int(0, n > 9 ? LAST : 3)])
        strokes++
      } else if (roll >= (n > 9 ? 98 : 88)) calls.push(['undo'])
      else calls.push(['read', r.int(0, last), r.int(0, last)])
    }
    return { calls }
  },
  worst(n) {
    const many = Math.max(1, Math.min(MOST, n >> 1))
    return { calls: [['fill', 0, 0, LAST, LAST, 77], ...range(1, many).map((i) => ['fill', 1000 * i, 0, LAST - i, LAST - 100000 - i, i]), ...range(many, n).map((i) => ['read', LAST - i, LAST - (i % 1000)])] }
  },
  approaches: [{ code: { js: `
class Table {
  constructor() {
    this.strokes = [];                           //@ begin
  }
  fill(top, left, bottom, right, value) {
    this.strokes.push({ top, left, bottom, right, value });   //@ fill
  }
  undo() {
    this.strokes.pop();                          //@ undo away
  }
  read(row, column) {
    for (let i = this.strokes.length - 1; i >= 0; i--) {   //@ look
      const { top, left, bottom, right, value } = this.strokes[i];
      if (top <= row && row <= bottom && left <= column && column <= right) {
        return value;                            //@ answer
      }
    }
    return 0;                                    //@ none
  }
}
` } }],
}
