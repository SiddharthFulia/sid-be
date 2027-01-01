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
  cases: [
    { name: 'Only one thing', in: { weights: [4] } },
    { name: 'Two equal things', in: { weights: [7, 7] } },
    { name: 'One weighs as much as all others', in: { weights: [1, 9, 3, 5] } },
    { name: 'One is heavier than all others', in: { weights: [2, 12, 3, 1] } },
    { name: 'Heaviest first goes wrong', in: { weights: [3, 3, 2, 2, 2] } },
    { name: 'Even total, no way', in: { weights: [4, 4, 4, 6] } },
    { name: 'The halves lie mixed in the list', in: { weights: [1, 6, 5, 2] } },
    { name: 'Six times the same', in: { weights: [3, 3, 3, 3, 3, 3] } },
    { name: 'Five times the same', in: { weights: [2, 2, 2, 2, 2] } },
    { name: 'Five different things', in: { weights: [2, 3, 4, 5, 6] } },
  ],
  large: [40, 200],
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
