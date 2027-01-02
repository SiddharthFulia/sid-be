// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const BILLION = 1000000000
const SIZE = 200000
const wide = (r, n) => r.ints(n, 1, BILLION)
export default {
  level: 'medium',
  sections: ['greedy'],
  call: {
    name: 'fewestRectangles',
    takes: {
      widths: { type: 'int[]', label: 'Widths of the bars', min: 1, max: BILLION, least: 1, upTo: SIZE, most: 8 },
      heights: { type: 'int[]', label: 'Heights of the bars', min: 0, max: BILLION, least: 1, upTo: SIZE, most: 8 },
    },
    gives: 'int',
    valid: ({ widths, heights }) => (widths.length === heights.length ? undefined : 'Every bar has a width and a height, so both lists need the same length.'),
  },
  examples: [
    { in: { widths: [1, 2, 1, 1, 2, 1, 2], heights: [3, 5, 3, 1, 3, 4, 4] }, out: 5, why: 'One rectangle of height 3 covers the first three bars, and one of height 5 the rest of the second. One of height 1 runs across everything. On the right one of height 3 and one of height 4 are needed.' },
    { in: { widths: [4, 1, 4], heights: [6, 0, 6] }, out: 2, why: 'Between the two bars the window has to stay free, so one piece can\'t cover both.' },
    { in: { widths: [3, 2], heights: [7, 2] }, out: 2, why: 'One rectangle for the first bar, one for the second. The second one may run across both.' },
  ],
  hidden: [
    { name: 'A free window', in: { widths: [5], heights: [0] }, breaks: 'Counting a bar of height 0. There is nothing to cover, so no foil is needed.', catches: ['Cuts a piece for free places'] },
    { name: 'Two free places', in: { widths: [1, 1, 2, 1, 1], heights: [4, 0, 4, 0, 4] }, breaks: 'Jumping over the free places. The three bars have the same height, but a piece across would cover the window in between.', catches: ['Jumps over free places', 'Counts each height once', 'Cuts a piece for free places'] },
    { name: 'One wide, one narrow', in: { widths: [1, 9, 3], heights: [6, 6, 6] }, breaks: 'Treating bars of other widths as different. Three bars of the same height side by side are one single rectangle.', catches: ['Shares only between equal widths'] },
    { name: 'Stairs going down', in: { widths: [1, 1, 1, 1], heights: [8, 6, 5, 2] }, breaks: 'Counting only where the chart goes up. Each of these four heights needs a piece of its own.', catches: ['Counts the steps up'] },
    { name: 'A valley between equals', in: { widths: [2, 1, 1, 1, 2], heights: [5, 7, 2, 7, 5] }, breaks: 'Saving a piece for every height that was there before. Between the two 5 and between the two 7 lies a bar of height 2.', catches: ['Counts each height once'] },
    { name: 'Towers between equals', in: { widths: [1, 1, 1, 1, 1], heights: [2, 6, 2, 7, 2] }, breaks: 'Comparing a bar only with the one next to it. The three bars of height 2 share one piece that runs behind the towers.', catches: ['Looks only at the next bar'] },
    { name: 'Largest size, by chance', size: SIZE, make: 'random', breaks: 'Each of the small slips. With only a few different heights, equal ones with and without a valley in between are everywhere.', catches: ['Counts each height once', 'Looks only at the next bar', 'Counts the steps up', 'Shares only between equal widths', 'Cuts a piece for free places', 'Jumps over free places'] },
    { name: 'Largest size, stairs going up', size: SIZE, make: 'worst', want: ({ heights }) => heights.length, breaks: 'Searching the lowest bar of what is left again and again. Only one bar is finished each time, and there are 200,000.', catches: ['peel-from-the-ground'] },
    { name: 'Largest size, every second one a tower', size: SIZE, make: (r, n) => ({ widths: wide(r, n), heights: range(0, n).map((i) => (i % 2 ? BILLION : 1)) }), want: ({ heights }) => 1 + (heights.length >> 1), breaks: 'Looking only at the bar next door. All the low bars share one piece, and each tower of a billion needs its own.', catches: ['Looks only at the next bar', 'Counts each height once'] },
    { name: 'Largest size, up and down again', size: SIZE, make: (r, n) => ({ widths: wide(r, n), heights: range(0, n).map((i) => 1 + Math.min(i, n - 1 - i)) }), want: ({ heights }) => (heights.length + 1) >> 1, breaks: 'Walking over the chart for every pair of equal heights. Here every bar has a partner on the other side of the mountain.', catches: ['peel-from-the-ground', 'Looks only at the next bar'] },
  ],
  random(r, n = r.int(1, 8)) {
    return { widths: n > 8 ? wide(r, n) : r.ints(n, 1, 3), heights: n > 8 ? r.ints(n, 0, 6) : r.ints(n, r.pick([0, 1]), r.pick([2, 4, 6])) }
  },
  worst: (n) => ({ widths: Array(n).fill(BILLION), heights: range(1, n + 1) }),
  approaches: [{ code: { js: `
function fewestRectangles(widths, heights) {
  const stack = [];                                    //@ begin
  let count = 0;                                       //@ begin
  for (const height of heights) {
    while (stack.length && stack.at(-1) > height) {    //@ off
      stack.pop();                                     //@ off
    }
    if (height > 0 && (!stack.length || stack.at(-1) < height)) {
      count++;                                         //@ new
      stack.push(height);                              //@ new
    }
  }
  return count;                                        //@ end
}
` } }],
}
