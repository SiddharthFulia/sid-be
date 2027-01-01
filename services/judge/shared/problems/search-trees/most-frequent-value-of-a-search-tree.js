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
const rising = (a, b) => a - b
export default {
  level: 'easy',
  sections: ['hashing', 'binary-trees'],
  call: {
    name: 'commonAmounts',
    takes: { root: { type: 'tree', label: 'Bookings, level by level', min: -100000, max: 100000, least: 1, upTo: 100000, most: 10 } },
    gives: 'int[]',
    valid({ root }) {
      const odd = misplaced(root)
      return odd === undefined ? undefined : `${odd} is in the wrong place. Smaller and equal amounts belong on the left, larger ones on the right.`
    },
  },
  examples: [
    { in: { root: [18, -35, 60, -50, null, 40, null, null, -35, null, 60] }, out: [-35, 60], why: 'Both -35 and 60 were booked twice, all others once. The two nodes with the same amount do not hang directly below each other.' },
    { in: { root: [12, 12, 30, 12] }, out: [12], why: 'The 12 occurs three times in a row on the left, the 30 only once.' },
    { in: { root: [25, -8, 90] }, out: [-8, 25, 90], why: 'Each amount occurs once. So all three share the first place.' },
  ],
  hidden: [
    { name: 'One booking', in: { root: [-100000] }, breaks: 'Waiting for a second amount before anything is compared. There is none, and this one was booked most often.', catches: ['Compares only when the amount changes'] },
    { name: 'The largest amount wins', in: { root: [10, 4, 25, null, null, 25] }, breaks: 'Comparing a run only when the next amount comes. After the two 25s nothing comes any more.', catches: ['Compares only when the amount changes'] },
    { name: 'Equal amounts far apart', in: { root: [20, 5, 30, null, 20] }, breaks: 'Looking for equal amounts only between a node and its child. Between the two 20s hangs a 5.', catches: ['Counts only what hangs directly together'] },
    { name: 'Each amount once', in: { root: [0, -7, 3, -9, -2, null, 100000] }, breaks: 'Returning a single winner, or the winners as they stand in the tree. All six belong in the answer, in rising order.', catches: ['Returns only one amount', 'Returns them as they stand in the tree'] },
    { name: 'A better one comes later', in: { root: [9, 3, 14, 3, null, 14, null, null, null, 14] }, breaks: 'Keeping the winners of before. The 3 led with two bookings, but the 14 has three.', catches: ['Keeps the winners of before'] },
    { name: 'Below and above zero', in: { root: [0, -1, 1, -1, null, 1] }, breaks: 'Comparing amounts without their sign. -1 and 1 are different amounts, and each was booked twice.', catches: ['Returns only one amount', 'Compares only when the amount changes'] },
    { name: 'Always the same amount', in: { root: [6, 6, null, 6, null, 6, null, 6] }, breaks: 'Waiting for the amount to change. Here it never does, and the 6 has to be in the answer once.', catches: ['Compares only when the amount changes'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Keeping amounts that led for a while. Runs of many lengths follow each other, and the first place changes again and again.', catches: ['Keeps the winners of before', 'Counts only what hangs directly together'] },
    { name: 'Largest size, each amount once', size: 100000, make: 'worst', breaks: 'A recursion down to the smallest amount, 100,000 calls deep. And all amounts are winners.', catches: ['Returns only one amount'] },
    { name: 'Largest size, one amount only', size: 100000, make: (r, n) => ({ root: treeFrom(Array(n).fill(-5), (lo, hi) => hi) }), want: () => [-5], breaks: 'Comparing a run only when it ends. All 100,000 bookings are one single run, in one branch to the left.', catches: ['Compares only when the amount changes'] },
    { name: 'Largest size, the last one wins', size: 100000, make: (r, n) => { const k = Math.floor((n - 4) / 3); return { root: treeFrom([...range(0, n - 4 - 3 * k).map((i) => i - 2), ...range(0, k).flatMap((i) => [i, i, i]), ...Array(4).fill(70000)], (lo, hi) => (lo + hi) >> 1) } }, want: () => [70000], breaks: 'Forgetting the run at the end, or keeping the 33,332 amounts that led with three bookings before the last one came with four.', catches: ['Compares only when the amount changes', 'Keeps the winners of before'] },
  ],
  random(r, n = r.int(1, 9)) {
    const most = n > 20 ? 100000 : r.pick([2, 4, 9]), some = n > 20 ? r.ints(Math.max(1, n >> 3), -most, most) : null
    return { root: treeFrom(r.list(n, () => (some ? r.pick(some) : r.int(-most, most))).sort(rising), r.int) }
  },
  worst: (n) => ({ root: treeFrom(range(0, n).map((i) => i - (n >> 1)), (lo, hi) => hi) }),
  approaches: [{ code: { js: `
function commonAmounts(root) {
  const waiting = [];
  let node = root, before = null, count = 0, best = 0, winners = [];
  while (node || waiting.length > 0) {
    while (node) {
      waiting.push(node);
      node = node.left;
    }
    node = waiting.pop();
    if (node.value === before) {
      count++;                               //@ again
    } else {
      count = 1;                             //@ new
    }
    if (count > best) {
      best = count;                          //@ better
      winners = [];                          //@ better
    }
    if (count === best) {
      winners.push(node.value);              //@ join
    }
    before = node.value;                     //@ step
    node = node.right;                       //@ step
  }
  return winners;                            //@ done
}
` } }],
}
