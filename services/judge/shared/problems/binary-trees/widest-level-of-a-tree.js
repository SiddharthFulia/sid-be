// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
function rowsOf(cells) {
  const kids = kidsOf(cells), rows = []
  let row = cells.length ? [[0, 0]] : []
  while (row.length) {
    const first = row[0][1]
    row = row.map(([i, hook]) => [i, hook - first])
    rows.push(row)
    row = row.flatMap(([i, hook]) => kids[i].map((k, side) => [k, 2 * hook + side])).filter(([k]) => k !== null)
  }
  return rows
}
const widthOf = (row) => row.at(-1)[1] + 1
const widest = (cells) => Math.max(...rowsOf(cells).map(widthOf))
function grow(n, start, pick) {
  const cells = [1], waiting = [start]
  let made = 1
  for (let i = 0; made < n; i++) for (const state of pick(waiting[i])) {
    if (state === null || made === n) { cells.push(null); continue }
    waiting.push(state)
    cells.push(made++ % 1000 + 1)
  }
  while (cells.at(-1) === null) cells.pop()
  return cells
}
const FAR = (999999).toString(2)
const again = (n) => grow(n, [0, 'left'], ([row, side]) => {
  if (!row) return [[1, 'left'], [1, 'right']]
  if (side === 'left') return [row < FAR.length ? [row + 1, 'left'] : [0, 'left'], null]
  if (row === FAR.length) return [null, null]
  return FAR[row] === '1' ? [null, [row + 1, 'right']] : [[row + 1, 'right'], null]
})
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'longestRail',
    takes: { root: { type: 'tree', label: 'Pictures, level by level', min: 1, max: 1000, least: 1, upTo: 50000, most: 11 } },
    gives: 'int',
    valid: ({ root }) => (root[0] === null || widest(root) <= 1000000 ? undefined : 'A rail may cover at most 1,000,000 hooks.'),
  },
  examples: [
    { in: { root: [8, 6, 4, 1, null, null, 2, null, 7, 5, null, null, null, 3, 9] }, out: 6, why: 'In the fourth row only 7 and 5 hang. Between them are four empty hooks: two below the empty hook beside the 1, two below the one beside the 2. So this rail covers 6.' },
    { in: { root: [4, 2, 6, 1, 3, 5, 7] }, out: 4, why: 'All hooks are taken. The last row is the longest, with four pictures side by side.' },
    { in: { root: [9, 4, null, null, 7, 2] }, out: 1, why: 'Each row has a single picture, so each rail covers one hook. Empty hooks beside it do not count.' },
  ],
  hidden: [
    { name: 'One picture', in: { root: [7] }, breaks: 'Code that measures from one picture to another one. Here a single one hangs on the wall, and its rail covers 1 hook.' },
    { name: 'An empty hook in between', in: { root: [6, 2, 9, null, 5, null, 3] }, breaks: 'Counting the pictures of a row. The last row has only two, but an empty hook lies between them, and that makes 3.', catches: ['Counts the pictures of a row'] },
    { name: 'Nothing hangs in the middle', in: { root: [3, 8, 5, null, 1, null, 9, 7, null, 4] }, breaks: 'Noting empty hooks only below pictures. Three empty hooks lie between 7 and 4, and two of them hang below an empty one and get lost.', catches: ['Loses the hooks below empty hooks', 'Counts the pictures of a row'] },
    { name: 'Broad above, narrow below', in: { root: [1, 2, 3, 4, 5, 6, 7, null, null, 8] }, breaks: 'Measuring the last row only. It holds a single picture here, the row above it has four.', catches: ['Measures the last row only'] },
    { name: 'One below the other, to and fro', in: { root: [1, null, 2, 3, null, null, 4, 5] }, breaks: 'Counting all hooks of a row, 16 in the last one. Each row has one picture here, so no rail is longer than 1.', catches: ['Counts all hooks of a row'] },
    { name: 'Smallest and largest number', in: { root: [1, 1000, 1, null, 1, 1000] }, breaks: 'Taking the numbers on the pictures for places. They are 1 and 1,000 here and say nothing about the hooks.' },
    { name: 'A long way to the right', in: { root: [1, ...range(2, 61).flatMap((v) => [null, v]), 61, 62] }, breaks: 'Hook numbers that go on growing. After 59 steps to the right they have 18 digits, and the two last ones cannot be told apart any more.', catches: ['Never begins to count anew'] },
    { name: 'A long way, then a broad row', in: { root: [1, ...range(2, 71).flatMap((v) => [v % 3 ? v : null, v % 3 ? null : v]), 71, 72, 73, null, null, 74] }, breaks: 'Counting all hooks from the left edge of the wall. After 69 rows their numbers are far beyond 64 bits. The rail below them covers 4.', catches: ['Never begins to count anew'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Counting pictures instead of hooks, and hooks that are never counted anew. The rows are thousands of hooks long, with gaps of every kind.', catches: ['Counts the pictures of a row'] },
    { name: 'Largest size, 50,000 rows', size: 50000, make: (r, n) => ({ root: grow(n, 0, (row) => (row * 7 % 5 < 2 ? [null, row + 1] : [row + 1, null])) }), want: () => 1, breaks: 'A recursion that goes down picture by picture. 50,000 open calls are more than the stack holds.', catches: ['Counts all hooks of a row'] },
    { name: 'Largest size, far apart again and again', size: 50000, make: (r, n) => ({ root: again(n) }), want: () => 1000000, breaks: 'Writing down every empty hook. More than 1,200 times two pictures move apart until a million hooks lie between them.', catches: ['rows-with-gaps', 'Counts the pictures of a row'] },
  ],
  random(r, n = r.int(1, 11)) {
    if (n < 12) return { root: r.tree(n, 1, 99) }
    const first = []
    return { root: grow(n, [0, 0], ([row, hook]) => {
      first[row] ??= hook
      const here = 2 * (hook - first[row])
      let pair = [0, 1].map((side) => (r.chance(0.66) && here + side < 6000 ? [row + 1, here + side] : null))
      if (hook === first[row] && !pair[0] && !pair[1]) pair = [[row + 1, here], null]
      return pair
    }) }
  },
  worst: (n) => ({ root: grow(n, 0, () => [0, 0]) }),
  approaches: [{ code: { js: `
function longestRail(root) {
  let row = [root], hooks = [0], longest = 0;              //@ begin
  while (row.length > 0) {
    const last = hooks[hooks.length - 1];                  //@ measure
    if (last + 1 > longest) longest = last + 1;            //@ measure longer
    const below = [], next = [];
    row.forEach((picture, i) => {
      if (picture.left) {
        below.push(picture.left);                          //@ below
        next.push(2 * hooks[i]);                           //@ below
      }
      if (picture.right) {
        below.push(picture.right);                         //@ below
        next.push(2 * hooks[i] + 1);                       //@ below
      }
    });
    const first = next[0];                                 //@ anew
    hooks = next.map((hook) => hook - first);              //@ anew
    row = below;
  }
  return longest;                                          //@ end
}
` } }],
}
