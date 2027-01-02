// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['dp-advanced'],
  call: {
    name: 'leastWork',
    takes: { sizes: { type: 'int[]', label: 'Rows of A, then all columns', min: 1, max: 100, least: 2, upTo: 201, most: 6 } },
    gives: 'int',
  },
  examples: [
    { in: { sizes: [2, 1, 3, 5, 4] }, out: 43, why: 'Four tables: A 2×1, B 1×3, C 3×5, D 5×4. First B times C for 15, then D to it for 20, and A last for 8.' },
    { in: { sizes: [10, 2, 10, 2] }, out: 80, why: 'B times C first costs 2 · 10 · 2 = 40, then A times that 10 · 2 · 2 = 40. From the left it would be 200 + 200.' },
    { in: { sizes: [7, 9] }, out: 0, why: 'There is only one table, so nothing has to be multiplied.' },
  ],
  hidden: [
    { name: 'Two tables, one way', in: { sizes: [3, 4, 5] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'All sizes are equal', in: { sizes: [2, 2, 2, 2, 2] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'From the left is right', in: { sizes: [1, 2, 3, 4, 5] }, breaks: 'Code that gets rid of the largest size first.', catches: ['Gets rid of the largest size first'] },
    { name: 'From the right is right', in: { sizes: [6, 5, 4, 3, 1] }, breaks: 'Code that multiplies from left to right.', catches: ['Multiplies from left to right', 'Gets rid of the largest size first'] },
    { name: 'Two pairs, then both together', in: { sizes: [5, 9, 1, 9, 5] }, breaks: 'Code that only splits off the first or the last table.', catches: ['Multiplies from left to right', 'Always takes the cheapest next step', 'Only splits off the first or the last table'] },
    { name: 'Two groups of different length', in: { sizes: [4, 6, 1, 5, 2, 7] }, breaks: 'Code that always takes the cheapest next step.', catches: ['Multiplies from left to right', 'Always takes the cheapest next step', 'Only splits off the first or the last table'] },
    { name: 'One narrow place in the middle', in: { sizes: [9, 8, 1, 8, 9, 9] }, breaks: 'Code that only splits off the first or the last table, or that gets rid of the largest size first.', catches: ['Multiplies from left to right', 'Always takes the cheapest next step', 'Gets rid of the largest size first', 'Only splits off the first or the last table'] },
    { name: 'The cheapest first step is a trap', in: { sizes: [2, 1, 5, 3] }, breaks: 'Code that always takes the cheapest next step, or that multiplies from left to right.', catches: ['Multiplies from left to right', 'Always takes the cheapest next step'] },
    { name: 'The largest size first is a trap', in: { sizes: [3, 9, 8, 1] }, breaks: 'Code that gets rid of the largest size first, or that multiplies from left to right.', catches: ['Multiplies from left to right', 'Gets rid of the largest size first'] },
    { name: 'Narrow at both ends', in: { sizes: [1, 7, 6, 8, 1] }, breaks: 'Code that only splits off the first or the last table, or that always takes the cheapest next step.', catches: ['Multiplies from left to right', 'Always takes the cheapest next step', 'Only splits off the first or the last table'] },
    { name: 'Random, size 200', size: 200, make: 'random', breaks: 'Ways that are right but too slow. “Try every last multiplication” runs out of time here.', catches: ['every-last-step', 'Multiplies from left to right', 'Always takes the cheapest next step', 'Gets rid of the largest size first', 'Only splits off the first or the last table'] },
    { name: 'Hardest, size 200', size: 200, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every last multiplication” runs out of time here.', catches: ['every-last-step', 'Multiplies from left to right', 'Always takes the cheapest next step', 'Gets rid of the largest size first', 'Only splits off the first or the last table'] },
  ],
  random: (r, n) => ({ sizes: r.ints(n ? n + 1 : r.int(3, 6), 1, n ? 100 : 9) }),
  worst: (n) => ({ sizes: upTo(n + 1).map((i) => 10 + ((i * 37) % 91)) }),
  approaches: [{ code: { js: `
function leastWork(sizes) {
  const n = sizes.length - 1;
  const best = Array.from({ length: n }, () => new Array(n).fill(0));   //@ begin
  for (let size = 2; size <= n; size++) {        //@ size
    for (let i = 0; i + size <= n; i++) {
      const j = i + size - 1;
      let least = Infinity;
      for (let k = i; k < j; k++) {
        const last = sizes[i] * sizes[k + 1] * sizes[j + 1];
        least = Math.min(least, best[i][k] + best[k + 1][j] + last);   //@ split
      }
      best[i][j] = least;
    }
  }
  return best[0][n - 1];                         //@ end
}
` } }],
}
