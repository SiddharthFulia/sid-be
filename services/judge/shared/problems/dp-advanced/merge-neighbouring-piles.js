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
  hidden: [
    { name: 'Two piles, one rake', in: { piles: [3, 8] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Six equal piles', in: { piles: [2, 2, 2, 2, 2, 2] }, breaks: 'Code that rakes from left to right.', catches: ['Rakes from left to right'] },
    { name: 'Each pile heavier than the last', in: { piles: [1, 2, 4, 8, 16] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Each pile lighter than the last', in: { piles: [9, 7, 4, 2, 1] }, breaks: 'Code that rakes from left to right.', catches: ['Rakes from left to right'] },
    { name: 'One heavy pile in the middle', in: { piles: [2, 1, 20, 1, 3] }, breaks: 'Code that takes the two lightest piles, wherever they lie.', catches: ['Rakes from left to right', 'Takes the two lightest piles, wherever they lie'] },
    { name: 'Heavy at both ends', in: { piles: [9, 1, 1, 1, 9] }, breaks: 'Code that cuts where both sides weigh almost the same.', catches: ['Rakes from left to right', 'Cuts where both sides weigh almost the same'] },
    { name: 'The lightest two are far apart', in: { piles: [1, 8, 7, 2] }, breaks: 'Code that takes the two lightest piles, wherever they lie.', catches: ['Rakes from left to right', 'Takes the two lightest piles, wherever they lie'] },
    { name: 'Fair halves are a trap', in: { piles: [4, 1, 1, 3, 1] }, breaks: 'Code that cuts where both sides weigh almost the same.', catches: ['Rakes from left to right', 'Takes the two lightest piles, wherever they lie', 'Cuts where both sides weigh almost the same'] },
    { name: 'The heaviest piles of all', in: { piles: [1000, 1000, 1, 1000] }, breaks: 'Code that always rakes the two lightest neighbours together.', catches: ['Always rakes the two lightest neighbours together', 'Rakes from left to right'] },
    { name: 'Random, size 1,000', size: 1000, make: 'random', breaks: 'Ways that are right but too slow. “Try every order of raking” and “The least effort for each part of the row” run out of time here in some languages.', catches: ['every-order', 'least-for-each-part: python', 'Always rakes the two lightest neighbours together', 'Rakes from left to right', 'Takes the two lightest piles, wherever they lie', 'Cuts where both sides weigh almost the same'], near: ['least-for-each-part: js'] },
    { name: 'Hardest, size 1,000', size: 1000, make: 'worst', breaks: '“Try every order of raking” and “The least effort for each part of the row” run out of time here in some languages.', catches: ['every-order', 'least-for-each-part: python', 'Always rakes the two lightest neighbours together', 'Rakes from left to right', 'Takes the two lightest piles, wherever they lie', 'Cuts where both sides weigh almost the same'], near: ['least-for-each-part: js'] },
  ],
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
