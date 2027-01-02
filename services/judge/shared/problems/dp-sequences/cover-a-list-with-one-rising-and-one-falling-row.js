// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const fits = (who, numbers) => {
  let up = -Infinity, down = Infinity
  return typeof who === 'string' && who.length === numbers.length && numbers.every((x, i) => {
    if (who[i] === 'r' && x > up) { up = x; return true }
    if (who[i] === 'f' && x < down) { down = x; return true }
    return false
  })
}
const mixed = (r, n, span) => {
  let up = -span, down = span
  const turn = n >> 1, out = []
  for (let i = 0; i < n; i++) {
    const gap = down - up, left = Math.max(1, turn - i), small = Math.max(1, Math.floor(gap / left / 2))
    if (i < turn && gap > 2 * left + 2) {
      const jump = r.chance(6 / turn) ? Math.floor(gap / 3) : r.int(1, small)
      if (r.chance(0.5)) out.push(up += jump); else out.push(down -= jump)
    } else {
      const room = Math.max(1, Math.floor(span / n))
      if (r.chance(0.5)) out.push(up = Math.max(up, down) + r.int(1, room)); else out.push(down = Math.min(up, down) - r.int(1, room))
    }
  }
  return out
}
export default {
  level: 'very hard',
  sections: ['greedy'],
  call: {
    name: 'whoWrote',
    takes: { numbers: { type: 'int[]', label: 'Numbers on the board', min: -1000000000, max: 1000000000, least: 1, upTo: 200000, most: 7 } },
    gives: 'string',
  },
  same: (got, want, { numbers }) => (got === '' ? want === '' : fits(got, numbers)),
  examples: [
    { in: { numbers: [4, 9, 6, 7, 3, 8, 1] }, out: 'rfrrfrf', why: '4, 6, 7, 8 rise and 9, 3, 1 fall. The 6 could also belong to the falling child, as in “rffrfrf”. Both texts are right.' },
    { in: { numbers: [3, 8, 8, 5, 9] }, out: 'rrffr', why: 'Nobody writes the same number twice, so each child wrote one 8. Then 3, 8, 9 rise and 8, 5 fall.' },
    { in: { numbers: [5, 2, 9, 6] }, out: '', why: 'The rising child can’t have both 5 and 2, and not both 9 and 6. So the falling one wrote a number of each pair, but the later one is larger.' },
  ],
  hidden: [
    { name: 'One number', in: { numbers: [-8] }, breaks: 'Wanting a number from each child. Here r and f are both right, and an empty text is not.' },
    { name: 'The same number twice', in: { numbers: [6, 6] }, breaks: 'Giving up at equal numbers. One belongs to each child.', catches: ['Gives up at equal numbers'] },
    { name: 'The same number three times', in: { numbers: [2, 7, 7, 7] }, breaks: 'Letting a row stay at the same number. The two children can take two of the 7s, and nobody is left for the third.', catches: ['Lets a row stand still'] },
    { name: 'A large number first', in: { numbers: [1, 20, 5, 12, 15] }, breaks: 'Giving each number to the rising child as long as it fits. After 1, 20 the 5 has to fall, and the 12 finds no place.', catches: ['Rises whenever it can'] },
    { name: 'Near, but the wrong row', in: { numbers: [0, 30, 20, 25, 22] }, breaks: 'Giving each number to the child whose last one is nearer. The 20 is nearer to the 30, but if it falls, the 25 has to rise, and the 22 fits nobody.', catches: ['Goes to the nearer row'] },
    { name: 'Two ways to the same child', in: { numbers: [40, 15, 50, 22] }, breaks: 'Keeping any way that works. The 50 can rise behind a 15 that rose or one that fell. Only the first leaves the 40 as the end of the falling row, and the 22 needs it.', catches: ['Keeps the first choice that works'] },
    { name: 'The same number a little later', in: { numbers: [4, 9, 4, 7] }, breaks: 'Comparing only neighbours for equal numbers. The first 4 rises, so the second one has to fall behind the 9.', catches: ['Lets a row stand still', 'Gives up at equal numbers'] },
    { name: 'Two falls, one above the other', in: { numbers: [10, 4, 30, 21, 2] }, breaks: 'Not noticing that it is impossible. 10 and 4 need the falling child, and so do 30 and 21.' },
    { name: 'Two rises, one below the other', in: { numbers: [50, 80, 11, 17, 90] }, breaks: 'The same the other way round. Of 50, 80 one has to rise, and of 11, 17 as well.' },
    { name: 'Largest size, only rising', size: 200000, make: (r, n) => ({ numbers: range(0, n).map((i) => 5 * i - 400000) }), breaks: 'Calling a function inside a function for each number. That goes 200,000 calls deep.' },
    { name: 'Largest size, only falling', size: 200000, make: (r, n) => ({ numbers: range(0, n).map((i) => 1000000000 - 7 * i) }), breaks: 'Forgetting that the other child may have written nothing.' },
    { name: 'Largest size, two rows that meet', size: 200000, make: (r, n) => ({ numbers: range(0, n).map((i) => (i % 2 ? 1000000 - i : i)) }), breaks: 'Rising whenever it is possible. The very first wide jump closes the rising row for all that follows.', catches: ['Rises whenever it can'] },
    { name: 'Largest size, rows that pass each other', size: 200000, make: 'random', breaks: 'Keeping only whether a choice works. How much room it leaves for the other row matters as well.', catches: ['Rises whenever it can'] },
    { name: 'Largest size, wrong at the very end', size: 200000, make: 'worst', breaks: 'Going back and trying again. Each number could be the only one of the rising child, and every try fails only at the last number.', catches: ['try-both', 'Lets a row stand still'] },
    { name: 'Largest size, equal at the very end', size: 200000, make: (r, n) => ({ numbers: [...range(0, n - 3).map((i) => 3 * i - 1000000000), 1000000000, 1000000000, 1000000000] }), want: () => '', breaks: 'The same with a rising board. Here each number could be the only falling one.', catches: ['try-both', 'Lets a row stand still'] },
  ],
  random: (r, n = null) => {
    if (n) return { numbers: mixed(r, n, 1000000000) }
    const size = r.int(3, 7)
    return { numbers: r.chance(0.6) ? mixed(r, size, 12) : r.ints(size, 0, 9) }
  },
  worst: (n) => ({ numbers: [...range(0, Math.max(0, n - 3)).map((i) => 1000000 - 2 * i), ...Array(Math.min(3, n)).fill(-5)] }),
  approaches: [{ code: { js: `
function whoWrote(numbers) {
  let up = -Infinity, down = Infinity;                 //@ begin
  const way = [];
  for (let i = 0; i < numbers.length; i++) {
    const x = numbers[i];
    if (x <= up && x >= down) return '';               //@ none
    const largerNext = i + 1 < numbers.length && numbers[i + 1] > x;  //@ ask
    if (x > up && (x >= down || largerNext)) {         //@ ask
      up = x;                                          //@ rise
      way.push('r');                                   //@ rise
    } else {
      down = x;                                        //@ fall
      way.push('f');                                   //@ fall
    }
  }
  return way.join('');                                 //@ end
}
` } }],
}
