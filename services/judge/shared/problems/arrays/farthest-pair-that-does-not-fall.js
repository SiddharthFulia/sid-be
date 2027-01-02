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
  hidden: [
    { name: 'A single month', in: { sales: [4] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'All months the same', in: { sales: [3, 3, 3, 3] }, breaks: 'Code that wants the later month to be larger.', catches: ['Wants the later month to be larger'] },
    { name: 'Always up', in: { sales: [1, 2, 4, 8] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'The first month was the best', in: { sales: [9, 2, 5, 1, 6, 3] }, breaks: 'Code that starts only from the first month.', catches: ['Goes from the worst month to the best month behind it', 'Takes the longest time without any month going down', 'Starts only from the first month'] },
    { name: 'The last month was the worst', in: { sales: [5, 6, 7, 4, 1] }, breaks: 'Code that goes from the worst month to the best month behind it.', catches: ['Goes from the worst month to the best month behind it'] },
    { name: 'The lowest month is not the best start', in: { sales: [4, 6, 3, 5, 0, 2] }, breaks: 'Code that takes the longest time without any month going down.', catches: ['Goes from the worst month to the best month behind it', 'Takes the longest time without any month going down'] },
    { name: 'The best month is not the best end', in: { sales: [2, 9, 4, 3, 2] }, breaks: 'Code that wants the later month to be larger, or that takes the longest time without any month going down.', catches: ['Goes from the worst month to the best month behind it', 'Takes the longest time without any month going down', 'Wants the later month to be larger'] },
    { name: 'Only the last step goes up', in: { sales: [8, 6, 5, 0, 1] }, breaks: 'Code that starts only from the first month.', catches: ['Starts only from the first month'] },
    { name: 'Zeros at both ends', in: { sales: [0, 5, 3, 0] }, breaks: 'Code that goes from the worst month to the best month behind it, or that wants the later month to be larger.', catches: ['Goes from the worst month to the best month behind it', 'Takes the longest time without any month going down', 'Wants the later month to be larger'] },
    { name: 'The largest numbers', in: { sales: [100000, 0, 99999, 100000, 1] }, breaks: 'Code that takes the longest time without any month going down, or that goes from the worst month to the best month behind it.', catches: ['Goes from the worst month to the best month behind it', 'Takes the longest time without any month going down'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Ways that are right but too slow. “Compare every pair of months” runs out of time here in Python.', catches: ['every-pair: python', 'Goes from the worst month to the best month behind it', 'Takes the longest time without any month going down', 'Starts only from the first month'], near: ['every-pair: js, java, cpp'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Compare every pair of months” runs out of time here in Python.', catches: ['every-pair: python'], near: ['every-pair: js, java, cpp'] },
  ],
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
