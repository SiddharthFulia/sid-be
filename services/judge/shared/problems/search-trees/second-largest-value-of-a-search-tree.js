// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const kidsOf = (cells) => {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (let side = 0; side < 2; side++, at++) if (at < cells.length && cells[at] !== null) kids[i][side] = at })
  return kids
}
const treeFrom = (sorted, top) => {
  const out = [], waiting = [[0, sorted.length - 1]], last = sorted.map((_, i) => i)
  for (let i = sorted.length - 2; i >= 0; i--) if (sorted[i] === sorted[i + 1]) last[i] = last[i + 1]
  for (const [lo, hi] of waiting) {
    if (lo > hi) { out.push(null); continue }
    const middle = Math.min(hi, last[top(lo, hi)])
    out.push(sorted[middle])
    waiting.push([lo, middle - 1], [middle + 1, hi])
  }
  while (out.at(-1) === null) out.pop()
  return out
}
const misplaced = (cells) => {
  const kids = kidsOf(cells), waiting = cells.length ? [[0, -Infinity, Infinity]] : []
  for (const [i, low, high] of waiting) {
    if (cells[i] <= low || cells[i] > high) return cells[i]
    const [l, r] = kids[i]
    if (l !== null) waiting.push([l, low, cells[i]])
    if (r !== null) waiting.push([r, cells[i], high])
  }
  return undefined
}
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['binary-trees'],
  call: {
    name: 'priceToPay',
    takes: { root: { type: 'tree', label: 'Bids, level by level', min: 1, max: 1000000, least: 1, upTo: 100000, most: 10 } },
    gives: 'int',
    valid({ root }) {
      const odd = misplaced(root)
      return odd === undefined ? undefined : `${odd} is in the wrong place. Smaller and equal bids belong on the left, larger ones on the right.`
    },
  },
  examples: [
    { in: { root: [340, 120, 900, 60, 200, 700, null, null, null, null, null, 520, 860] }, out: 860, why: '900 wins. The next lower bid is 860. It hangs two lines below 900, while 340 directly above 900 is much smaller.' },
    { in: { root: [45, 30, 80, null, 38] }, out: 45, why: 'Nothing hangs below the winner 80. So the bid above it is the second-highest.' },
    { in: { root: [610, 150, null, null, 610] }, out: 610, why: 'Two people bid 610. One of them wins and pays the 610 of the other.' },
    { in: { root: [75] }, out: 0, why: 'There is only one bid, so there is no second one.' },
  ],
  hidden: [
    { name: 'The largest possible single bid', in: { root: [1000000] }, breaks: 'Beginning with the root as the second-highest bid. Here it is the only one, so the price is 0.', catches: ['Takes a single bid as its own second'] },
    { name: 'First left, then right', in: { root: [50, null, 90, 60, null, 55, 80] }, breaks: 'Stopping at 60, directly below the winner. On its right hangs 80, and that is more.', catches: ['Takes the left child of the largest', 'Always takes the node above the largest'] },
    { name: 'The winner on top', in: { root: [80, 35, null, 10, 60] }, breaks: 'Expecting a node above the winner. There is none here, and the 35 directly below it is not the second-highest.', catches: ['Always takes the node above the largest', 'Takes the left child of the largest'] },
    { name: 'The same highest bid twice', in: { root: [20, null, 90, 90] }, breaks: 'Looking for an amount that is really smaller than the highest one. Two people bid 90, so 90 is the price.', catches: ['Wants an amount below the highest'] },
    { name: 'Equal, but not next to each other', in: { root: [90, 20, null, null, 90] }, breaks: 'Looking for the twin of the highest bid only directly below it. It hangs on the right of the 20.', catches: ['Wants an amount below the highest', 'Takes the left child of the largest'] },
    { name: 'Nothing below the winner', in: { root: [300, 150, 420] }, breaks: 'Searching only below the winner. Nothing hangs there, and the 300 above it is the answer.', catches: ['Looks only below the largest'] },
    { name: 'Two bids, the smaller one on top', in: { root: [1, null, 2] }, breaks: 'Giving up when the winner has no branch of its own. The price is 1.', catches: ['Looks only below the largest'] },
    { name: 'Always the same bid', in: { root: [7, 7, null, 7] }, breaks: 'Waiting for another amount. All three people bid 7, so the winner pays 7 as well.', catches: ['Wants an amount below the highest'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Adding wrong branches to the search. Of 100,000 bids only those at the right edge can matter.' },
    { name: 'Largest size, higher and higher', size: 100000, make: 'worst', breaks: 'A recursion to the right, 100,000 calls deep. The winner hangs at the very bottom, and nothing below it.', catches: ['Looks only below the largest'] },
    { name: 'Largest size, lower and lower', size: 100000, make: (r, n) => ({ root: treeFrom(range(1, n + 1), (lo, hi) => hi) }), want: ({ root }) => root.length >> 1, breaks: 'Walking down to the end of the chain. The winner is the root here, and the second one is its left child.' },
    { name: 'Largest size, a long way back up', size: 100000, make: (r, n) => ({ root: treeFrom(range(1, n + 1), (lo, hi) => (hi === n - 1 ? hi : lo)) }), breaks: 'Stopping at the left child of the root. From there the amounts rise on the right, and the second-highest is the last of 100,000.', catches: ['Takes the left child of the largest', 'Always takes the node above the largest'] },
  ],
  random(r, n = r.int(1, 9)) {
    const most = n > 20 ? 1000000 : r.pick([4, 9, 30])
    return { root: treeFrom(r.list(n, () => r.int(1, most)).sort((a, b) => a - b), r.int) }
  },
  worst: (n) => ({ root: treeFrom(range(1, n + 1), (lo) => lo) }),
  approaches: [{ code: { js: `
function priceToPay(root) {
  let second = 0, node = root;                 //@ begin
  while (node.right) {
    second = node.value;                       //@ right
    node = node.right;                         //@ right
  }
  node = node.left;                            //@ left
  while (node) {
    second = node.value;                       //@ closer
    node = node.right;                         //@ closer
  }
  return second;                               //@ done
}
` } }],
}
