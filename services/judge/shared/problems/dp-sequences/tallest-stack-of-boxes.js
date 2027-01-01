// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['sorting'],
  call: {
    name: 'tallestStack',
    takes: { boxes: { type: 'int[][]', label: 'Three sides of each box', min: 1, max: 100000, least: 1, upTo: 2000, most: 6 } },
    gives: 'int',
    valid: ({ boxes }) => (boxes.every((b) => b.length === 3) ? undefined : 'Each box needs three sides.'),
  },
  examples: [
    { in: { boxes: [[9, 1, 3], [8, 4, 2], [3, 7, 2], [3, 4, 6], [6, 9, 3]] }, out: 24, why: 'With the longest side up, 2·3·7 goes onto 2·4·8, and that onto 3·6·9. 7 + 8 + 9 = 24. Two sides of 2 above each other are allowed.' },
    { in: { boxes: [[2, 3, 9], [4, 5, 6]] }, out: 9, why: 'The first box is the longer one and the second the thicker one, however you turn them. Neither can lie on the other, so the stack is a single box.' },
    { in: { boxes: [[5, 2, 2], [2, 5, 2]] }, out: 10, why: 'Turned the same way, the two boxes are equal. One can stand on the other.' },
  ],
  hidden: [
    { name: 'One box', in: { boxes: [[3, 9, 5]] }, breaks: 'Reading the third number as the height. The box can stand on its end, and then it is 9 high.', catches: ['Never turns a box'] },
    { name: 'Each has to be turned', in: { boxes: [[2, 9, 4], [10, 3, 5]] }, breaks: 'Stacking the boxes as they come. Only 2·4·9 on 3·5·10 fits.', catches: ['Never turns a box'] },
    { name: 'Three cubes of one size', in: { boxes: [[4, 4, 4], [4, 4, 4], [4, 4, 4]] }, breaks: 'Asking for a smaller box each time, or trying all six turns of a cube and stacking it on itself. The stack is 12 high.', catches: ['Wants each box to be smaller', 'Stacks a box on itself'] },
    { name: 'One box with two equal sides', in: { boxes: [[6, 6, 2]] }, breaks: 'Two of the six turns look the same here. Whoever does not notice that it is the same box gets a stack of two.', catches: ['Stacks a box on itself'] },
    { name: 'The same smallest side', in: { boxes: [[1, 5, 6], [1, 2, 3]] }, breaks: 'Sorting by the smallest side only. Both have a 1, so the small box comes second, and nobody asks any more whether it fits on the first.', catches: ['Sorts by the smallest side only'] },
    { name: 'Height counts as well', in: { boxes: [[3, 4, 9], [5, 6, 7]] }, breaks: 'Comparing the base only. 3·4 fits onto 5·6, but 9 is higher than 7. However you turn them, one side is too long.', catches: ['Compares the base only'] },
    { name: 'The longest box is thin', in: { boxes: [[1, 1, 9], [5, 5, 8], [4, 4, 7]] }, breaks: 'Beginning with the largest box and adding what fits. The thin one of 9 carries nothing, the other two make 15.', catches: ['Takes the next box that fits'] },
    { name: 'None fits onto another', in: { boxes: [[1, 9, 9], [2, 8, 8], [3, 7, 7], [4, 6, 6]] }, breaks: 'Comparing one side or two. Each box is thicker than the one before and shorter in both other directions.', catches: ['Stacks a box on itself'] },
    { name: 'Three hundred boxes', make: (r) => ({ boxes: range(0, 300).map(() => r.ints(3, 1, 12)) }), breaks: 'Small mistakes with equal sides. Each length from 1 to 12 comes 75 times here on average.', catches: ['Wants each box to be smaller', 'Sorts by the smallest side only', 'Takes the next box that fits', 'Compares the base only'] },
    { name: 'Largest size, by chance', size: 2000, make: 'random', breaks: 'Comparing all six turns of every box with all others in a slow language. That makes 72 million pairs.', catches: ['every-turn: python'] },
    { name: 'Largest size, all fit', size: 2000, make: (r, n) => ({ boxes: r.shuffle(range(0, n).map((i) => r.shuffle([3 * i + 1, 3 * i + 2, 3 * i + 3]))) }), want: ({ boxes }) => boxes.reduce((s, b) => s + Math.max(...b), 0), breaks: 'Following every possible stack on its own. Any choice of boxes is one here, so there are more than can ever be counted.', catches: ['every-turn: python', 'Never turns a box'] },
    { name: 'Highest stack of all', size: 2000, make: (r, n) => ({ boxes: range(0, n).map(() => [100000, 100000, 100000]) }), want: ({ boxes }) => boxes.length * 100000, breaks: 'Asking for a smaller box each time. All 2,000 cubes are equal, and each can carry the next.', catches: ['every-turn: python', 'Wants each box to be smaller'] },
  ],
  random: (r, n = null) => ({ boxes: range(0, n ?? r.int(1, 5)).map(() => r.ints(3, 1, n ? 100000 : 6)) }),
  worst: (n) => ({ boxes: range(0, n).map((i) => [3 * i + 3, 3 * i + 1, 3 * i + 2]) }),
  approaches: [{ code: { js: `
function tallestStack(boxes) {
  const sorted = boxes.map((box) => [...box].sort((a, b) => a - b));  //@ turn
  sorted.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);  //@ order
  const stacks = [];
  let tallest = 0;
  for (const [, deep, high] of sorted) {
    let above = 0;
    for (let i = 0; i < stacks.length; i++) {
      if (sorted[i][1] <= deep && sorted[i][2] <= high) {
        above = Math.max(above, stacks[i]);            //@ fit
      }
    }
    stacks.push(above + high);                         //@ stand
    tallest = Math.max(tallest, above + high);
  }
  return tallest;                                      //@ end
}
` } }],
}
