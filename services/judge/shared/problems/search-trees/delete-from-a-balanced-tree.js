// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const kidsOf = (cells) => {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (let side = 0; side < 2; side++, at++) if (at < cells.length && cells[at] !== null) kids[i][side] = at })
  return kids
}
const levels = (cells, kids, root) => {
  const out = [], waiting = [root]
  for (const i of waiting) { out.push(i === null ? null : cells[i]); if (i !== null) waiting.push(...kids[i]) }
  while (out.at(-1) === null) out.pop()
  return out
}
const readTree = (cells) => {
  const kids = kidsOf(cells), height = cells.map(() => 0), values = [], open = []
  let node = cells.length ? 0 : null, even = true
  while (node !== null || open.length) {
    while (node !== null) { open.push(node); node = kids[node][0] }
    const i = open.pop()
    values.push(cells[i]); node = kids[i][1]
  }
  for (let i = cells.length - 1; i >= 0; i--) if (cells[i] !== null) {
    const [l, r] = kids[i].map((k) => (k === null ? 0 : height[k]))
    height[i] = 1 + Math.max(l, r)
    if (Math.abs(l - r) > 1) even = false
  }
  return { values, even }
}
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FEWEST = [0, 1], most = (h) => 2 ** h - 1
for (let h = 2; h < 40; h++) FEWEST[h] = FEWEST[h - 1] + FEWEST[h - 2] + 1
const balanced = (values, pick, tall = false) => {
  const n = values.length, cells = [], kids = []
  const grow = (from, size, h) => {
    if (!size) return null
    const ways = [[h - 1, h - 1], [h - 1, h - 2], [h - 2, h - 1]].map(([l, r]) => (l < 0 || r < 0 ? [1, 0] : [Math.max(FEWEST[l], size - 1 - most(r)), Math.min(most(l), size - 1 - FEWEST[r]), l, r])).filter(([lo, hi]) => lo <= hi)
    const [lo, hi, l, r] = ways[tall ? Math.min(ways.length - 1, pick(1, 2)) : pick(0, ways.length - 1)], left = pick(lo, hi), i = cells.length
    cells.push(values[from + left]); kids.push([null, null])
    kids[i][0] = grow(from, left, l)
    kids[i][1] = grow(from + left + 1, size - 1 - left, r)
    return i
  }
  let low = 0, high = 0
  while (most(low) < n) low++
  while (FEWEST[high + 1] <= n) high++
  return levels(cells, kids, grow(0, n, tall ? high : pick(low, high)))
}
export default {
  level: 'hard',
  sections: ['binary-trees'],
  call: {
    name: 'handOutRooms',
    takes: {
      root: { type: 'tree', label: 'Free rooms, level by level', min: 1, max: 1000000, least: 1, upTo: 50000, most: 12 },
      taken: { type: 'int[]', label: 'Rooms the guests take', min: 1, max: 1000000, least: 1, upTo: 50000, most: 6 },
    },
    gives: 'tree',
    valid({ root }) {
      const { values, even } = readTree(root)
      if (values.some((x, i) => i && x <= values[i - 1])) return 'This is no search tree. Smaller numbers belong on the left, larger ones on the right, and no number comes twice.'
      return even ? undefined : 'The tree is not balanced. At one node the two sides differ by more than one level.'
    },
  },
  examples: [
    { in: { root: [412, 306, 528, 215, 331, 503, 640, 107], taken: [503, 640, 306] }, out: [331, 215, 412, 107, null, null, 528], why: 'After 503 and 640 the left side of 412 is two levels deeper, so 306 comes up. When 306 is taken as well, the next larger number, 331, is written into its node.' },
    { in: { root: [70, 40, 90, null, 60], taken: [90] }, out: [60, 40, 70], why: 'With 40 on top the right side would be two levels deeper. So 40 turns first, and then 60 comes up.' },
    { in: { root: [70, 40, 90, 20, 60], taken: [90] }, out: [40, 20, 70, null, null, 60], why: 'Here one turn is enough: 40 comes up, and 60 changes over to 70.' },
    { in: { root: [8], taken: [5, 8, 8] }, out: [], why: 'Room 5 is not free. 8 is taken, and for the last guest it is not there any more.' },
  ],
  hidden: [
    { name: 'A room that was never free', in: { root: [20, 10, 30], taken: [1000000, 30, 30] }, breaks: 'Walking on below an empty place. Room 1,000,000 is not there, and 30 only for the first guest.' },
    { name: 'The deep part lies inside', in: { root: [30, 20, 60, null, null, 45], taken: [20] }, breaks: 'A single turn. It would bring 60 up and leave 30 and 45 in a chain below it.', catches: ['Knows only single turns', 'Takes out as usual and never turns'] },
    { name: 'Both parts equally deep', in: { root: [30, 20, 60, null, null, 45, 80], taken: [20] }, breaks: 'Turning 60 first although it is not needed. One turn brings 60 up and is enough.', catches: ['Turns twice when both parts are equally deep'] },
    { name: 'Two children', in: { root: [40, 20, 60, 10, 30, 50, 70], taken: [40, 20] }, breaks: 'Writing the next smaller number into the node. The task asks for the next larger one: first 50, then 30.', catches: ['Writes in the next smaller number'] },
    { name: 'Turns on two levels', in: { root: [80, 50, 110, 30, 60, 100, 120, 20, 40, null, 70, null, null, null, 130, 10], taken: [100] }, breaks: 'Stopping after the first turn. It brings 120 up, but the whole right side is one level lower now, and 80 leans as well.', catches: ['Stops after the first turn'] },
    { name: 'The left side is the deeper one', in: { root: [4, 2, 5, 1, 3], taken: [4] }, breaks: 'Taking the next smaller number because it saves a turn. The rule always wants the next larger one, here 5.', catches: ['Writes in the next smaller number'] },
    { name: 'The emptied node leans itself', in: { root: [9, 6, 12, 3], taken: [9] }, breaks: 'Checking only the nodes above the one that got a new number. With 12 in it the root has two levels on the left and none on the right.' },
    { name: 'A turn below the number itself', in: { root: [40, 20, 70, 10, null, 60, 90, null, null, null, null, 80], taken: [40] }, breaks: 'Checking only from the node of 40 on. Its next larger number 60 vanishes further down, and there 70 leans.', catches: ['Checks only above the number that was asked for'] },
    { name: 'A next one with a child', in: { root: [40, 20, 70, 10, 30, 50, 90, null, null, null, null, null, 60], taken: [40] }, breaks: 'Dropping what hangs below the next larger number. 60 has to move up when 50 leaves its node.', catches: ['Loses the child of the next larger number'] },
    { name: 'The next one leaves a gap', in: { root: [30, 10, 70, 5, 20, 50, 80, null, null, null, 25, 40, 60], taken: [10, 80, 30] }, breaks: 'Believing that only nodes above 30 can lean. Its next larger number 40 vanishes below 50, and there a turn is due.', catches: ['Checks only above the number that was asked for', 'Loses the child of the next larger number'] },
    { name: 'Two with two children', in: { root: [35, 25, 75, 15, null, 55, 85, null, null, 45, 65], taken: [75, 35] }, breaks: 'Checking from the emptied node upwards only. After 35 is gone, the lean is at a node further down on the right.', catches: ['Checks only above the number that was asked for'] },
    { name: 'All the small ones', in: { root: [4, 2, 6, 1, 3, 5, 7], taken: [1, 2, 3] }, breaks: 'Never turning to the left. Only large numbers stay, so 6 has to come up, and 5 changes over to 4.', catches: ['Takes out as usual and never turns', 'Turns twice when both parts are equally deep'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Measuring whole branches again for each guest. Near the root that is half of the tree each time.', catches: ['measure-anew', 'Stops after the first turn', 'Writes in the next smaller number'] },
    { name: 'Largest size, always the smallest', size: 50000, make: 'worst', breaks: 'Never turning to the left, or measuring everything again. Only 1,000 of 50,000 rooms are left in the end.', catches: ['measure-anew', 'Takes out as usual and never turns'] },
    { name: 'A large one, as tall as allowed', size: 1500, make: (r, n) => {
      const values = range(0, n).map((i) => 1 + Math.floor((i * 999999) / Math.max(1, n - 1)))
      return { root: balanced(values, r.int, true), taken: r.shuffle(values).slice(0, Math.max(1, n >> 1)) }
    }, breaks: 'Stopping after the first turn. In a tree with so few nodes per level a single guest can set off turns up to the root.', catches: ['Stops after the first turn', 'Turns twice when both parts are equally deep'] },
  ],
  random(r, n) {
    if (n !== undefined) {
      const values = range(0, n).map((i) => 1 + Math.floor((i * 999999) / Math.max(1, n - 1)))
      return { root: balanced(values, r.int), taken: r.list(n, () => r.pick(values)) }
    }
    const size = r.int(1, 12), step = r.int(1, 3), values = range(1, size + 1).map((i) => i * step)
    return { root: balanced(values, r.int, r.chance(0.4)), taken: r.list(r.int(1, 5), () => (r.chance(0.9) ? r.pick(values) : r.int(1, 40))) }
  },
  worst: (n) => ({ root: balanced(range(1, n + 1), (a, b) => (a + b) >> 1), taken: range(1, Math.max(2, n - Math.min(1000, n >> 1) + 1)) }),
  approaches: [{ code: { js: `
function handOutRooms(root, taken) {
  measureAll(root);                              //@ measure
  for (const room of taken) root = take(root, room);
  return root;                                   //@ done
}

function measureAll(node) {
  if (!node) return;
  measureAll(node.left);
  measureAll(node.right);
  measure(node);
}

function take(node, room) {
  if (!node) return null;                        //@ missing
  if (room < node.value) {
    node.left = take(node.left, room);           //@ left
  } else if (room > node.value) {
    node.right = take(node.right, room);         //@ right
  } else if (node.left && node.right) {
    let following = node.right;                  //@ next
    while (following.left) following = following.left;
    node.value = following.value;                //@ next
    node.right = take(node.right, node.value);   //@ next
  } else {
    return node.left ?? node.right;              //@ lift
  }
  return balance(node);
}

function balance(node) {
  measure(node);                                 //@ check
  const lean = height(node.left) - height(node.right);   //@ check
  if (lean > 1) {
    if (height(node.left.left) < height(node.left.right)) {
      node.left = turnLeft(node.left);           //@ left-inner
    }
    return turnRight(node);                      //@ left-outer
  }
  if (lean < -1) {
    if (height(node.right.right) < height(node.right.left)) {
      node.right = turnRight(node.right);        //@ right-inner
    }
    return turnLeft(node);                       //@ right-outer
  }
  return node;
}

function height(node) {
  return node ? node.height : 0;
}

function measure(node) {
  node.height = 1 + Math.max(height(node.left), height(node.right));
}

function turnRight(node) {
  const top = node.left;
  node.left = top.right;
  top.right = node;
  measure(node);
  measure(top);
  return top;
}

function turnLeft(node) {
  const top = node.right;
  node.right = top.left;
  top.left = node;
  measure(node);
  measure(top);
  return top;
}
` } }],
}
