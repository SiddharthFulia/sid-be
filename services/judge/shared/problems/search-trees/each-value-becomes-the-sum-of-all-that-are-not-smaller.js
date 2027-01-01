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
const inOrder = (cells) => {
  const kids = kidsOf(cells), waiting = [], out = []
  for (let i = cells.length ? 0 : null; i !== null || waiting.length;) {
    while (i !== null) { waiting.push(i); i = kids[i][0] }
    i = waiting.pop()
    out.push(i)
    i = kids[i][1]
  }
  return out
}
const rising = (r, n, most) => r.list(n, () => r.int(1, most)).sort((a, b) => a - b)
export default {
  level: 'medium',
  sections: ['binary-trees'],
  call: {
    name: 'weightOnBoard',
    takes: { root: { type: 'tree', label: 'Crates, level by level', min: 1, max: 20000, least: 1, upTo: 100000, most: 10 } },
    gives: 'tree',
    valid({ root }) {
      const order = inOrder(root), odd = order.findIndex((i, n) => n && root[i] < root[order[n - 1]])
      return odd < 0 ? undefined : `${root[order[odd]]} is in the wrong place: a lighter crate belongs on the left, a heavier one on the right.`
    },
  },
  examples: [
    { in: { root: [30, 12, 45, 5, 20, 45, null, null, 12] }, out: [120, 164, 90, 169, 140, 90, null, null, 164], why: 'Both crates of 45 come first, in one go: 90. Then 30 makes 120, 20 makes 140, both 12s make 164, and the 5 makes 169.' },
    { in: { root: [8, null, 21, 13] }, out: [42, null, 21, 34], why: 'The 21 is loaded first. With the 13 the ship carries 34, and with the 8 it is 42.' },
    { in: { root: [6, 6, 6, 6] }, out: [24, 24, 24, 24], why: 'All four weigh the same and come on board together. So each node gets the whole load.' },
  ],
  hidden: [
    { name: 'One crate', in: { root: [20000] }, breaks: 'Code that leaves out the crate itself. It is on board too, so the number stays 20,000.' },
    { name: 'The same weight below', in: { root: [7, 7] }, breaks: 'Giving the first 7 a 7 and the second one 14. They are loaded in one go, so both get 14.', catches: ['Loads equal crates one by one', 'Adds each weight only once'] },
    { name: 'Equal, but far apart', in: { root: [50, 20, 90, 3, 50, 70] }, breaks: 'Looking for equal weights only between a node and its children. The two 50s are two lines apart.', catches: ['Loads equal crates one by one', 'Adds only its right branch'] },
    { name: 'The lightest ones are equal', in: { root: [4, 2, 9, 2] }, breaks: 'Writing a number only when a lighter crate comes. After the 2s there is none, and they keep their weight.', catches: ['Forgets the lightest crates at the end', 'Loads equal crates one by one'] },
    { name: 'A branch to the left', in: { root: [60, 40, null, 25, null, 1] }, breaks: 'Adding up only what hangs on the right. Here nothing does, and the heavier crates are all above.', catches: ['Adds only its right branch', 'Overwrites weights it still needs'] },
    { name: 'The heavy ones hang beside it', in: { root: [10, 4, 30, null, null, 20, 40] }, breaks: 'Handing only the weights above down to the 4. The whole right branch of the 10 is heavier too.', catches: ['Hands down only what hangs above', 'Adds only its right branch'] },
    { name: 'A branch to the right', in: { root: [3, null, 11, null, 26, null, 58] }, breaks: 'Replacing a weight and then adding it up as if it were still the old one. Here the 3 is replaced first.', catches: ['Overwrites weights it still needs'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Asking all crates again for each crate. That makes 10 billion additions.', catches: ['ask-all-crates', 'Loads equal crates one by one'] },
    { name: 'Largest size, lighter and lighter', size: 100000, make: 'worst', breaks: 'A recursion down to the lightest crate. There are 100,000 calls open at the same time.', catches: ['ask-all-crates', 'Adds only its right branch'] },
    { name: 'Largest size, heavier and heavier', size: 100000, make: (r, n) => ({ root: treeFrom(rising(r, n, 20000), (lo) => lo) }), breaks: 'A walk that begins on the right with a recursion. The heaviest crate is 100,000 nodes below the root.', catches: ['ask-all-crates'] },
    { name: 'The heaviest load', size: 100000, make: (r, n) => ({ root: treeFrom(Array(n).fill(20000), (lo, hi) => (lo + hi) >> 1) }), want: ({ root }) => { const n = root.filter((v) => v !== null).length; return root.map((v) => (v === null ? null : 20000 * n)) }, breaks: 'Loading equal crates one by one. All weigh 20,000, and each has to get the full 2,000,000,000.', catches: ['ask-all-crates', 'Loads equal crates one by one', 'Adds each weight only once'] },
  ],
  random(r, n = r.int(1, 8)) {
    return { root: treeFrom(rising(r, n, n > 20 ? 20000 : r.pick([6, 12, 30])), r.int) }
  },
  worst: (n) => ({ root: treeFrom(Array.from({ length: n }, (_, i) => 1 + (i * 19999 / Math.max(1, n - 1) | 0)), (lo, hi) => hi) }),
  approaches: [{ code: { js: `
function weightOnBoard(root) {
  const waiting = [root];
  let rest = 0;
  while (waiting.length > 0) {
    const node = waiting.pop();
    rest += node.value;                            //@ all
    if (node.left) waiting.push(node.left);
    if (node.right) waiting.push(node.right);
  }
  let node = root, before = null, load = 0;
  while (node || waiting.length > 0) {
    while (node) {
      waiting.push(node);
      node = node.left;
    }
    node = waiting.pop();
    const weight = node.value;
    if (weight !== before) {
      load = rest;                                 //@ fresh
      before = weight;                             //@ fresh
    }
    node.value = load;                             //@ write
    rest -= weight;                                //@ take
    node = node.right;
  }
  return root;                                     //@ done
}
` } }],
}
