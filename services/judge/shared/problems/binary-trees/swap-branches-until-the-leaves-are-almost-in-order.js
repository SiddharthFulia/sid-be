// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function hung(figures, share) {
  const cells = [], open = [figures.length]
  let at = 0
  for (let i = 0; i < open.length; i++) {
    const n = open[i]
    if (n === 0) { cells.push(null); continue }
    cells.push(n === 1 ? figures[at++] : 0)
    if (n === 1) open.push(0, 0)
    else { const left = share(n); open.push(left, n - left) }
  }
  while (cells.at(-1) === null) cells.pop()
  return cells
}
function known({ root }) {
  const line = root.filter((v) => v !== null && v > 0), n = line.length, tree = Array(n + 1).fill(0)
  let total = 0
  for (let i = n - 1; i >= 0; i--) {
    let less = 0
    for (let p = line[i]; p; p &= p - 1) less += tree[p]
    total += Math.min(less, n - 1 - i - less)
    for (let p = line[i]; p <= n; p += p & -p) tree[p]++
  }
  return total
}
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'sorting'],
  call: {
    name: 'fewestWrongPairs',
    takes: { root: { type: 'tree', label: 'Mobile, level by level', min: 0, max: 50000, least: 1, upTo: 99999, most: 13 } },
    gives: 'int',
    valid({ root }) {
      let at = 1
      const sizes = []
      for (const v of root) {
        if (v === null) continue
        const a = root[at] ?? null, b = root[at + 1] ?? null
        at += 2
        if ((a === null) !== (b === null)) return 'Each rod needs something at both of its ends.'
        if (v === 0 && a === null) return 'A rod, 0, cannot hang there with nothing below it.'
        if (v > 0 && a !== null) return 'A figure has nothing below it. Rods are written as 0.'
        if (v > 0) sizes[v] = (sizes[v] ?? 0) + 1
      }
      for (let v = 1; v < sizes.length; v++) if (sizes[v] !== 1) return 'The figures have the sizes 1, 2, 3 and so on, each exactly once.'
      return undefined
    },
  },
  examples: [
    { in: { root: [0, 0, 0, 0, 6, 4, 0, 5, 1, null, null, null, null, 2, 3] }, out: 3, why: 'From left to right hang 5, 1, 6, 4, 2, 3. Turn the rod with 5 and 1, the one with 4 and the uppermost one. Then it is 2, 3, 4, 1, 5, 6, and only 1 comes after three larger figures.' },
    { in: { root: [0, 2, 1] }, out: 0, why: 'One turn, and the figures hang in order.' },
    { in: { root: [0, 2, 0, null, null, 4, 0, null, null, 1, 3] }, out: 1, why: 'The rod with the 4 is turned, and 1, 3, 4 hang in order. The 2 can only come before or after these three. Before them one pair is wrong, 2 and 1.' },
  ],
  hidden: [
    { name: 'A single figure', in: { root: [1] }, breaks: 'Expecting a rod. Without one there is no pair, and the answer is 0.' },
    { name: 'Just as many either way', in: { root: [0, 0, 0, 1, 4, 2, 3] }, breaks: 'Waiting for one order that is better. Across the uppermost rod 2 of 4 pairs are wrong, turned or not.' },
    { name: 'The smallest one misleads', in: { root: [0, 0, 0, 1, 0, 2, 0, null, null, 5, 0, null, null, 3, 4, null, null, 6, 7] }, breaks: 'Hanging the side with the smallest figure on the left. Here 1 hangs together with 5, 6 and 7, and the other side is better off in front.', catches: ['Hangs the smallest figure on the left'] },
    { name: 'A heavy one in the group', in: { root: [0, 0, 0, 0, 0, 5, 0, 0, 8, 3, 4, null, null, 6, 7, 1, 2] }, breaks: 'Comparing averages. The 8 lifts the average of 1, 2 and 8 above that of 3 and 4, yet only two of these six pairs are wrong.', catches: ['Compares the averages of both sides'] },
    { name: 'One rod against the others', in: { root: [0, 0, 0, 1, 2, 4, 3] }, breaks: 'Turning all rods or none. Only the one with 4 and 3 has to move.', catches: ['Turns all rods or none'] },
    { name: 'Nothing to turn', in: { root: [0, 1, 0, null, null, 2, 0, null, null, 3, 0, null, null, 4, 5] }, breaks: 'Turning a rod that hangs right already. All five figures are in order, so nothing may be counted.' },
    { name: 'Largest size, broad', size: 50000, make: (r, n) => ({ root: hung(r.shuffle(range(1, n + 1)), (k) => k >> 1) }), breaks: 'Running through all ways to turn the rods, or comparing all figures pair by pair. There are only 17 levels, but over a billion pairs.', catches: ['Hangs the smallest figure on the left', 'Compares the averages of both sides'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Small mistakes with the counts. Long and short branches are mixed here.', catches: ['Counts without turning a rod', 'Never empties the counter'] },
    { name: 'Largest size, one line', size: 50000, make: (r, n) => ({ root: hung(r.shuffle(range(1, n + 1)), () => 1) }), want: known, breaks: 'Merging the sorted figures of both ends at every rod. One is added each time, but all others are copied with it. The levels are too many for a recursion as well.', catches: ['merge-on-the-way-up', 'Turns all rods or none'] },
  ],
  random(r, n = r.int(1, 7)) {
    return { root: hung(r.shuffle(range(1, n + 1)), (k) => (n > 7 && r.chance(0.3) ? r.pick([1, k - 1]) : r.int(1, k - 1))) }
  },
  worst: (n) => ({ root: hung(range(0, n).sort((a, b) => ((a * 7919) % 100003) - ((b * 7919) % 100003)).map((i) => i + 1), (k) => k >> 1) }),
  approaches: [{ code: { js: `
function fewestWrongPairs(root) {
  const nodes = [root], above = [0];
  for (let i = 0; i < nodes.length; i++) {
    if (!nodes[i].left) continue;
    nodes.push(nodes[i].left, nodes[i].right); // left ends get odd numbers
    above.push(i, i);
  }
  const many = nodes.map((node) => (node.left ? 0 : 1));
  for (let i = nodes.length - 1; i > 0; i--) many[above[i]] += many[i];
  const n = many[0], first = [0], asks = [0], leafOf = [];
  nodes.forEach((node, i) => {
    if (i > 0) {
      const other = i % 2 ? i + 1 : i - 1;
      first[i] = first[above[i]] + (i % 2 ? 0 : many[other]);
      const smaller = many[i] < many[other] || (many[i] === many[other] && i % 2);
      asks[i] = smaller ? i : asks[above[i]];                    //@ split
    }
    if (!node.left) leafOf[node.value] = i;
  });
  const tree = new Array(n + 1).fill(0), less = nodes.map(() => 0);
  const upTo = (place) => {
    let sum = 0;
    for (; place > 0; place &= place - 1) sum += tree[place];
    return sum;
  };
  for (let size = 1; size <= n; size++) {
    const leaf = leafOf[size];
    for (let i = asks[leaf]; i > 0; i = asks[above[i]]) {
      const other = i % 2 ? i + 1 : i - 1;
      less[above[i]] += upTo(first[other] + many[other]) - upTo(first[other]); //@ ask before
    }
    for (let p = first[leaf] + 1; p <= n; p += p & -p) tree[p]++; //@ mark
  }
  let total = 0;
  for (let i = 1; i < nodes.length; i += 2) {
    const found = less[above[i]];
    total += Math.min(found, many[i] * many[i + 1] - found);     //@ scale
  }
  return total;                                                  //@ end
}
` } }],
}
