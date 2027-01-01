// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const kidsOf = (cells) => {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (let side = 0; side < 2; side++, at++) if (at < cells.length && cells[at] !== null) kids[i][side] = at })
  return kids
}
const treeFrom = (sorted, top) => {
  const out = [], waiting = [[0, sorted.length - 1]]
  for (const [lo, hi] of waiting) {
    if (lo > hi) { out.push(null); continue }
    const middle = top(lo, hi)
    out.push(sorted[middle])
    waiting.push([lo, middle - 1], [middle + 1, hi])
  }
  while (out.at(-1) === null) out.pop()
  return out
}
const inOrder = (cells, kids = kidsOf(cells)) => {
  const waiting = [], out = []
  for (let i = cells.length ? 0 : null; i !== null || waiting.length;) {
    while (i !== null) { waiting.push(i); i = kids[i][0] }
    i = waiting.pop()
    out.push(i)
    i = kids[i][1]
  }
  return out
}
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const rising = (r, n, most) => r.list(n, () => r.int(1, most)).sort((a, b) => a - b)
const middle = (lo, hi) => (lo + hi) >> 1
export default {
  level: 'easy',
  sections: ['two-pointers', 'hashing'],
  call: {
    name: 'twoBoards',
    takes: {
      root: { type: 'tree', label: 'Boards, level by level', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 10 },
      goal: { type: 'int', label: 'Length of both together', min: 2, max: 2000000000, most: 9999 },
    },
    gives: 'int[]',
    valid({ root }) {
      const order = inOrder(root), odd = order.findIndex((i, n) => n && root[i] < root[order[n - 1]])
      return odd < 0 ? undefined : `${root[order[odd]]} is in the wrong place: a shorter board belongs on the left, a longer one on the right.`
    },
  },
  examples: [
    { in: { root: [30, 15, 70, 10, null, 40, 80, null, null, null, 55], goal: 85 }, out: [30, 55], why: 'Both 15 + 70 and 30 + 55 make 85. The second pair differs by 25 only, the first one by 55.' },
    { in: { root: [24, 12, 50, 12], goal: 24 }, out: [12, 12], why: 'There are two boards of 12. The board of 24 alone is no pair.' },
    { in: { root: [20, 9, 33], goal: 40 }, out: [], why: '20 + 20 would fit, but there is only one board of 20. 9 + 33 is 42.' },
  ],
  hidden: [
    { name: 'A single board', in: { root: [1], goal: 2 }, breaks: 'Gluing a board to itself. 1 + 1 makes 2, but there is only one board.', catches: ['Takes the same board twice'] },
    { name: 'Half of the goal, but only one', in: { root: [30, 10, 50], goal: 60 }, breaks: 'Taking the 30 twice. Only 10 + 50 works, although that pair is less even.', catches: ['Takes the same board twice', 'Searches the partner only below'] },
    { name: 'Half of the goal, and two of them', in: { root: [30, 30, 50, 10], goal: 60 }, breaks: 'Storing each length only once. There are two boards of 30, and they are more even than 10 + 50.', catches: ['Keeps each length only once'] },
    { name: 'Partners in different branches', in: { root: [500, 200, 900], goal: 1100 }, breaks: 'Looking for the partner of a board only below it. 200 and 900 hang side by side.', catches: ['Searches the partner only below'] },
    { name: 'The longer one is met first', in: { root: [60, 25], goal: 85 }, breaks: 'Returning the two in the order in which they are found. The shorter board comes first in the answer.', catches: ['Returns them in the order of finding'] },
    { name: 'Three pairs fit', in: { root: [40, 20, 60, 10, 30, 50], goal: 70 }, breaks: 'Stopping at the first pair, or keeping it. 10 + 60 and 20 + 50 fit, but 30 + 40 is the most even.', catches: ['Stops at the first pair'] },
    { name: 'The longest that is possible', in: { root: [1000000000, 1000000000, null, 3], goal: 2000000000 }, breaks: 'Storing each length only once. Both boards are 1,000,000,000 long, and only together they reach the goal.', catches: ['Keeps each length only once'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying every pair. With 200,000 boards that is 20 billion of them.', catches: ['every-pair'] },
    { name: 'Largest size, no pair fits', size: 200000, make: 'worst', want: () => [], breaks: 'Trying every pair, or a recursion down the single branch to the left. All lengths are even and the goal is odd.', catches: ['every-pair'] },
    { name: 'Largest size, pairs without end', size: 200000, make: (r, n) => ({ root: treeFrom(range(1, n + 1), (lo) => lo), goal: n + 1 }), want: ({ goal }) => [goal >> 1, goal - (goal >> 1)], breaks: 'Keeping the first pair. All boards find a partner, and the most even pair is met last, in the very middle.', catches: ['every-pair', 'Stops at the first pair'] },
    { name: 'Largest size, all alike', size: 200000, make: (r, n) => ({ root: treeFrom(Array(n).fill(7), middle), goal: 14 }), want: () => [7, 7], breaks: 'Storing each length only once. There are 200,000 boards of 7, and two of them make 14.', catches: ['every-pair', 'Keeps each length only once'] },
  ],
  random(r, n = r.int(1, 9)) {
    const most = n > 20 ? 1000000000 : r.pick([8, 15, 40]), sorted = rising(r, n, most)
    const goal = r.chance(0.8) ? r.pick(sorted) + r.pick(sorted) : r.int(2, 2 * most)
    return { root: treeFrom(sorted, r.int), goal }
  },
  worst: (n) => ({ root: treeFrom(range(1, n + 1).map((i) => 2 * i), (lo, hi) => hi), goal: 2 * n + 1 }),
  approaches: [{ code: { js: `
function openWay(pile, board, left) {
  while (board) {
    pile.push(board);
    board = left ? board.left : board.right;
  }
}

function twoBoards(root, goal) {
  const shorts = [], longs = [];
  let pair = [];
  openWay(shorts, root, true);                     //@ begin
  openWay(longs, root, false);                     //@ begin
  while (shorts[shorts.length - 1] !== longs[longs.length - 1]) {
    const low = shorts[shorts.length - 1], high = longs[longs.length - 1];
    const total = low.value + high.value;          //@ total
    if (total === goal) pair = [low.value, high.value];   //@ fit
    if (total <= goal) {
      shorts.pop();                                //@ longer
      openWay(shorts, low.right, true);            //@ longer
    } else {
      longs.pop();                                 //@ shorter
      openWay(longs, high.left, false);            //@ shorter
    }
  }
  return pair;                                     //@ done
}
` } }],
}
