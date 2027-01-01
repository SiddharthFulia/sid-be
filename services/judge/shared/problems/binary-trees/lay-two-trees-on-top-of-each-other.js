// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function path(r, n, left) {
  const cells = [r.int(0, 1000)]
  for (let i = 1; i < n; i++) cells.push(...(left(i) ? [r.int(0, 1000), null] : [null, r.int(0, 1000)]))
  while (cells.at(-1) === null) cells.pop()
  return cells
}
export default {
  level: 'easy',
  call: {
    name: 'layTogether',
    takes: {
      first: { type: 'tree', label: 'First map, level by level', min: 0, max: 1000, least: 0, upTo: 10000, most: 7 },
      second: { type: 'tree', label: 'Second map, level by level', min: 0, max: 1000, least: 0, upTo: 10000, most: 7 },
    },
    gives: 'tree',
  },
  examples: [
    { in: { first: [4, 1, 7, null, 3, 6], second: [2, 0, null, 8] }, out: [6, 1, 7, 8, 3, 6], why: 'Both were at the top, 4 + 2, and on its left, 1 + 0. The 8 comes from the second map, and 3, 7 and 6 come from the first one.' },
    { in: { first: [5, 2], second: [1, null, 2] }, out: [6, 2, 2], why: 'One ranger went on to the left and the other to the right. These are two places, so nothing but the top is added up.' },
    { in: { first: [], second: [3, null, 9] }, out: [3, null, 9], why: 'The first ranger stayed at home, so the second map is the result.' },
  ],
  hidden: [
    { name: 'Both stayed at home', in: { first: [], second: [] }, breaks: 'Asking an empty map for its number. There is no place at all, so the result is empty too.', catches: ['Goes on to a place that is not there'] },
    { name: 'Only one went out', in: { first: [6, 2, 8, 1], second: [] }, breaks: 'Taking over the top place alone. All that lies behind it belongs to the result as well.', catches: ['Takes over a place without what lies behind it', 'Keeps only what both maps have'] },
    { name: 'One place each, most deer', in: { first: [1000], second: [1000] }, breaks: 'Keeping the larger number or the one that came first. Both counted, so there are 2,000.', catches: ['Keeps the larger number'] },
    { name: 'A long branch on one map', in: { first: [3, 5], second: [1, 2, 4, null, 7, null, null, 9] }, breaks: 'Stopping where the first map ends. Behind its 5 the second one goes on to 7 and 9, and on the right is a 4.', catches: ['Takes over a place without what lies behind it', 'Goes on to a place that is not there'] },
    { name: 'No deer at the first place', in: { first: [0, 4], second: [0, null, 5] }, breaks: 'Taking a 0 for an empty place. Then the first map would be skipped, and its 4 with it.', catches: ['Takes a 0 for a missing place'] },
    { name: 'No deer on the way', in: { first: [5, 0, 2, 4, 6], second: [1, 3] }, breaks: 'Taking a 0 for an empty place. 4 and 6 lie behind a place without deer.', catches: ['Takes a 0 for a missing place'] },
    { name: 'Gaps on different sides', in: { first: [1, 2, 3, null, 4], second: [1, 2, null, 5] }, breaks: 'Going through both lists side by side without the gaps. The 4 lies on the right of the 2, the 5 on its left.', catches: ['Ignores on which side a place lies'] },
    { name: 'The same map twice', in: { first: [7, 1, 9, 0, null, 2], second: [7, 1, 9, 0, null, 2] }, breaks: 'Keeping one number where both are equal. Each of the six places has to be doubled, also the 0.', catches: ['Keeps the larger number'] },
    { name: '500 levels, parted half way', size: 500, make: (r, n) => ({ first: path(r, n, () => true), second: path(r, n, (i) => i <= n >> 1) }), breaks: 'Adding whatever stands on the same level. Each map has one place per level, but from half way on they lie on different sides.', catches: ['Ignores on which side a place lies'] },
    { name: 'Largest size, the same shape', size: 10000, make: (r, n) => ({ first: r.ints(n, 0, 1000), second: r.ints(n, 0, 1000) }), want: ({ first, second }) => first.map((x, i) => x + second[i]), breaks: 'Looking through the whole second map for each place of the first one. That makes up to 100 million looks.', catches: ['Keeps the larger number'] },
    { name: 'Largest size, by chance', size: 10000, make: 'random', breaks: 'Losing branches that only one map has. Two maps drawn by chance have little in common below the first levels.', catches: ['Keeps only what both maps have', 'Takes over a place without what lies behind it', 'Ignores on which side a place lies'] },
  ],
  random: (r, n) => ({ first: r.tree(n ?? r.int(0, 6), 0, n ? 1000 : 9), second: r.tree(n ?? r.int(0, 6), 0, n ? 1000 : 9) }),
  worst: (n) => ({ first: Array(n).fill(1), second: Array(n).fill(2) }),
  approaches: [{ code: { js: `
function layTogether(first, second) {
  if (!first) return second;                               //@ first
  if (!second) return first;                               //@ second
  const both = new TreeNode(first.value + second.value);   //@ add
  both.left = layTogether(first.left, second.left);
  both.right = layTogether(first.right, second.right);
  return both;                                             //@ done
}
` } }],
}
