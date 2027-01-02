// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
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
const spread = (n) => range(0, n).map((i) => 1 + Math.floor((i * 999999) / Math.max(1, n - 1)))
export default {
  level: 'very hard',
  sections: ['binary-trees', 'design'],
  call: {
    name: 'pullUp',
    takes: {
      root: { type: 'tree', label: 'Medicines, level by level', min: 1, max: 1000000, least: 1, upTo: 100000, most: 12 },
      asked: { type: 'int[]', label: 'Numbers that are asked for', min: 1, max: 1000000, least: 1, upTo: 200000, most: 6 },
    },
    gives: 'tree',
    valid({ root }) {
      const kids = kidsOf(root), waiting = [[0, 0, Infinity]]
      for (const [i, low, high] of waiting) {
        if (root[i] <= low || root[i] >= high) return `This is no search tree, ${root[i]} stands in the wrong place. Smaller numbers belong on the left, larger ones on the right, and no number comes twice.`
        const [l, r] = kids[i]
        if (l !== null) waiting.push([l, low, root[i]])
        if (r !== null) waiting.push([r, root[i], high])
      }
    },
  },
  examples: [
    { in: { root: [46, 21, 73, 9, 34, 60, 88], asked: [34, 65, 9] }, out: [9, null, 60, 34, 73, 21, 46, null, 88], why: 'First 34 is turned up twice, over 21 and over 46. 65 is missing, and the way down ends at 60, so 60 goes to the top. 9 is the last one and ends as the root.' },
    { in: { root: [5, 2, 9], asked: [9, 2, 9] }, out: [9, 2, null, null, 5], why: '9 comes up, then 2, then 9 again. At the end 2 hangs on the left of 9, and 5 between the two.' },
    { in: { root: [70, 60, null, 50, null, 40, null, 30], asked: [30] }, out: [30, null, 70, 60, null, 50, null, 40], why: '30 is turned over 40, 50, 60 and 70, one after the other. Each of them goes down by one level, and the chain is as long as before.' },
  ],
  hidden: [
    { name: 'A single medicine', in: { root: [6], asked: [2, 6, 9] }, breaks: 'Expecting a node above, or a neighbour on both sides. There is only 6, and it stays the root.' },
    { name: 'Smaller and larger than all', in: { root: [30, 20, 50, null, 25, 40], asked: [60, 10] }, breaks: 'Doing nothing for a missing number. The way to 60 ends at 50, and the way to 10 at 20.', catches: ['Leaves the tree alone if the number is missing'] },
    { name: 'The farther neighbour', in: { root: [20, 10, 50], asked: [22] }, breaks: 'Pulling up the number that is closest. 20 is closer to 22, but the way down goes on from there and ends at 50.', catches: ['Pulls up the closest number if one is missing'] },
    { name: 'The neighbours have changed', in: { root: [20, 10, 50], asked: [50, 22] }, breaks: 'Searching in the tree of the beginning. 50 is the root by now, so the way to 22 ends at 20.', catches: ['Looks for missing numbers in the first tree'] },
    { name: 'Asked for twice', in: { root: [40, 20, 60, 10, 30], asked: [10, 30, 60, 10] }, breaks: 'Believing the first question for 10. It is the last one as well, so 10 ends at the top.', catches: ['Counts only the first question for a number'] },
    { name: 'A large branch in between', in: { root: [90, 20, null, 10, 50, null, null, 40, 70], asked: [20] }, breaks: 'Losing the branch between 20 and 90. All three of its nodes have to change over to the left of 90.' },
    { name: 'Most are never asked for', in: { root: [50, 20, 80, 10, 40, 60, 90, null, null, 30], asked: [60] }, breaks: 'Arranging the others anew. Who was never asked for stands to the others as at the beginning.', catches: ['Forgets how the others stood'] },
    { name: 'A short chain', in: { root: [15, 25, 35, 45, 55].flatMap((v, i) => (i ? [null, v] : [v])), asked: [55, 15] }, breaks: 'Turning in pairs, the upper two nodes first. That makes flatter trees, but it is another rule.', catches: ['Turns in pairs'] },
    { name: 'Three levels up', in: { root: [80, 40, null, 20, 60, null, null, 50], asked: [50, 45] }, breaks: 'Turning only once for each question. 50 has to go up three times until nobody is above it.', catches: ['Turns only once for each question'] },
    { name: 'Two thousand in a chain', size: 2000, make: (r, n) => ({ root: treeFrom(spread(n), (lo, hi) => hi), asked: range(0, n + (n >> 1)).map((i) => 1 + Math.floor(((i % n) * 999999) / Math.max(1, n - 1))) }), breaks: 'Turning in pairs, or only once. Each question goes to the very end of the chain.', catches: ['Turns in pairs', 'Turns only once for each question'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Mistakes with missing numbers, and with those that come several times. Both are among 200,000 questions.', near: ['turn-by-turn: python'] },
    { name: 'Largest size, a chain from below', size: 100000, make: 'worst', breaks: 'Doing every turn. What is asked for next has always gone down to the end of the chain.', catches: ['turn-by-turn', 'insert-by-last-question'] },
    { name: 'Largest size, a chain that bends', size: 100000, make: (r, n) => {
      const all = spread(n)
      return { root: treeFrom(all, (lo, hi) => ((n - hi + lo) % 2 ? lo : hi)), asked: r.list(2 * n, (i) => all[i % n]) }
    }, breaks: 'Expecting a chain to go to one side only. This one changes sides at each node, until the first round of questions has straightened it.', catches: ['turn-by-turn', 'insert-by-last-question'] },
    { name: 'Largest size, only a few are wanted', size: 100000, make: (r, n) => {
      const all = spread(n)
      return { root: treeFrom(all, (lo) => lo), asked: r.list(2 * n, () => all[r.int(Math.max(0, n - 20), n - 1)]) }
    }, breaks: 'Inserting all numbers one by one into an empty tree. Nearly 100,000 were never asked for and still hang in one chain.', catches: ['insert-by-last-question'] },
    { name: 'Largest size, only missing numbers', size: 100000, make: (r, n) => ({ root: treeFrom(range(1, n + 1).map((i) => 2 * i), (lo, hi) => hi), asked: r.list(2 * n, (i) => 2 * (i % n) + 1) }), breaks: 'Searching for a missing number along the whole chain. None of the 200,000 odd numbers is in the tree.', catches: ['turn-by-turn', 'insert-by-last-question'] },
  ],
  random(r, n) {
    if (n !== undefined && n >= 60) {
      const all = spread(n)
      return { root: treeFrom(all, r.int), asked: r.list(2 * n, () => (r.chance(0.9) ? r.pick(all) : r.int(1, 1000000))) }
    }
    const all = r.shuffle(range(1, 21)).slice(0, n === undefined ? r.int(1, 9) : Math.min(20, n)).sort((a, b) => a - b), chain = r.chance(0.3)
    return { root: treeFrom(all, (lo, hi) => (chain && r.chance(0.8) ? r.pick([lo, hi]) : r.int(lo, hi))), asked: r.list(r.int(1, 5), () => (r.chance(0.7) ? r.pick(all) : r.int(1, 21))) }
  },
  worst: (n) => ({ root: treeFrom(spread(n), (lo, hi) => hi), asked: range(0, 2 * n).map((i) => 1 + Math.floor(((i % n) * 999999) / Math.max(1, n - 1))) }),
  approaches: [{ code: { js: `
function pullUp(root, asked) {
  const places = levelOrder(root);
  const numbers = places.map((node) => node.value).sort((a, b) => a - b);   //@ begin
  const last = lastQuestions(places, numbers, asked);
  const nodes = numbers.map((number) => new TreeNode(number));
  const edge = [];
  for (let i = 0; i < nodes.length; i++) {
    while (edge.length && last[edge.at(-1)] < last[i]) {
      nodes[i].left = nodes[edge.pop()];     //@ take
    }
    if (edge.length) nodes[edge.at(-1)].right = nodes[i];   //@ hang
    edge.push(i);                            //@ edge
  }
  return nodes[edge[0]];                     //@ done
}

function levelOrder(root) {
  const places = [root];
  for (const node of places) {
    if (node.left) places.push(node.left);
    if (node.right) places.push(node.right);
  }
  return places;
}

function lastQuestions(places, numbers, asked) {
  const last = new Int32Array(numbers.length);
  places.forEach((node, place) => {
    last[find(numbers, node.value)] = -place;   //@ begin
  });
  asked.forEach((number, k) => {
    let i = find(numbers, number);           //@ ask
    if (numbers[i] !== number) {
      if (i === numbers.length || (i > 0 && last[i - 1] < last[i])) {   //@ missing
        i--;                                 //@ before
      }
    }
    last[i] = k + 1;                         //@ note
  });
  return last;
}

function find(numbers, number) {
  let low = 0, high = numbers.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (numbers[middle] < number) low = middle + 1;
    else high = middle;
  }
  return low;
}
` } }],
}
