// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function grown(r, n, pick) {
  const cells = [r.int(0, 1000)]
  let made = 1
  for (let k = 0; made < n; k++) {
    let pair = pick(k)
    if (made === k + 1 && !pair[0] && !pair[1]) pair = [true, false]
    for (const side of pair) { const there = side && made < n; cells.push(there ? r.int(0, 1000) : null); made += there ? 1 : 0 }
  }
  while (cells.at(-1) === null) cells.pop()
  return cells
}
export default {
  level: 'hard',
  sections: ['tree-techniques'],
  call: {
    name: 'talkingPairs',
    takes: {
      root: { type: 'tree', label: 'The oak, level by level', min: 0, max: 1000, least: 1, upTo: 50000, most: 11 },
      d: { type: 'int', label: 'Longest way, in pieces', min: 1, max: 50 },
    },
    gives: 'int',
  },
  examples: [
    { in: { root: [1, 2, 3, 4, 5, null, 6, null, null, 7, 8, 9], d: 5 }, out: 4, why: 'Owls sit on 4, 7, 8 and 9. From 7 to 8 it is 2 pieces, from 4 to 7 or 8 it is 3, and from 4 to 9 it is 5. From 7 or 8 to 9 it would be 6, which is too far.' },
    { in: { root: [5, 3, 8], d: 2 }, out: 1, why: 'From 3 up to 5 and down to 8 it is exactly 2 pieces, and that is allowed.' },
    { in: { root: [4, null, 2], d: 1 }, out: 0, why: 'A branch grows on 4, so no owl sits there. The owl on 2 is alone.' },
  ],
  hidden: [
    { name: 'A single node', in: { root: [0], d: 1 }, breaks: 'Pairing an owl with itself. There is one owl, at the trunk, and nobody else.' },
    { name: 'A trunk with one side only', in: { root: [7, 3, null, 5, 6], d: 3 }, breaks: 'Calling every node with a single line an end. 7 has one too, but something grows on it.', catches: ['Puts an owl on a trunk with one branch'] },
    { name: 'Two nests far from the trunk', in: { root: [6, 3, 4, 8, 1, 2, null, null, null, null, null, 7, 5], d: 2 }, breaks: 'Counting only ways over the trunk. 8 and 1 turn at 3, and 7 and 5 turn at 2.', catches: ['Counts only the ways over the trunk', 'Measures every way over the trunk'] },
    { name: 'Deep below a long trunk', in: { root: [1, 2, null, 3, null, 4, null, 5, null, 6, 7], d: 2 }, breaks: 'Adding the count of a branch again at each node above it. There is one pair, and five nodes lie above it.', catches: ['Counts a pair again at each node above', 'Measures every way over the trunk'] },
    { name: 'More pieces than the oak has', in: { root: [2, 4, 6, 8, null, 1, 3], d: 50 }, breaks: 'Lists that are as long as the oak is deep, asked for a place 50 pieces below. Here all three owls can talk.', catches: ['Counts only the ways over the trunk'] },
    { name: 'One piece too long', in: { root: [1, 2, 3, 4, null, null, 5, 6, null, null, 7], d: 5 }, breaks: 'Mixing up pieces and levels. Both owls are on level 4, and the way has 6 pieces.' },
    { name: 'Exactly as long as allowed', in: { root: [1, 2, 3, null, null, 4, null, 5, null, 6], d: 5 }, breaks: 'Counting the nodes on the way. From 2 to 6 there are 6 nodes, but only 5 pieces.', catches: ['Counts the nodes on the way'] },
    { name: 'Largest size, all can talk', size: 50000, make: (r, n) => ({ root: grown(r, n, () => [true, true]), d: 50 }), want: ({ root }) => { const ends = Math.ceil(root.length / 2); return (ends * (ends - 1)) / 2 }, breaks: 'A walk from each owl. From everywhere all 50,000 nodes are in reach, and there are 25,000 owls.', catches: ['walk-from-each-owl', 'Counts a pair again at each node above'] },
    { name: 'Largest size, an owl at every height', size: 50000, make: (r, n) => ({ root: grown(r, n, (k) => (k === 0 || k % 2 ? [true, true] : [false, false])), d: 20 }), breaks: 'A recursion from node to node, 25,000 calls deep. And lists that are not cut off after `d` places grow with the height.', catches: ['Counts only the ways over the trunk'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Wrong turns in some corner of a large oak: single branches, thick and thin parts, owls at all depths.', catches: ['Counts the nodes on the way', 'Measures every way over the trunk'] },
    { name: 'Largest size, no fork at all', size: 50000, make: (r, n) => ({ root: grown(r, n, (k) => [k % 7 < 3, k % 7 > 2]), d: 50 }), want: () => 0, breaks: 'Again the recursion, now 50,000 calls deep. One owl sits at the very end and has nobody to talk to.' },
  ],
  random(r, n = r.int(1, 11)) {
    if (n <= 11) return { root: r.tree(n).map((v, i) => (v === null ? null : (i * 7) % 100)), d: r.int(1, 7) }
    return { root: grown(r, n, () => r.pick([[true, true], [true, true], [true, true], [true, false], [false, true], [false, false], [false, false]])), d: r.int(6, 9) }
  },
  worst: (n) => ({ root: Array.from({ length: n }, (_, i) => i % 1000), d: 50 }),
  approaches: [{ code: { js: `
function talkingPairs(root, d) {
  const nodes = [root], left = [], right = [];
  for (const node of nodes) {
    for (const [side, child] of [[left, node.left], [right, node.right]]) {
      side.push(child ? nodes.length : 0);
      if (child) nodes.push(child);
    }
  }
  const counts = nodes.map(() => null);
  const moved = (i) => (i ? [0, ...counts[i].slice(0, d)] : null);
  let pairs = 0;
  for (let i = nodes.length - 1; i >= 0; i--) {
    if (!left[i] && !right[i]) {
      counts[i] = [1, ...new Array(d).fill(0)];           //@ leaf
      continue;
    }
    const a = moved(left[i]), b = moved(right[i]);        //@ shift
    if (a && b) {
      let near = 0;
      for (let x = d; x >= 1; x--) {
        near += b[d - x];                                 //@ count
        pairs += a[x] * near;                             //@ count
      }
      for (let k = 0; k <= d; k++) a[k] += b[k];          //@ add
    }
    counts[i] = a ?? b;                                   //@ join
    counts[left[i]] = counts[right[i]] = null;
  }
  return pairs;                                           //@ end
}
` } }],
}
