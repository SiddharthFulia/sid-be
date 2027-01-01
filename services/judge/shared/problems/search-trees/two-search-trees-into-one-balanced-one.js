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
const middleOf = (lo, hi) => (lo + hi) >> 1
const misplaced = (cells) => {
  const order = inOrder(cells), odd = order.findIndex((i, n) => n && cells[i] < cells[order[n - 1]])
  return odd < 0 ? null : cells[order[odd]]
}
export default {
  level: 'medium',
  sections: ['linked-lists', 'two-pointers'],
  call: {
    name: 'joinBands',
    takes: {
      ours: { type: 'tree', label: 'Our pieces, level by level', min: 1, max: 100000, least: 0, upTo: 100000, most: 7 },
      theirs: { type: 'tree', label: 'Their pieces, level by level', min: 1, max: 100000, least: 0, upTo: 100000, most: 7 },
    },
    gives: 'tree',
    valid({ ours, theirs }) {
      const odd = misplaced(ours) ?? misplaced(theirs)
      return odd === null ? undefined : `${odd} is in the wrong place: a shorter piece belongs on the left, a longer one on the right.`
    },
  },
  examples: [
    { in: { ours: [210, 150, 300, null, 180], theirs: [240, 150] }, out: [180, 150, 240, null, 150, 210, 300], why: 'By length these are 150, 150, 180, 210, 240 and 300. Of six pieces the left middle one is 180.' },
    { in: { ours: [], theirs: [95, 60, null, 45] }, out: [60, 45, 95], why: 'We have nothing, but the other tree is one long branch. Its middle piece goes on top.' },
    { in: { ours: [75], theirs: [75] }, out: [75, null, 75], why: 'Both pieces stay. The left one of the two is on top, so the other one hangs on its right.' },
  ],
  hidden: [
    { name: 'Two empty trees', in: { ours: [], theirs: [] }, breaks: 'Asking for the middle of an empty row. Without any pieces the new tree is empty too.' },
    { name: 'Only the others have pieces', in: { ours: [], theirs: [10, null, 20, null, 30] }, breaks: 'Returning the other tree as it is. It is a search tree, but not the flat one that is asked for.', catches: ['Inserts one tree into the other'] },
    { name: 'The same lengths in both', in: { ours: [60, 30, 90], theirs: [60, 30, 90] }, breaks: 'Storing the lengths in a set. Three lengths occur twice, and all six pieces have to stay.', catches: ['Keeps equal lengths only once'] },
    { name: 'All of ours are shorter', in: { ours: [2, 1, 3], theirs: [50, 40, 70, null, null, 60] }, breaks: 'Stopping when one row is used up. All of the others still have to come.', catches: ['Forgets the rest of the longer row'] },
    { name: 'An even number', in: { ours: [500], theirs: [800] }, breaks: 'Taking the right one of the two in the middle. Then 800 would be on top.', catches: ['Takes the right middle'] },
    { name: 'Five pieces', in: { ours: [7, 4], theirs: [9, 5, 12] }, breaks: 'Filling the levels from the left. Then 9 would be on top, not the middle one, 7.', catches: ['Fills the levels from the left'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Losing pieces of equal length. With 200,000 pieces and 100,000 lengths most lengths occur more than once.', catches: ['Keeps equal lengths only once'] },
    { name: 'Largest size, two long branches', size: 200000, make: 'worst', breaks: 'A recursion down one branch of 100,000 pieces. Ours goes only to the left, theirs only to the right.', catches: ['Keeps equal lengths only once'] },
    { name: 'Largest size, nothing in common', size: 200000, make: (r, n) => { const half = Math.min(n >> 1, 50000); return { ours: treeFrom(range(1, half + 1), middleOf), theirs: treeFrom(range(half + 1, 2 * half + 1), (lo) => lo) } }, want: ({ ours, theirs }) => treeFrom(range(1, [...ours, ...theirs].filter((v) => v !== null).length + 1), middleOf), breaks: 'Stopping when the shorter row is used up. All pieces of the others are longer than all of ours.', catches: ['Forgets the rest of the longer row', 'Takes the right middle'] },
  ],
  random(r, n = r.int(0, 9)) {
    const a = n > 14 ? n >> 1 : r.int(Math.max(0, n - 7), Math.min(7, n)), most = n > 14 ? 100000 : r.pick([6, 20, 500])
    return { ours: treeFrom(rising(r, a, most), r.int), theirs: treeFrom(rising(r, n - a, most), r.int) }
  },
  worst: (n) => ({ ours: treeFrom(range(1, (n >> 1) + 1), (lo, hi) => hi), theirs: treeFrom(range(1, n - (n >> 1) + 1), (lo) => lo) }),
  approaches: [{ code: { js: `
function unroll(root) {
  const start = new TreeNode(0);
  let end = start;
  while (root) {
    const up = root.left;
    if (up) {
      root.left = up.right;                        //@ turn
      up.right = root;                             //@ turn
      root = up;                                   //@ turn
    } else {
      end.right = root;                            //@ hook
      end = root;                                  //@ hook
      root = root.right;                           //@ hook
    }
  }
  return start.right;
}

function joinBands(ours, theirs) {
  const start = new TreeNode(0);
  let a = unroll(ours), b = unroll(theirs), end = start, count = 0;
  while (a || b) {
    if (!b || (a && a.value <= b.value)) {
      end.right = a;                               //@ ours
      a = a.right;                                 //@ ours
    } else {
      end.right = b;                               //@ theirs
      b = b.right;                                 //@ theirs
    }
    end = end.right;                               //@ count
    count++;                                       //@ count
  }
  let unread = start.right;

  function build(size) {
    if (size === 0) return null;
    const few = (size - 1) >> 1, left = build(few);
    const root = unread;                           //@ place
    unread = unread.right;                         //@ place
    root.left = left;                              //@ place
    root.right = build(size - 1 - few);
    return root;
  }

  return build(count);                             //@ done
}
` } }],
}
