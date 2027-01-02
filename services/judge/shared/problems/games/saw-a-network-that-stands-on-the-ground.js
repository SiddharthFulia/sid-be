// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const linksOf = (joints, laths) => { const links = upTo(joints).map(() => []); laths.forEach(([a, b], i) => { links[a].push([b, i]); links[b].push([a, i]) }); return links }
const walk = (links, without = -1) => { const came = links.map(() => -2), order = [0]; came[0] = -1; for (const v of order) for (const [to, i] of links[v]) if (i !== without && came[to] === -2) { came[to] = i; order.push(to) } return { order, came } }
export default {
  level: 'very hard',
  sections: ['advanced-graphs', 'graph-search'],
  call: {
    name: 'mast',
    takes: {
      joints: { type: 'int', label: 'Joints, 0 is the ground', min: 2, max: 50000 },
      laths: { type: 'int[][]', label: 'Laths (between, and)', min: 0, max: 49999, least: 1, upTo: 100000, most: 8 },
    },
    gives: 'int',
    valid: ({ joints, laths }) => (laths.some((s) => s.length !== 2 || s[0] === s[1] || s[0] >= joints || s[1] >= joints) ? 'Each lath joins two different joints from 0 to joints - 1.' : walk(linksOf(joints, laths)).order.length < joints ? 'Each joint has to be connected to the ground.' : undefined),
  },
  examples: [
    { in: { joints: 5, laths: [[0, 1], [0, 2], [1, 2], [2, 3], [3, 4]] }, out: 3, why: 'The ring from the ground over 1 and 2 has three laths and is worth as much as one lath. The two laths above it are worth 2. Together that makes 1 XOR 2 = 3.' },
    { in: { joints: 4, laths: [[0, 1], [1, 2], [2, 3], [3, 0]] }, out: 0, why: 'After the first cut two separate rows are left, with 0 and 3 or with 1 and 2 laths. You cut so that both are equally long, and then you copy each move on the other side.' },
    { in: { joints: 3, laths: [[0, 1], [0, 1], [1, 2]] }, out: 1, why: 'Two laths lead to joint 1. Your friend cuts one of them, then two laths in a row are left and your single one. You shorten the row to one lath as well.' },
    { in: { joints: 7, laths: [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [5, 6]] }, out: 2, why: 'On joint 1 stand rows of 2 and 3 laths, together worth 2 XOR 3 = 1. The lath that carries them makes it 2. Adding all laths would give 6.' },
  ],
  hidden: [
    { name: 'A single lath', in: { joints: 2, laths: [[1, 0]] }, breaks: 'Laths may be given from either end. One lath needs a mast of one lath.' },
    { name: 'A ring on top of a lath', in: { joints: 4, laths: [[0, 1], [1, 2], [2, 3], [3, 1]] }, breaks: 'Adding the worth of the ring at the ground. It stands on joint 1, so the lath below it is counted on top.', catches: ['Walks as if there were no rings'] },
    { name: 'Two rings with a common lath', in: { joints: 4, laths: [[0, 1], [1, 2], [2, 0], [1, 3], [3, 2]] }, breaks: 'Treating each ring on its own. These two melt into one joint, and the lath in the middle counts only once.', catches: ['Walks as if there were no rings'] },
    { name: 'Three laths side by side', in: { joints: 3, laths: [[0, 1], [0, 1], [1, 2], [1, 2], [1, 2]] }, breaks: 'Keeping only one lath between two joints. Two laths already form a ring.', catches: ['Keeps one lath between two joints'] },
    { name: 'Pairs of laths in a row', in: { joints: 4, laths: [[0, 1], [2, 1], [1, 2], [2, 3], [3, 2]] }, breaks: 'Looking at the joints and not at the laths on the way back. The second lath to the same joint closes a ring.', catches: ['Keeps one lath between two joints'] },
    { name: 'Branches at a ring', in: { joints: 7, laths: [[0, 1], [1, 2], [2, 0], [1, 3], [2, 4], [4, 5], [4, 6]] }, breaks: 'Forgetting branches at the other joints of the ring. After melting they all stand on the same joint.', catches: ['Adds the worths of the branches'] },
    { name: 'A small figure, by chance', size: 300, make: 'random', breaks: 'Trying all orders of cutting. Three hundred laths can be left in more ways than anybody can count.', catches: ['try-all-cuts', 'Counts all laths of a ring'] },
    { name: 'One long row', size: 49999, make: (r, n) => ({ joints: n + 1, laths: upTo(n).map((i) => [i, i + 1]) }), breaks: 'A function that calls itself for each joint, or a new walk for each lath. Every lath here carries all that is above it.', catches: ['try-all-cuts', 'take-out-each-lath'] },
    { name: 'A tall ladder', size: 74998, make: (r, n) => { const k = Math.max(1, Math.floor(n / 3)); return { joints: 2 * k + 1, laths: [[0, 1], [0, 2], ...upTo(k - 1).flatMap((i) => [[2 * i + 1, 2 * i + 3], [2 * i + 2, 2 * i + 4], [2 * i + 1, 2 * i + 2]]), [2 * k - 1, 2 * k]] } }, breaks: 'Melting one ring after the other with a new search each time. Here 25,000 rings are joined to one another.', catches: ['try-all-cuts', 'take-out-each-lath'] },
    { name: 'Most laths, by chance', size: 100000, make: 'worst', breaks: 'Looking for each lath whether it holds something. Many do, and many lie on rings.', catches: ['try-all-cuts', 'take-out-each-lath', 'Adds the worths of the branches'] },
  ],
  random: (r, n) => {
    const joints = n ? Math.max(2, Math.floor(n * 0.8)) : r.int(2, 6), more = n ? Math.max(0, n - joints + 1) : r.int(0, 3)
    const turn = ([a, b]) => (r.int(0, 1) ? [a, b] : [b, a])
    return { joints, laths: [...upTo(joints - 1).map((i) => turn([r.int(0, i), i + 1])), ...upTo(more).map(() => { const a = r.int(0, joints - 1); return [a, (a + r.int(1, Math.max(1, joints - 1))) % joints] }).filter(([a, b]) => a !== b)] }
  },
  worst: (n) => {
    const joints = Math.max(2, Math.ceil(n / 2)), half = Math.max(1, Math.floor(joints / 2))
    return { joints, laths: [...upTo(joints - 1).map((i) => [i + 1 < half ? i : (i * 7919) % (i + 1), i + 1]), ...upTo(n - joints + 1).map((i) => { const a = (i * 31) % half; return [a, half > 1 ? (a + 1 + (i % Math.min(9, half - 1))) % half : 1] })] }
  },
  approaches: [{ code: { js: `
function mast(joints, laths) {
  const links = Array.from({ length: joints }, () => []);
  laths.forEach(([a, b], i) => {
    links[a].push([b, i]);
    links[b].push([a, i]);
  });
  const order = new Int32Array(joints).fill(-1), low = new Int32Array(joints);
  const worth = new Int32Array(joints), place = new Int32Array(joints);
  const way = [[0, -1]];                             //@ begin
  let next = 1;
  order[0] = 0;
  while (way.length) {
    const [v, by] = way.at(-1);
    if (place[v] < links[v].length) {
      const [to, i] = links[v][place[v]++];
      if (i === by) continue;
      if (order[to] < 0) {
        order[to] = low[to] = next++;                //@ enter
        way.push([to, i]);
      } else if (order[to] < order[v]) {
        low[v] = Math.min(low[v], order[to]);        //@ ring
        worth[v] ^= 1;                               //@ ring
      }
      continue;
    }
    way.pop();
    if (!way.length) break;
    const up = way.at(-1)[0];
    if (low[v] > order[up]) {
      worth[up] ^= worth[v] + 1;                     //@ carry
    } else {
      worth[up] ^= worth[v] ^ 1;                     //@ melt
      low[up] = Math.min(low[up], low[v]);           //@ melt
    }
  }
  return worth[0];                                   //@ end
}
` } }],
}
