// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const sumOf = (xs) => xs.reduce((s, x) => s + x, 0)
export default {
  level: 'medium',
  sections: ['bits'],
  call: {
    name: 'canBalance',
    takes: { weights: { type: 'int[]', label: 'Kilos of each thing', min: 1, max: 100, least: 1, upTo: 200, most: 6 } },
    gives: 'bool',
  },
  examples: [
    { in: { weights: [3, 2, 4, 2, 5] }, out: true, why: '16 kilos in all, 8 for each bag: 3 + 5 on one side, 2 + 4 + 2 on the other.' },
    { in: { weights: [2, 6, 2] }, out: false, why: 'The total is 10, but 5 cannot be made. The 6 alone is too much, and without it there are only 4.' },
    { in: { weights: [4, 1, 6] }, out: false, why: 'The total is 11. With whole kilos two equal halves are not possible.' },
  ],
  hidden: [
    { name: 'Only one thing', in: { weights: [4] }, breaks: 'Code that only asks whether the total is even.', catches: ['Only asks whether the total is even'] },
    { name: 'Two equal things', in: { weights: [7, 7] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'One weighs as much as all others', in: { weights: [1, 9, 3, 5] }, breaks: 'Code that cuts the list at one place, without mixing.', catches: ['Cuts the list at one place, without mixing'] },
    { name: 'One is heavier than all others', in: { weights: [2, 12, 3, 1] }, breaks: 'Code that marks from left to right and uses things twice.', catches: ['Only asks whether the total is even', 'Marks from left to right and uses things twice'] },
    { name: 'Heaviest first goes wrong', in: { weights: [3, 3, 2, 2, 2] }, breaks: 'Code that puts the heaviest thing left into the lighter bag.', catches: ['Puts the heaviest thing left into the lighter bag'] },
    { name: 'Even total, no way', in: { weights: [4, 4, 4, 6] }, breaks: 'Code that only asks whether the total is even.', catches: ['Only asks whether the total is even'] },
    { name: 'The halves lie mixed in the list', in: { weights: [1, 6, 5, 2] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Six times the same', in: { weights: [3, 3, 3, 3, 3, 3] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Five times the same', in: { weights: [2, 2, 2, 2, 2] }, breaks: 'Code that only asks whether the total is even.', catches: ['Only asks whether the total is even'] },
    { name: 'Five different things', in: { weights: [2, 3, 4, 5, 6] }, breaks: 'Code that puts the heaviest thing left into the lighter bag.', catches: ['Puts the heaviest thing left into the lighter bag', 'Cuts the list at one place, without mixing'] },
    { name: 'Random, size 200', size: 200, make: 'random', breaks: 'Code that does much more than it has to. This is the largest size there is.' },
    { name: 'Hardest, size 200', size: 200, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Left or right for each thing” runs out of time here.', catches: ['left-or-right-for-each', 'Only asks whether the total is even'] },
  ],
  random: (r, n) => {
    if (n) return { weights: r.ints(n, 1, 100) }
    const weights = r.ints(r.int(2, 6), 1, r.pick([3, 6]))
    return { weights: sumOf(weights) % 2 && r.chance(0.7) ? [...weights.slice(1), weights[0] + 1] : weights }
  },
  worst: (n) => ({ weights: upTo(n).map((i) => (i ? 100 : 98)) }),
  approaches: [{ code: { js: `
function canBalance(weights) {
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (total % 2 === 1) return false;     //@ half odd
  let reach = 1n;                        //@ begin
  for (const w of weights) {
    const moved = reach << BigInt(w);    //@ move
    reach = reach | moved;               //@ lay
  }
  return ((reach >> BigInt(total / 2)) & 1n) === 1n;   //@ end
}
` } }],
}
