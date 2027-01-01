// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const kidsOf = (cells) => {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (let side = 0; side < 2; side++, at++) if (at < cells.length && cells[at] !== null) kids[i][side] = at })
  return kids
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
export default {
  level: 'hard',
  sections: ['binary-trees'],
  call: {
    name: 'insertAll',
    takes: { values: { type: 'int[]', label: 'Values in the order of arrival', min: -1000000000, max: 1000000000, least: 1, upTo: 10000, most: 10 } },
    gives: 'tree',
    valid({ values }) {
      const twice = values.find((x, i) => values.length < 100 && values.indexOf(x) !== i)
      return twice === undefined ? undefined : `Values: ${twice} arrives twice, but all values have to be different.`
    },
  },
  same(got, want, { values }) {
    const { values: read, even } = readTree(got ?? []), sorted = [...values].sort((a, b) => a - b)
    return even && read.length === sorted.length && read.every((x, i) => x === sorted[i])
  },
  examples: [
    { in: { values: [10, 20, 30, 40, 50, 35] }, out: [30, 20, 40, 10, null, 35, 50], why: 'Without any care everything would hang on the right of 10, in five levels. Here there are three, and no two sides differ by more than one.' },
    { in: { values: [1, 2, 3, 4, 5, 6, 7] }, out: [4, 2, 6, 1, 3, 5, 7], why: 'Values in rising order would give a chain of seven levels. Three are enough here.' },
    { in: { values: [5, 9] }, out: [5, null, 9], why: 'One level against none is allowed. 9 with 5 on its left would be right as well.' },
  ],
  cases: [
    { name: 'One value', in: { values: [8] } },
    { name: 'Three falling values', in: { values: [9, 6, 2] } },
    { name: 'Inner side, left then right', in: { values: [30, 10, 20] } },
    { name: 'Inner side, right then left', in: { values: [10, 30, 20] } },
    { name: 'A part has to change sides', in: { values: [50, 30, 60, 20, 40, 10] } },
    { name: 'Inner side with parts below', in: { values: [50, 20, 60, 10, 40, 70, 30] } },
    { name: 'From both ends to the middle', in: { values: [1, 10, 2, 9, 3, 8, 4, 7, 5, 6] } },
    { name: 'Two double turns, one above the other', in: { values: [1, 8, 7, 5, 4, 3, 6, 2] } },
    { name: 'Balanced without a turn', in: { values: [4, 2, 6, 1, 3, 5, 7] } },
    { name: 'Falling from the largest to the smallest', in: { values: [1000000000, 5, 0, -5, -70, -1000000000] } },
  ],
  large: [1000, 10000],
  random(r, n = r.int(3, 10)) {
    let x = -10
    const sorted = r.list(n, () => { x += r.int(1, 8); return x })
    return { values: r.chance(0.3) ? sorted : r.shuffle(sorted) }
  },
  worst: (n) => ({ values: range(0, n) }),
  approaches: [{ code: { js: `
function insertAll(values) {
  let root = null;
  for (const value of values) root = insert(root, value);
  return root;                                          //@ done
}

function insert(node, value) {
  if (!node) return measure(new TreeNode(value));       //@ new
  if (value < node.value) {
    node.left = insert(node.left, value);               //@ left
  } else {
    node.right = insert(node.right, value);             //@ right
  }
  measure(node);                                        //@ check
  const lean = height(node.left) - height(node.right);  //@ check
  if (lean > 1) {
    if (height(node.left.left) < height(node.left.right)) {
      node.left = turnLeft(node.left);                  //@ left-inner
    }
    return turnRight(node);                             //@ left-outer
  }
  if (lean < -1) {
    if (height(node.right.right) < height(node.right.left)) {
      node.right = turnRight(node.right);               //@ right-inner
    }
    return turnLeft(node);                              //@ right-outer
  }
  return node;
}

function height(node) {
  return node ? node.height : 0;
}

function measure(node) {
  node.height = 1 + Math.max(height(node.left), height(node.right));
  return node;
}

function turnRight(node) {
  const top = node.left;
  node.left = top.right;
  top.right = measure(node);
  return measure(top);
}

function turnLeft(node) {
  const top = node.right;
  node.right = top.left;
  top.left = measure(node);
  return measure(top);
}
` } }],
}
