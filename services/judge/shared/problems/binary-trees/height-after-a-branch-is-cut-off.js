// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function numbered(r, n, pick) {
  const numbers = r.shuffle(range(1, n + 1)), cells = [numbers[0]]
  let made = 1
  for (let k = 0; made < n; k++) for (const side of pick(k)) cells.push(side && made < n ? numbers[made++] : null)
  while (cells.at(-1) === null) cells.pop()
  return cells
}
export default {
  level: 'hard',
  sections: ['tree-techniques'],
  call: {
    name: 'levelsLeft',
    takes: {
      root: { type: 'tree', label: 'Joints, level by level', min: 1, max: 100000, least: 1, upTo: 100000, most: 10 },
      cuts: { type: 'int[]', label: 'Joints to cut off', min: 1, max: 100000, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'int[]',
    valid({ root, cuts }) {
      const numbers = root.filter((v) => v !== null), there = new Set(numbers)
      if (there.size < numbers.length || numbers.some((v) => v > numbers.length)) return 'The joints need the numbers 1 to n, each of them once.'
      const odd = cuts.find((x) => !there.has(x))
      return odd === undefined ? undefined : `There is no joint ${odd} to cut off.`
    },
  },
  examples: [
    { in: { root: [5, 2, 8, 1, 4, null, 9, null, null, 3, null, null, 7, null, 6], cuts: [4, 8, 6, 5] }, out: [4, 5, 4, 0], why: 'With 4 also 3 and 6 fall down. The lowest joint is then the 7, on level 4. Without 8 the 6 still hangs on level 5. Without 6 the levels 1 to 4 are left, and without 5 nothing is.' },
    { in: { root: [2, 3, 1, null, 4], cuts: [3, 3, 4] }, out: [2, 2, 2], why: 'Each cut begins with the whole vine, so the same cut gives the same answer twice. Without 3 the joint 1 still hangs on level 2.' },
    { in: { root: [3, null, 1, 2], cuts: [2, 1] }, out: [2, 1], why: 'The vine is a single line. A cut leaves what is above it.' },
  ],
  hidden: [
    { name: 'A single joint', in: { root: [1], cuts: [1] }, breaks: 'Code that takes for granted that something is left. Here the only joint falls, and 0 levels remain.' },
    { name: 'Two shoots of the same length', in: { root: [3, 1, 4, 2, null, null, 5], cuts: [1, 4, 2] }, breaks: 'Looking for a second best level that is smaller than the best. Both shoots end on level 3, so each of them can replace the other.', catches: ['Skips a second shoot that is just as long'] },
    { name: 'The long shoot hangs elsewhere', in: { root: [1, 2, 3, 4, 5, null, 6, null, null, null, null, 7], cuts: [4, 2] }, breaks: 'Comparing only with the shoot beside the cut. Beside 4 hangs 5 on level 3, but 7 hangs on level 4 in another part.', catches: ['Looks only at the shoot beside the cut'] },
    { name: 'The same cut twice, then another', in: { root: [6, 5, 4, 3, null, null, 2, 1], cuts: [5, 5, 4] }, breaks: 'Really cutting. The third question again has the whole vine, with 5, 3 and 1 in it.', catches: ['Does not hang the branch up again'] },
    { name: 'Lowest joint on the right', in: { root: [1, 2, 3, null, null, null, 4, 5], cuts: [2, 5] }, breaks: 'Looking only at joints that were visited before the cut. Behind 2 come 3, 4 and 5, and the last one hangs on level 4.', catches: ['Looks only at what came before the branch'] },
    { name: 'On the longest way, but not alone', in: { root: [7, 6, 5, 4, 3, null, null, null, 2, 1], cuts: [4, 3, 6] }, breaks: 'Believing that a cut on a longest way leaves only the levels above it. Joint 2 on the one side and 1 on the other both hang on level 4.', catches: ['Believes that nothing else hangs so low', 'Skips a second shoot that is just as long'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Going through the vine again for each of 100,000 cuts.', catches: ['walk-each-time', 'Looks only at the shoot beside the cut'] },
    { name: 'Largest size, a single line', size: 100000, make: (r, n) => ({ root: numbered(r, n, (k) => [k % 5 < 2, k % 5 > 1]), cuts: r.shuffle(range(1, n + 1)) }), want({ root, cuts }) { const above = []; root.filter((v) => v !== null).forEach((v, i) => { above[v] = i }); return cuts.map((x) => above[x]) }, breaks: 'A recursion from joint to joint: 100,000 open calls do not fit on the stack. What is left is always just the part above the cut.', catches: ['walk-each-time'] },
    { name: 'Largest size, two long shoots', size: 100000, make: (r, n) => ({ root: numbered(r, n, (k) => (k ? [k % 2 === 1, k % 2 === 0] : [true, true])), cuts: r.shuffle(range(1, n + 1)) }), want({ root, cuts }) { const list = root.filter((v) => v !== null), n = list.length, at = []; list.forEach((v, i) => { at[v] = i }); const [one, two] = [1 + (n >> 1), 1 + ((n - 1) >> 1)]; return cuts.map((x) => (at[x] === 0 ? 0 : at[x] % 2 ? Math.max(two, (at[x] + 1) >> 1) : one)) }, breaks: 'Climbing up from every cut to compare with what hangs beside. That is up to 50,000 joints for each of 100,000 cuts.', catches: ['walk-each-time', 'Believes that nothing else hangs so low'] },
  ],
  random(r, n = r.int(1, 10)) {
    if (n <= 10) { let k = 0; const numbers = r.shuffle(range(1, n + 1)); return { root: r.tree(n).map((v) => (v === null ? null : numbers[k++])), cuts: r.list(r.int(1, 5), () => r.int(1, n)) } }
    let made = 1
    return { root: numbered(r, n, (k) => { const pair = [r.chance(0.55), r.chance(0.55)]; if (made === k + 1 && !pair[0] && !pair[1]) pair[0] = true; made += pair[0] + pair[1]; return pair }), cuts: r.shuffle(range(1, n + 1)) }
  },
  worst: (n) => ({ root: range(1, n + 1), cuts: range(1, n + 1).reverse() }),
  approaches: [{ code: { js: `
function levelsLeft(root, cuts) {
  const order = [], row = [];
  const waiting = [[root, 1]];                                //@ begin
  while (waiting.length > 0) {
    const [joint, level] = waiting.pop();
    order.push(joint.value);                                  //@ visit
    row.push(level);                                          //@ visit
    if (joint.right) waiting.push([joint.right, level + 1]);
    if (joint.left) waiting.push([joint.left, level + 1]);
  }
  const n = row.length, place = new Array(n + 1).fill(0), end = new Array(n).fill(0);
  const before = new Array(n + 1).fill(0), after = new Array(n + 1).fill(0);
  for (let i = 0; i < n; i++) {
    place[order[i]] = i;
    before[i + 1] = Math.max(before[i], row[i]);              //@ before
  }
  for (let i = n - 1; i >= 0; i--) {
    after[i] = Math.max(after[i + 1], row[i]);                //@ after
    end[i] = i + 1;                                           //@ ends
    while (end[i] < n && row[end[i]] > row[i]) {              //@ ends
      end[i] = end[end[i]];
    }
  }
  return cuts.map((cut) => {
    const i = place[cut];                                     //@ cut
    return Math.max(before[i], after[end[i]]);                //@ cut
  });
}
` } }],
}
