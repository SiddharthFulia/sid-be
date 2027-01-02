// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
export default {
  level: 'hard',
  sections: ['range-queries'],
  call: {
    kind: 'class',
    name: 'Shelves',
    takes: {
      rows: { type: 'int', label: 'Shelves', min: 1, max: 200000, most: 4 },
      width: { type: 'int', label: 'Places on each shelf', min: 1, max: 1000000000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000000, least: 1, upTo: 80000, most: 10 },
    },
    does: { together: { takes: { books: 'int', last: 'int' }, gives: 'int[]' }, spread: { takes: { books: 'int', last: 'int' }, gives: 'int' }, clear: { takes: { shelf: 'int' }, gives: 'int' } },
    valid({ rows, calls }) {
      if (calls.some(([verb, a, b]) => (verb === 'clear' ? a : b) >= rows)) return `The shelves go from 0 to ${rows - 1}.`
      if (calls.some(([verb, a]) => verb !== 'clear' && a < 1)) return 'A set has at least one book.'
    },
  },
  examples: [
    { in: { rows: 3, width: 5, calls: [['together', 3, 2], ['together', 4, 2], ['together', 2, 2], ['spread', 4, 2], ['clear', 0], ['together', 4, 0], ['spread', 4, 1], ['together', 3, 1], ['spread', 3, 2], ['clear', 2]] }, out: [[0, 0], [1, 0], [0, 3], 2, 5, [0, 0], -1, [], 2, 5], why: 'Sets of 3, 4 and 2 books go onto the shelves 0, 1 and 0. The next 4 books are spread: one fits on shelf 1, three go onto shelf 2. After clearing shelf 0 and putting 4 there, one place is free up to shelf 1, so the next two calls change nothing.' },
    { in: { rows: 4, width: 7, calls: [['together', 5, 1], ['together', 5, 1], ['together', 5, 1], ['spread', 6, 1], ['spread', 6, 3], ['clear', 1], ['spread', 1, 3], ['together', 6, 3]] }, out: [[0, 0], [1, 0], [], -1, 2, 7, 1, [1, 1]], why: 'The third set would fit on shelf 2, but only 0 and 1 are allowed. These have 2 + 2 free places, too few for 6 books. Up to shelf 3 there are enough, and shelf 2 is the last one needed.' },
  ],
  hidden: [
    { name: 'A single place', in: { rows: 1, width: 1, calls: [['together', 1, 0]] }, breaks: 'A tree with a single node, which is the top and a shelf at once.' },
    { name: 'A shelf that was cleared', in: { rows: 4, width: 3, calls: [['spread', 9, 3], ['together', 1, 3], ['clear', 0], ['together', 2, 3], ['spread', 2, 3], ['clear', 1], ['together', 3, 3]] }, breaks: 'Remembering the first shelf that is not full, and going only forward from there. The shelves 0 and 1 get free again.', catches: ['Never goes back to a cleared shelf'] },
    { name: 'Not enough up to that shelf', in: { rows: 3, width: 4, calls: [['together', 3, 2], ['spread', 6, 1], ['together', 1, 2], ['spread', 5, 2]] }, breaks: 'Filling shelves before you know that the room will do. 1 + 4 places are too few for 6 books, and all of them stay free.', catches: ['Begins to spread without counting'] },
    { name: 'Free places that do not help', in: { rows: 4, width: 6, calls: [['together', 4, 3], ['together', 4, 3], ['together', 3, 3], ['together', 3, 1], ['together', 2, 1], ['spread', 5, 3]] }, breaks: 'Taking the sum of the free places for a set that stands together. Shelves 0 and 1 have 2 each, and that is no room for 3.', catches: ['Looks only at the first shelf that is not full', 'Ignores the last shelf allowed'] },
    { name: 'Exactly as many as fit', in: { rows: 3, width: 5, calls: [['spread', 10, 1], ['together', 1, 1], ['together', 5, 2], ['spread', 1, 2], ['clear', 1], ['spread', 5, 2]] }, breaks: 'An off-by-one. 10 books fill both shelves to the last place, and the answer is 1, not 2.', catches: ['Ignores the last shelf allowed'] },
    { name: 'The largest numbers', in: { rows: 200000, width: 1000000000, calls: [['spread', 1000000000, 199999], ['together', 1000000000, 199999], ['spread', 5, 1], ['clear', 1], ['together', 999999999, 199999], ['spread', 3, 199999]] }, breaks: 'Adding free places in 32 bits. 200,000 empty shelves have 200,000,000,000,000 of them.' },
    { name: 'A thousand calls, by chance', size: 1000, make: 'random', breaks: 'Any slip that shows only after shelves were filled and cleared many times.', catches: ['Begins to spread without counting', 'Never goes back to a cleared shelf', 'Looks only at the first shelf that is not full', 'Ignores the last shelf allowed', 'Puts a set that stands together only onto an empty shelf'] },
    { name: 'Largest size, no place left', size: 80000, make: 'worst', breaks: 'Going through the shelves one by one. 200,000 full shelves for each of 80,000 calls.', catches: ['shelf-by-shelf'] },
    { name: 'Largest size, room at the far end', size: 80000, make: (r, n) => ({ rows: 200000, width: 1000, calls: [['spread', 200000000, 199999], ...r.list(n - 1, (i) => (i % 10 === 0 ? ['clear', r.int(190000, 199999)] : i % 2 ? ['together', r.int(1, 300), 199999] : ['spread', r.int(1, 300), r.int(195000, 199999)]))] }), breaks: 'Going through the shelves one by one. Only a few of the last 10,000 shelves have free places.', catches: ['shelf-by-shelf'] },
  ],
  random(r, n = r.int(6, 9)) {
    const small = n <= 10, rows = small ? r.int(2, 4) : 60, width = small ? r.int(3, 6) : 25
    return { rows, width, calls: r.list(n, () => {
      const verb = r.pick(['together', 'together', 'spread', 'spread', 'clear']), last = r.chance(0.6) ? rows - 1 : r.int(0, rows - 1)
      return verb === 'clear' ? [verb, r.int(0, rows - 1)] : [verb, r.int(1, verb === 'spread' ? Math.floor(width * 1.5) : width), last]
    }) }
  },
  worst(n) {
    const rows = Math.min(200000, 4 * n), width = 10
    return { rows, width, calls: range(0, n).map((i) => (i ? [i % 2 ? 'together' : 'spread', 1 + (i % 7), rows - 1] : ['spread', rows * width, rows - 1])) }
  },
  approaches: [{ code: { js: `
class Shelves {
  constructor(rows, width) {
    this.width = width;
    this.size = 1;
    while (this.size < rows) this.size *= 2;
    this.most = Array(2 * this.size).fill(0);    //@ begin
    this.most.fill(width, this.size, this.size + rows);   //@ begin
    this.sum = this.most.slice();                //@ begin
    for (let node = this.size - 1; node > 0; node--) this.pull(node);   //@ begin
  }
  pull(node) {
    const a = this.most[2 * node], b = this.most[2 * node + 1];   //@ up
    this.most[node] = a > b ? a : b;             //@ up
    this.sum[node] = this.sum[2 * node] + this.sum[2 * node + 1];   //@ up
  }
  change(shelf, by) {
    let node = this.size + shelf;
    this.most[node] += by;
    this.sum[node] += by;
    while (node > 1) this.pull(node >>= 1);      //@ up
  }
  take(node, books) {                            // the first free places below it
    if (node >= this.size) {
      this.most[node] -= books;                  //@ take
      this.sum[node] -= books;                   //@ take
      return;
    }
    const left = Math.min(books, this.sum[2 * node]);   //@ take
    if (left > 0) this.take(2 * node, left);     //@ take
    if (left < books) this.take(2 * node + 1, books - left);   //@ take
    this.pull(node);
  }
  together(books, last) {
    if (this.most[1] < books) return [];         //@ none
    let node = 1;
    while (node < this.size) {                   //@ down
      node *= 2;                                 //@ down
      if (this.most[node] < books) node++;       //@ down
    }
    const shelf = node - this.size, place = this.width - this.most[node];
    if (shelf > last) return [];                 //@ behind
    this.change(shelf, -books);                  //@ put
    return [shelf, place];                       //@ put
  }
  spread(books, last) {
    if (this.sum[1] < books) return -1;          //@ few
    let node = 1, rest = books;
    while (node < this.size) {                   //@ count
      node *= 2;                                 //@ count
      if (this.sum[node] < rest) rest -= this.sum[node++];   //@ count
    }
    if (node - this.size > last) return -1;      //@ beyond
    this.take(1, books);                         //@ take
    return node - this.size;
  }
  clear(shelf) {
    const count = this.width - this.most[this.size + shelf];   //@ clear
    this.change(shelf, count);                   //@ clear
    return count;                                //@ clear
  }
}
` } }],
}
