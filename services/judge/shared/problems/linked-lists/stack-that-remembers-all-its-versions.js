// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['stacks-and-queues', 'design'],
  call: {
    kind: 'class',
    name: 'Towers',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 12 } },
    does: {
      put: { takes: { tower: 'int', colour: 'int' }, gives: 'int' },
      takeOff: { takes: { tower: 'int' }, gives: 'int' },
      fromTop: { takes: { tower: 'int', k: 'int' }, gives: 'int' },
    },
    valid({ calls }) {
      let towers = 1
      for (const [verb, tower, x] of calls) {
        if (tower >= towers) return `There is no tower ${tower} yet when it is named.`
        if (verb === 'fromTop' && x < 1) return 'k counts from 1, the top block.'
        if (verb !== 'fromTop') towers++
      }
    },
  },
  examples: [
    { in: { calls: [['put', 0, 5], ['put', 1, 8], ['put', 2, 3], ['put', 3, 9], ['put', 4, 6], ['takeOff', 3], ['put', 6, 7], ['fromTop', 5, 4], ['fromTop', 7, 3], ['fromTop', 3, 1], ['fromTop', 6, 3]] }, out: [1, 2, 3, 4, 5, 6, 7, 8, 5, 3, -1], why: 'From the ground up, tower 5 is 5, 8, 3, 9, 6, and its fourth block from the top is the 8. Tower 7 is 5, 8, 7. Tower 3 still has its 3 on top. Tower 6 has only two blocks.' },
    { in: { calls: [['takeOff', 0], ['put', 1, 4], ['fromTop', 2, 1], ['takeOff', 2], ['fromTop', 3, 1]] }, out: [1, 2, 4, 3, -1], why: 'Without a block there is nothing to take off, and still a new empty tower comes into the album.' },
  ],
  hidden: [
    { name: 'The empty tower', in: { calls: [['fromTop', 0, 1]] }, breaks: 'Reading a top block that is not there. Nothing was ever built, and the answer is -1.' },
    { name: 'Nothing to take off', in: { calls: [['takeOff', 0], ['takeOff', 1], ['put', 1, 7], ['fromTop', 3, 1], ['fromTop', 2, 1]] }, breaks: 'Leaving out the number of a tower that is empty. The copy of an empty tower counts, so the 7 lies on tower 3.', catches: ['Gives no number to an empty copy'] },
    { name: 'The old tower is asked', in: { calls: [['put', 0, 5], ['put', 1, 6], ['takeOff', 2], ['fromTop', 2, 1], ['fromTop', 1, 1], ['fromTop', 3, 1]] }, breaks: 'Changing the tower that a call names. Tower 2 keeps its 6, although a copy without it was made.', catches: ['Changes the old tower as well'] },
    { name: 'Two on the same one', in: { calls: [['put', 0, 1], ['put', 1, 2], ['put', 1, 3], ['fromTop', 2, 1], ['fromTop', 3, 1], ['fromTop', 3, 2], ['fromTop', 3, 3]] }, breaks: 'Going on from the newest tower. Both the 2 and the 3 lie directly on the 1, and tower 3 has two blocks.', catches: ['Goes on from the newest tower', 'Changes the old tower as well'] },
    { name: 'The lowest block and one more', in: { calls: [['put', 0, 4], ['put', 1, 9], ['fromTop', 2, 2], ['fromTop', 2, 3], ['fromTop', 2, 1000000000]] }, breaks: 'Stopping at the ground without noticing. The second block is the lowest, and the third one does not exist.', catches: ['Stops at the lowest block', 'Counts k from 0'] },
    { name: 'Eight blocks, colours 0 and up', in: { calls: [['put', 0, 0], ...range(1, 8).map((i) => ['put', i, i * 125000000]), ['fromTop', 8, 8], ['fromTop', 8, 2], ['fromTop', 8, 5], ['fromTop', 7, 7]] }, breaks: 'Taking a colour 0 for “no block”. It lies at the very bottom and is asked for twice.', catches: ['Counts from the ground', 'Counts k from 0'] },
    { name: 'Largest colour', in: { calls: [['put', 0, 1000000000], ['put', 1, 3], ['takeOff', 2], ['fromTop', 3, 1], ['fromTop', 2, 2]] }, breaks: 'Counting from the ground or from 0. Both questions are for the lowest block, once as the first and once as the second.', catches: ['Counts from the ground', 'Counts k from 0'] },
    { name: 'Largest size, one tall tower', size: 100000, make: 'worst', breaks: 'Walking down block by block. The tower has 50,000 blocks, and the lowest is asked for again and again: 2.5 billion steps.', catches: ['walk-down'] },
    { name: 'Largest size, many on one tower', size: 100000, make(r, n) {
      const tall = Math.floor(n / 3)
      return { calls: range(0, n).map((i) => (i < tall ? ['put', i, r.int(0, 1000000000)] : i % 2 ? ['put', tall, i] : ['fromTop', r.int(tall, tall + ((i - tall) >> 1)), r.int(Math.max(1, tall >> 1), tall)])) }
    }, breaks: 'Copying the tower. 33,000 times a block is put on the same tower of 33,333 blocks: a billion blocks to copy.', catches: ['walk-down', 'Changes the old tower as well', 'Goes on from the newest tower'] },
    { name: 'Largest size, up and down', size: 100000, make(r, n) {
      let towers = 1, height = 0
      return { calls: range(0, n).map((i) => {
        if (i % 3 === 2) return ['fromTop', towers - 1, r.int(1, height + 1)]
        const down = height > 0 && r.chance(i % 2000 < 1000 ? 0.15 : 0.85)
        height += down ? -1 : 1
        return down ? ['takeOff', towers++ - 1] : ['put', towers++ - 1, r.int(0, 1000000000)]
      }) }
    }, breaks: 'Jumps that are not set anew after a block was taken off. The next block lies on an old one, and its way down is that of the old one.', catches: ['Counts from the ground', 'Stops at the lowest block'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Going on from the newest tower, or changing an old one: every call names one of thousands of earlier towers.', catches: ['Changes the old tower as well', 'Goes on from the newest tower', 'Counts from the ground', 'Gives no number to an empty copy'] },
  ],
  random(r, n = r.int(5, 12)) {
    const small = n <= 12, heights = [0]
    return { calls: r.list(n, () => {
      const old = r.chance(small ? 0.5 : 0.8) ? r.int(Math.max(0, heights.length - 4), heights.length - 1) : r.int(0, heights.length - 1), dice = r.int(1, 100)
      if (dice <= 40 && heights.length > 1) return ['fromTop', old, r.int(1, heights[old] + 1)]
      if (dice <= 52) { heights.push(Math.max(0, heights[old] - 1)); return ['takeOff', old] }
      heights.push(heights[old] + 1)
      return ['put', old, small ? r.int(1, 9) : r.int(0, 1000000000)]
    }) }
  },
  worst: (n) => ({ calls: range(0, n).map((i) => (i < n >> 1 ? ['put', i, 3 * i + 1] : ['fromTop', n >> 1, n >> 1])) }),
  approaches: [{ code: { js: `
class Towers {
  constructor() {
    this.tops = [0];                                   //@ begin
    this.colour = [-1];                                //@ begin
    this.height = [0];                                 //@ begin
    this.below = [0];                                  //@ begin
    this.far = [0];                                    //@ begin
  }
  put(tower, colour) {
    const height = this.height, under = this.tops[tower];   //@ put
    const middle = this.far[under], end = this.far[middle]; //@ put
    if (height[under] - height[middle] === height[middle] - height[end]) {
      this.far.push(end);                              //@ join
    } else {
      this.far.push(under);                            //@ near
    }
    this.tops.push(this.colour.length);                //@ put
    this.below.push(under);                            //@ put
    height.push(height[under] + 1);                    //@ put
    this.colour.push(colour);                          //@ put
    return this.tops.length - 1;                       //@ put
  }
  takeOff(tower) {
    this.tops.push(this.below[this.tops[tower]]);      //@ take
    return this.tops.length - 1;                       //@ take
  }
  fromTop(tower, k) {
    let block = this.tops[tower];
    const want = this.height[block] - k + 1;
    if (want < 1) return -1;                           //@ short
    while (this.height[block] > want) {
      if (this.height[this.far[block]] >= want) {
        block = this.far[block];                       //@ leap
      } else {
        block = this.below[block];                     //@ step
      }
    }
    return this.colour[block];                         //@ answer
  }
}
` } }],
}
