// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['two-pointers', 'stacks-and-queues'],
  call: {
    name: 'longestClaim',
    takes: { sales: { type: 'int[]', label: 'Sales per month', min: 0, max: 100000, least: 1, upTo: 50000, most: 9 } },
    gives: 'int',
  },
  examples: [
    { in: { sales: [6, 8, 3, 5, 2, 7, 4, 1] }, out: 5, why: 'Month 0 had 6 and month 5 had 7. Month 1 with 8 is out of reach, and from month 2 it goes on to month 6: that is only 4.' },
    { in: { sales: [9, 7, 4, 2] }, out: 0, why: 'It only went down. There is no honest pair of two months.' },
    { in: { sales: [5, 1, 1, 1, 5] }, out: 4, why: 'The last month was as good as the first. That is not less, so the poster may say 4 months.' },
    { in: { sales: [7, 2, 9, 3, 1] }, out: 2, why: 'From the 7 to the 9 it is 2 months, and from the 2 to the 3 as well. Nothing reaches further.' },
  ],
  cases: [
    { name: 'A single month', in: { sales: [4] } },
    { name: 'All months the same', in: { sales: [3, 3, 3, 3] } },
    { name: 'Always up', in: { sales: [1, 2, 4, 8] } },
    { name: 'The first month was the best', in: { sales: [9, 2, 5, 1, 6, 3] } },
    { name: 'The last month was the worst', in: { sales: [5, 6, 7, 4, 1] } },
    { name: 'The lowest month is not the best start', in: { sales: [4, 6, 3, 5, 0, 2] } },
    { name: 'The best month is not the best end', in: { sales: [2, 9, 4, 3, 2] } },
    { name: 'Only the last step goes up', in: { sales: [8, 6, 5, 0, 1] } },
    { name: 'Zeros at both ends', in: { sales: [0, 5, 3, 0] } },
    { name: 'The largest numbers', in: { sales: [100000, 0, 99999, 100000, 1] } },
  ],
  large: [1000, 50000],
  random: (r, n = r.int(1, 9)) => {
    const top = n > 9 ? 100000 : 9, rough = n > 9 ? r.pick([200, 5000, 30000]) : 4
    return { sales: range(0, n).map((i) => Math.max(0, Math.min(top, Math.round(top * (1 - i / n)) + r.int(-rough, rough)))) }
  },
  worst: (n) => ({ sales: range(0, n).map((i) => 2 * (n - i) - 2) }),
  approaches: [{ code: { js: `
function longestClaim(sales) {
  const pile = [];
  for (let i = 0; i < sales.length; i++) {
    if (!pile.length || sales[i] < sales[pile.at(-1)]) {   //@ low
      pile.push(i);                                    //@ keep
    }
  }
  let best = 0;
  for (let j = sales.length - 1; j >= 0; j--) {
    while (pile.length && sales[pile.at(-1)] <= sales[j]) {       //@ end-at
      best = Math.max(best, j - pile.pop());           //@ match
    }
  }
  return best;                                         //@ end
}
` } }],
}
