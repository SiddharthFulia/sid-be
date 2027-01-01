// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['hashing', 'tree-techniques'],
  call: {
    name: 'kindsOfBoxes',
    takes: { inside: { type: 'int[]', label: 'The box around each box', min: -1, max: 99998, least: 1, upTo: 100000, most: 10 } },
    gives: 'int',
    valid: ({ inside }) => { const i = inside.findIndex((p, i) => (i ? p < 0 || p >= i : p !== -1)); return i < 0 ? null : i ? `box ${i} must lie in a box with a smaller number` : 'nothing is around box 0, so the list begins with -1' },
  },
  examples: [
    { in: { inside: [-1, 0, 0, 1, 1, 4, 2, 2, 6] }, out: 4, why: 'Empty boxes, boxes with one empty box, the boxes 1 and 2, and box 0. Box 1 and box 2 both hold an empty box and a box with an empty one.' },
    { in: { inside: [-1, 0, 0, 1, 1, 2, 5] }, out: 5, why: 'Box 1 holds two empty boxes side by side, box 2 holds one in the other. Both contain two boxes, but shaking does not make them equal.' },
    { in: { inside: [-1, 0, 0, 0, 0] }, out: 2, why: 'Four empty boxes of one kind, and the box around them.' },
  ],
  hidden: [
    { name: 'One box', in: { inside: [-1] }, breaks: 'Asking for the box around box 0. There is none, and the empty box alone is one kind.' },
    { name: 'One in the other', in: { inside: [-1, 0, 1, 2] }, breaks: 'Counting how many boxes lie directly in each. Three of them hold exactly one, and still no two are alike.' },
    { name: 'The same in another order', in: { inside: [-1, 0, 0, 1, 1, 2, 2, 3, 6] }, breaks: 'Comparing what is in two boxes from left to right.', catches: ['Keeps the order of the boxes'] },
    { name: 'Two and one', in: { inside: [-1, 0, 0, 1, 1, 2] }, breaks: 'Noting which kinds are in a box but not how many of each. Two empty boxes are more than one.', catches: ['Forgets how often a kind is inside'] },
    { name: 'Side by side, or one in the other', in: { inside: [-1, 0, 0, 1, 2, 2, 3] }, breaks: 'Comparing how many boxes are inside in all. It is two in both of them.', catches: ['Compares only how many boxes are inside'] },
    { name: 'The difference lies two levels down', in: { inside: [-1, 0, 0, 1, 2, 3, 3, 4, 7] }, breaks: 'Looking at the sizes of the boxes directly inside. Here both hold one box with two more, and only in there they differ.', catches: ['Looks at the sizes one level down'] },
    { name: 'Equal sums', in: { inside: [-1, 0, 1, 1, 0, 4, 5] }, breaks: 'Adding the numbers of the kinds because a sum does not care about the order. Two empty boxes give 1 + 1, one box of the second kind gives 2.', catches: ['Adds up the numbers of the kinds'] },
    { name: 'Numbers that run together', size: 18, make: (r, n) => ({ inside: [-1, 0, 0, 1, 2, 2, 2, 1, ...range(7, n - 1)] }), breaks: 'Writing the list as a text without gaps. Kind 1 and kind 11 read 111, and so do three boxes of kind 1.', catches: ['Writes the list without gaps'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Comparing each box with an example of every kind found so far. There are many thousands of them.', catches: ['every-example'] },
    { name: 'Largest size, one in the other', size: 100000, make: (r, n) => ({ inside: range(-1, n - 1) }), breaks: 'Writing each box down in full, with everything in it. The texts would have 10 billion letters together.', catches: ['every-example'] },
    { name: 'Largest size, all in one', size: 100000, make: (r, n) => ({ inside: range(-1, n - 1).map((_, i) => (i ? 0 : -1)) }), breaks: 'Searching a list again for each box in it. Box 0 holds 99,999 of them.' },
    { name: 'Largest size, long with short sides', size: 100000, make: (r, n) => ({ inside: range(0, n).map((i) => (i ? Math.max(0, i - r.int(1, 4)) : -1)) }), breaks: 'Recursion, and comparing in pairs. The boxes are packed thousands of levels deep, and nearly every box that is not empty has a kind of its own.', catches: ['every-example'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ inside: range(0, n).map((i) => (i ? r.int(Math.max(0, i - 60), i - 1) : -1)) }),
  worst: (n) => ({ inside: range(0, n).map((i) => (i ? Math.floor((((i * 617) % 1000) / 1000) * i) : -1)) }),
  approaches: [{ code: { js: `
function kindsOfBoxes(inside) {
  const held = inside.map(() => []);
  const kinds = new Map();                               //@ begin
  for (let i = inside.length - 1; i >= 0; i--) {
    const key = held[i].sort((a, b) => a - b).join(' '); //@ sort
    if (!kinds.has(key)) {
      kinds.set(key, kinds.size + 1);                    //@ new
    }
    if (i > 0) {
      held[inside[i]].push(kinds.get(key));              //@ hand
    }
  }
  return kinds.size;                                     //@ end
}
` } }],
}
