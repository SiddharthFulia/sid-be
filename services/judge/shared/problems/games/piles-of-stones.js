// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const xorOf = (piles) => piles.reduce((x, p) => x ^ p, 0)
export default {
  level: 'medium',
  sections: ['bits'],
  call: {
    name: 'beginnerWins',
    takes: { baskets: { type: 'int[]', label: 'Chestnuts in the baskets', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 4 } },
    gives: 'bool',
  },
  examples: [
    { in: { baskets: [1, 2, 5] }, out: true, why: 'Take 2 out of the basket with 5. That leaves 1, 2 and 3, and from there every move can be answered.' },
    { in: { baskets: [1, 2, 3] }, out: false, why: 'If a basket is emptied, two different ones are left and can be made equal. After any other move the second sister also finds a good answer.' },
    { in: { baskets: [4, 4] }, out: false, why: 'Whatever is taken from one basket, the second sister takes from the other. So she always has the last move.' },
  ],
  cases: [
    { name: 'One basket', in: { baskets: [9] } },
    { name: 'Nothing to take', in: { baskets: [0, 0] } },
    { name: 'One basket is empty', in: { baskets: [0, 3, 3] } },
    { name: 'Four baskets with one each', in: { baskets: [1, 1, 1, 1] } },
    { name: 'Four different baskets, lost', in: { baskets: [1, 2, 4, 7] } },
    { name: 'Different, and still lost', in: { baskets: [2, 4, 6] } },
    { name: 'Two pairs that are not neighbours', in: { baskets: [3, 6, 3, 6] } },
    { name: 'One too many', in: { baskets: [8, 7, 14] } },
    { name: 'Only the largest group is alone', in: { baskets: [1, 2, 11] } },
  ],
  large: [20, 100000],
  random(r, size) {
    const n = size ?? r.int(1, 4), baskets = size ? r.ints(n, 0, 536870911) : r.ints(n, 0, 5)
    if (n > 1 && r.chance(0.4)) baskets[n - 1] = xorOf(baskets.slice(0, -1))
    return { baskets }
  },
  worst: (n) => ({ baskets: Array(n).fill(1000000000) }),
  approaches: [{ code: { js: `
function beginnerWins(baskets) {
  let x = 0;                                           //@ begin
  for (const chestnuts of baskets) {
    x ^= chestnuts;                                    //@ take
  }
  return x !== 0;                                      //@ end
}
` } }],
}
