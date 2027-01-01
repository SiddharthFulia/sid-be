// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  sections: ['dp-grids'],
  call: {
    name: 'leastEffort',
    takes: { piles: { type: 'int[]', label: 'Kilos in each pile', min: 1, max: 1000, least: 1, upTo: 1000, most: 6 } },
    gives: 'int',
  },
  examples: [
    { in: { piles: [6, 3, 5, 2, 4] }, out: 46, why: '6 + 3 = 9 on the left. On the right 2 + 4 = 6 and then 5 + 6 = 11. The last rake joins 9 and 11 for 20. That is 9 + 6 + 11 + 20 = 46.' },
    { in: { piles: [1, 2, 3, 4] }, out: 19, why: 'From the left: 1 + 2 = 3, then 3 + 3 = 6, then 6 + 4 = 10. Together 19.' },
    { in: { piles: [7] }, out: 0, why: 'There is only one pile already.' },
  ],
  cases: [
    { name: 'Two piles, one rake', in: { piles: [3, 8] } },
    { name: 'Six equal piles', in: { piles: [2, 2, 2, 2, 2, 2] } },
    { name: 'Each pile heavier than the last', in: { piles: [1, 2, 4, 8, 16] } },
    { name: 'Each pile lighter than the last', in: { piles: [9, 7, 4, 2, 1] } },
    { name: 'One heavy pile in the middle', in: { piles: [2, 1, 20, 1, 3] } },
    { name: 'Heavy at both ends', in: { piles: [9, 1, 1, 1, 9] } },
    { name: 'The lightest two are far apart', in: { piles: [1, 8, 7, 2] } },
    { name: 'Fair halves are a trap', in: { piles: [4, 1, 1, 3, 1] } },
    { name: 'The heaviest piles of all', in: { piles: [1000, 1000, 1, 1000] } },
  ],
  large: [9, 1000],
  random: (r, n) => ({ piles: r.ints(n ?? r.int(3, 6), 1, n ? 1000 : r.pick([9, 20])) }),
  worst: (n) => ({ piles: upTo(n).map((i) => 1 + ((i * 377) % 1000)) }),
  approaches: [{ code: { js: `
function leastEffort(piles) {
  const n = piles.length, sums = [0];
  for (const kilos of piles) sums.push(sums.at(-1) + kilos);
  const best = piles.map(() => new Array(n).fill(0));
  const cut = piles.map((_, i) => new Array(n).fill(i));   //@ begin
  for (let long = 2; long <= n; long++) {
    for (let i = 0; i + long <= n; i++) {
      const j = i + long - 1, last = Math.min(cut[i + 1][j], j - 1);
      let least = Infinity;
      for (let k = cut[i][j - 1]; k <= last; k++) {      //@ between
        const effort = best[i][k] + best[k + 1][j];
        if (effort >= least) continue;
        least = effort;                                  //@ keep
        cut[i][j] = k;
      }
      best[i][j] = least + sums[j + 1] - sums[i];
    }
  }
  return best[0][n - 1];                                 //@ end
}
` } }],
}
