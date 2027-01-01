// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'heaviestRise',
    takes: { weights: { type: 'int[]', label: 'Weights', min: 1, max: 50000, least: 1, upTo: 20000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { weights: [5, 1, 12, 2, 10, 11, 8] }, out: 26, why: '5 + 10 + 11 = 26. The longest rise is 1, 2, 10, 11, but it brings only 24.' },
    { in: { weights: [9, 4, 3] }, out: 9, why: 'After any of them nothing heavier follows. So take the heaviest one alone.' },
    { in: { weights: [3, 3, 4] }, out: 7, why: 'Only one of the two 3 counts, because equal is not heavier.' },
  ],
  cases: [
    { name: 'One weight', in: { weights: [7] } },
    { name: 'Rising all the way', in: { weights: [1, 2, 3, 4, 5] } },
    { name: 'All equal', in: { weights: [6, 6, 6] } },
    { name: 'One heavy weight beats many', in: { weights: [1, 2, 3, 50, 4, 5] } },
    { name: 'Two heavy ones before three light ones', in: { weights: [30, 31, 1, 2, 3] } },
    { name: 'The best one ends early', in: { weights: [10, 20, 30, 1, 2, 3] } },
    { name: 'Two rises that cross', in: { weights: [10, 1, 11, 2, 12, 3] } },
    { name: 'Lightest and heaviest', in: { weights: [1, 50000, 2, 49999] } },
    { name: 'An equal weight comes later', in: { weights: [4, 9, 4, 6, 9] } },
  ],
  large: [1000, 20000],
  random: (r, n = r.int(1, 8)) => ({ weights: r.ints(n, 1, n > 8 ? 50000 : r.pick([5, 12, 30])) }),
  worst: (n) => ({ weights: range(1, n + 1) }),
  approaches: [{ code: { js: `
function heaviestRise(weights) {
  const sorted = [...new Set(weights)].sort((a, b) => a - b);    //@ rank
  const rank = new Map(sorted.map((w, i) => [w, i + 1]));        //@ rank
  const tree = new Array(sorted.length + 1).fill(0);
  let answer = 0;
  for (const weight of weights) {
    let lighter = 0;
    for (let r = rank.get(weight) - 1; r > 0; r -= r & -r) {     //@ ask
      lighter = Math.max(lighter, tree[r]);                      //@ cells
    }
    const total = lighter + weight;                              //@ total
    answer = Math.max(answer, total);
    for (let r = rank.get(weight); r < tree.length; r += r & -r) {   //@ write
      tree[r] = Math.max(tree[r], total);                        //@ write
    }
  }
  return answer;                                                 //@ end
}
` } }],
}
