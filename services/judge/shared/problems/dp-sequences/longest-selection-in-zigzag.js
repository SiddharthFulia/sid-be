// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'mostPlanks',
    takes: { planks: { type: 'int[]', label: 'Heights of the planks', min: 1, max: 100000, least: 1, upTo: 10000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { planks: [3, 7, 7, 4, 6, 8, 2, 5] }, out: 6, why: '3, 7, 4, 8, 2, 5: up, down, up, down, up. The 6 only lies on the way up to the 8, and the second 7 is no step.' },
    { in: { planks: [9, 4, 6, 5, 5] }, out: 4, why: '9, 4, 6, 5. The first step may go down.' },
    { in: { planks: [3, 3, 3] }, out: 1, why: 'There is no step at all, so only one plank can stay.' },
  ],
  cases: [
    { name: 'One plank', in: { planks: [8] } },
    { name: 'Two of the same height', in: { planks: [6, 6] } },
    { name: 'Only up', in: { planks: [1, 2, 5, 7, 9] } },
    { name: 'Only down', in: { planks: [9, 5, 2] } },
    { name: 'A zigzag already', in: { planks: [3, 8, 2, 9, 1, 7] } },
    { name: 'A flat top', in: { planks: [2, 6, 6, 6, 3] } },
    { name: 'A flat place on a slope', in: { planks: [1, 4, 4, 8, 2] } },
    { name: 'Flat at both ends', in: { planks: [5, 5, 2, 9, 9] } },
    { name: 'Lowest and highest', in: { planks: [100000, 1, 100000, 1, 100000] } },
  ],
  large: [1000, 10000],
  random: (r, n = null) => (n ? { planks: r.ints(n, 1, r.pick([3, 100, 100000])) } : { planks: r.ints(r.int(1, 8), 1, r.pick([3, 5, 9])) }),
  worst: (n) => ({ planks: range(0, n).map((i) => (i % 2 ? 90000 - i : 1 + i)) }),
  approaches: [{ code: { js: `
function mostPlanks(planks) {
  let up = 1, down = 1;                          //@ begin
  for (let i = 1; i < planks.length; i++) {      //@ look
    if (planks[i] > planks[i - 1]) {
      up = down + 1;                             //@ up
    } else if (planks[i] < planks[i - 1]) {
      down = up + 1;                             //@ down
    }
  }
  return Math.max(up, down);                     //@ end
}
` } }],
}
