// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'allSelections',
    takes: { nums: { type: 'int[]', label: 'Weights', min: 1, max: 99, least: 0, upTo: 10, most: 4 } },
    gives: 'int[][]',
    valid: ({ nums }) => (new Set(nums).size < nums.length ? 'Weights: each number may come only once.' : undefined),
  },
  examples: [
    { in: { nums: [5, 20, 10] }, out: [[], [5], [20], [5, 20], [10], [5, 10], [20, 10], [5, 20, 10]], why: 'One empty selection, three with one weight, three with two and one with all three. Together that is 8.' },
    { in: { nums: [8, 3] }, out: [[], [8], [3], [8, 3]], why: 'Each of the two is either on the scale or not: 2 · 2 = 4.' },
    { in: { nums: [] }, out: [[]], why: 'With an empty box you can still do one thing: put nothing on the scale. So the answer holds one empty list.' },
  ],
  hidden: [
    { name: 'One weight', in: { nums: [7] }, breaks: 'Code that stores the list of chosen numbers itself.', catches: ['Stores the list of chosen numbers itself', 'Leaves out the empty selection'] },
    { name: 'Lightest and heaviest', in: { nums: [99, 1] }, breaks: 'Code that lists the same selection once for each order.', catches: ['Lists the same selection once for each order', 'Stores the list of chosen numbers itself', 'Leaves out the empty selection'] },
    { name: 'Three in falling order', in: { nums: [9, 6, 2] }, breaks: 'Code that takes only numbers that stand side by side.', catches: ['Takes only numbers that stand side by side', 'Lists the same selection once for each order', 'Stores the list of chosen numbers itself', 'Leaves out the empty selection'] },
    { name: 'One is the sum of the others', in: { nums: [4, 6, 10] }, breaks: 'Code that leaves out the empty selection.', catches: ['Takes only numbers that stand side by side', 'Lists the same selection once for each order', 'Stores the list of chosen numbers itself', 'Leaves out the empty selection'] },
    { name: 'Four weights', in: { nums: [3, 12, 1, 40] }, breaks: 'Code that takes only numbers that stand side by side, or that lists the same selection once for each order.', catches: ['Takes only numbers that stand side by side', 'Lists the same selection once for each order', 'Stores the list of chosen numbers itself', 'Leaves out the empty selection'] },
    { name: 'Seven weights', in: { nums: [1, 2, 4, 8, 16, 32, 64] }, breaks: 'Code that stores the list of chosen numbers itself, or that leaves out the empty selection.', catches: ['Takes only numbers that stand side by side', 'Lists the same selection once for each order', 'Stores the list of chosen numbers itself', 'Leaves out the empty selection'] },
    { name: 'Ten weights, 1,024 selections', in: { nums: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1] }, breaks: 'Code that takes only numbers that stand side by side, or that lists the same selection once for each order.', catches: ['Takes only numbers that stand side by side', 'Lists the same selection once for each order', 'Stores the list of chosen numbers itself', 'Leaves out the empty selection'] },
  ],
  same: 'any order inside too',
  random: (r, n = r.int(0, 4)) => ({ nums: r.shuffle(upTo(40)).slice(0, n).map((x) => x + 1) }),
  approaches: [{ code: { js: `
function allSelections(nums) {
  const selections = [];
  for (let mask = 0; mask < 1 << nums.length; mask++) {    //@ begin
    const selection = [];
    for (let i = 0; i < nums.length; i++) {
      if (mask >> i & 1) selection.push(nums[i]);          //@ read choose
    }
    selections.push(selection);                            //@ write
  }
  return selections;                                       //@ end
}
` } }],
}
