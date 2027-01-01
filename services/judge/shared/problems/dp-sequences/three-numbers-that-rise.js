// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['greedy'],
  call: {
    name: 'canHang',
    takes: { trees: { type: 'int[]', label: 'Heights of the trees', min: 1, max: 1000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'bool',
  },
  examples: [
    { in: { trees: [7, 5, 9, 6, 2, 8] }, out: true, why: '5, 6 and 8 rise. The 9 and the 2 stand between them, and that does not matter.' },
    { in: { trees: [7, 4, 8, 3, 8, 1] }, out: false, why: '4 and 8 rise, but then comes only another 8, and equal heights do not rise.' },
    { in: { trees: [6, 9, 3, 4] }, out: false, why: '6, 9 rises and 3, 4 rises. No third tree is taller than the second one of a pair.' },
  ],
  cases: [
    { name: 'Only two trees', in: { trees: [3, 9] } },
    { name: 'All of the same height', in: { trees: [5, 5, 5, 5] } },
    { name: 'Lower and lower', in: { trees: [9, 7, 4, 2] } },
    { name: 'Three in a row', in: { trees: [1, 2, 3] } },
    { name: 'A lower start in the middle of it', in: { trees: [4, 6, 1, 7] } },
    { name: 'A lower start that leads nowhere', in: { trees: [5, 8, 1, 6] } },
    { name: 'Two of the three are equal', in: { trees: [3, 3, 6, 6] } },
    { name: 'The first tree is too tall', in: { trees: [9, 4, 6, 3, 8] } },
    { name: 'A step down between each two', in: { trees: [4, 9, 6, 7, 5] } },
    { name: 'Lowest and tallest', in: { trees: [1000000, 1, 500000, 1000000] } },
    { name: 'A single tree', in: { trees: [5] } },
  ],
  large: [1000, 100000],
  random: (r, n = null) => (n ? { trees: range(0, n).map((i) => (n - i) * 2 + r.int(1, 2)) } : { trees: r.ints(r.int(1, 8), 1, r.pick([5, 9, 20])) }),
  worst: (n) => ({ trees: range(0, n).map((i) => (i < n / 2 ? n / 2 - i + 1 : 2 * n - i)).map(Math.floor) }),
  approaches: [{ code: { js: `
function canHang(trees) {
  let low = Infinity, middle = Infinity;         //@ begin
  for (const tree of trees) {
    if (tree <= low) {
      low = tree;                                //@ low
    } else if (tree <= middle) {
      middle = tree;                             //@ middle
    } else {
      return true;                               //@ found
    }
  }
  return false;                                  //@ none
}
` } }],
}
