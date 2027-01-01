// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  sections: ['search-trees', 'binary-trees'],
  call: {
    name: 'fewestSteps',
    takes: { counts: { type: 'int[]', label: 'How often each card is needed', min: 0, max: 10000, least: 1, upTo: 2000, most: 6 } },
    gives: 'int',
  },
  examples: [
    { in: { counts: [9, 7, 8, 3, 5] }, out: 66, why: 'Card 2 on top, 0 and 4 below it, then 1 and 3: 8 + 2 · (9 + 5) + 3 · (7 + 3). With card 0 on top it would be 73, although it is needed most often.' },
    { in: { counts: [4, 4, 4] }, out: 20, why: 'The middle card on top takes 4 steps in a day, the two below it take 8 each.' },
    { in: { counts: [8, 4, 2, 1] }, out: 26, why: 'All in one line, card 0 on top: 8 + 2 · 4 + 3 · 2 + 4 · 1. A flat tree would need 27.' },
    { in: { counts: [5] }, out: 5, why: 'A single card is found in one step, five times a day.' },
  ],
  hidden: [
    { name: 'A single card', in: { counts: [1] }, breaks: 'Counting steps from 0. The card on top is one step as well.', catches: ['Counts no step for the card on top'] },
    { name: 'Cards nobody needs', in: { counts: [0, 0, 3, 0] }, breaks: 'Dividing by the sum or leaving out cards. Those without searches cost nothing, wherever they hang.' },
    { name: 'The middle is hardly needed', in: { counts: [9, 1, 9] }, breaks: 'Always hanging the middle card on top. Then the two frequent ones need two steps each time.', catches: ['Always hangs the middle card on top'] },
    { name: 'Nearly the same', in: { counts: [5, 6, 5, 8, 1] }, breaks: 'Hanging the most frequent card on top. Card 3 leaves three cards on its left and a single one on its right.', catches: ['Hangs the most frequent card on top', 'Balances the searches on both sides'] },
    { name: 'Three that matter', in: { counts: [6, 6, 7] }, breaks: 'Trying only the two posts of the gate. The best top lies between them here.', catches: ['Tries only the two posts of the gate'] },
    { name: 'Half as often each time', in: { counts: [32, 16, 8, 4, 2, 1] }, breaks: 'Wanting a flat tree. Here one of the best is a single line, six cards deep.', catches: ['Always hangs the middle card on top'] },
    { name: 'Thirty cards', size: 30, make: (r, n) => ({ counts: r.ints(n, 0, 99) }), breaks: 'Working out the same stretch again and again. Without notes even thirty cards take far too long.', catches: ['every-tree'] },
    { name: 'Largest size, all alike', size: 2000, make: (r, n) => ({ counts: Array(n).fill(10000) }), want: () => 199640000, breaks: 'Trying each card of a stretch as its top. With 2,000 cards these are 1,300 million tries.', catches: ['every-tree', 'every-top', 'Hangs the most frequent card on top'] },
    { name: 'Largest size, often and never', size: 2000, make: (r, n) => ({ counts: r.list(n, () => (r.chance(0.1) ? r.int(5000, 10000) : 0)) }), breaks: 'Limits for the top that are too narrow. With many cards that nobody needs the best top jumps far.', catches: ['every-tree', 'every-top', 'Tries only the two posts of the gate'] },
    { name: 'Largest size, by chance', size: 2000, make: 'random', breaks: 'Any rule that chooses the top without looking at the parts below. And trying each card takes too long.', catches: ['every-tree', 'every-top', 'Hangs the most frequent card on top', 'Balances the searches on both sides', 'Always hangs the middle card on top'] },
  ],
  random: (r, n) => (n ? { counts: r.ints(n, 0, 10000) } : { counts: r.ints(r.int(1, 6), 0, 9) }),
  worst: (n) => ({ counts: upTo(n).map((i) => (i * 7919) % 10001) }),
  approaches: [{ code: { js: `
function fewestSteps(counts) {
  const n = counts.length, before = [0];
  for (const count of counts) before.push(before[before.length - 1] + count);
  const cost = Array.from({ length: n + 2 }, () => new Array(n + 1).fill(0));   //@ begin
  let below = new Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    const root = new Array(n + 1).fill(0);
    cost[i][i + 1] = counts[i]; root[i + 1] = i;           //@ alone
    for (let end = i + 2; end <= n; end++) {
      let top = root[end - 1];                             //@ gate
      let best = cost[i][top] + cost[top + 1][end];
      for (let k = top + 1; k <= below[end]; k++) {
        const made = cost[i][k] + cost[k + 1][end];
        if (made < best) { best = made; top = k; }
      }
      root[end] = top;                                     //@ best
      cost[i][end] = best + before[end] - before[i];       //@ all
    }
    below = root;
  }
  return cost[0][n];                                       //@ end
}
` } }],
}
