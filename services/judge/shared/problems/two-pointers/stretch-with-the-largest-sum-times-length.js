// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const bestOfShort = (profits, days) => Math.max(...profits.slice(0, days), ...range(1, days + 1).map((k) => {
  let sum = 0, top = -Infinity
  profits.forEach((x, i) => { sum += x - (i >= k ? profits[i - k] : 0); if (i >= k - 1 && sum > top) top = sum })
  return top * k
}))
export default {
  level: 'very hard',
  sections: ['arrays', 'dp-advanced'],
  call: {
    name: 'bestWorth',
    takes: { profits: { type: 'int[]', label: 'Profit of each day', min: -10000, max: 10000, least: 1, upTo: 200000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { profits: [-1, -1, -2, 6, -1, -1, -2] }, out: 12, why: 'The day with 6 and the two days behind it earn 6 - 1 - 1 = 4. Three days make 4 · 3 = 12. The best day alone is worth only 6.' },
    { in: { profits: [2, 1, -1, 3] }, out: 20, why: 'All four days together earn 5, and 5 · 4 = 20.' },
    { in: { profits: [-4, -2, -7] }, out: -2, why: 'Every day loses. The best period is the second day alone, because a longer one loses more and counts it more often.' },
  ],
  hidden: [
    { name: 'One day with a loss', in: { profits: [-3] }, breaks: 'Beginning with a best worth of 0. A period needs one day at least, and this one loses 3.', catches: ['Returns 0 when every day loses'] },
    { name: 'Losses and a day without profit', in: { profits: [-5, 0, -2] }, breaks: 'Treating 0 like a loss or like nothing at all. The middle day alone is worth 0, and that is the most.' },
    { name: 'A loss that pays off', in: { profits: [-1, 3, -1] }, breaks: 'Believing that either the best sum or the whole row wins. Two days that earn 2 are worth 4, and both of these are worth 3.', catches: ['Takes the period with the best sum', 'Compares only the best sum and the whole row'] },
    { name: 'The first day is worth its loss', in: { profits: [-5, 9, 7] }, breaks: 'Beginning anew when the first two days are worth less than the second one alone. With the third day all three are worth 33.', catches: ['Goes on only while the worth grows', 'Starts only at the lowest place so far'] },
    { name: 'A start above the lowest place', in: { profits: [2, -3, 3] }, breaks: 'Starting where the sum so far is lowest. Two places earlier the profit is smaller, but the period has three days.', catches: ['Starts only at the lowest place so far', 'Takes the period with the best sum'] },
    { name: 'Worse, and then better again', in: { profits: [6, 10, -6, -1] }, breaks: 'Moving the end on only as long as the worth grows. It goes 6, 32, 30 and then 36.', catches: ['Stops at the first end that is worse'] },
    { name: 'The same sums again and again', in: { profits: [4, -4, 4, -4, 4] }, breaks: 'Keeping the first of several equal sums as the best. The profit is always 4, but it can take one day, three or five.', catches: ['Takes the period with the best sum'] },
    { name: 'Good days at both ends', in: { profits: [9, -5, -6, 5] }, breaks: 'Stepping round a loss in the middle. All four days earn only 3, and still nothing is worth more than 3 · 4 = 12.', catches: ['Goes on only while the worth grows', 'Starts only at the lowest place so far', 'Stops at the first end that is worse'] },
    { name: 'A day without profit in between', in: { profits: [1, 0, 1] }, breaks: 'Leaving out a 0 because it adds nothing. It adds a day, and three days that earn 2 are worth 6.' },
    { name: 'Nothing but one good day', in: { profits: [-9, -8, 9, -8, -9] }, breaks: 'Making a period longer just because length counts. Every neighbour takes nearly everything away.' },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Looking at every period. Nobody can say beforehand where the best one lies.', catches: ['every-period', 'Takes the period with the best sum', 'Multiplies in 32 bits'] },
    { name: 'Largest size, every day the most', size: 200000, make: (r, n) => ({ profits: Array(n).fill(10000) }), want: ({ profits }) => 10000 * profits.length ** 2, breaks: 'Multiplying in 32 bits. All days together are worth 400 trillion.', catches: ['every-period', 'Multiplies in 32 bits'] },
    { name: 'Largest size, every day the largest loss', size: 200000, make: (r, n) => ({ profits: Array(n).fill(-10000) }), want: () => -10000, breaks: 'Trying every period although all of them lose, or answering 0.', catches: ['every-period'] },
    { name: 'Largest size, a thousand small hills', size: 200000, make: (r, n) => ({ profits: range(0, n).map((i) => (i % 200 < 5 ? r.int(1, 60) : -30)) }), want: ({ profits }) => bestOfShort(profits, 15), breaks: 'Trying all starts that are lower than everything before: here that is nearly every place. Or climbing to the next top, because each hill has a best period of its own.', catches: ['every-period', 'only-the-corners'] },
    { name: 'Largest size, down, up and down', size: 200000, make: (r, n) => { const up = Math.min(10, n >> 2), all = n >> 1; return { profits: range(0, n).map((i) => (i >= (n - up) >> 1 && i < ((n - up) >> 1) + up ? Math.ceil(all / up) : -1)) } }, want: () => 50005 ** 2, breaks: 'Comparing 100,000 starts with 100,000 ends. Each start has another best end, one step before the last one.', catches: ['every-period', 'only-the-corners', 'Multiplies in 32 bits'] },
  ],
  random(r, n = r.int(1, 8)) {
    if (n > 20) return { profits: r.ints(n, -10000, 10000) }
    const most = r.pick([2, 5, 9]), down = r.pick([0, 1, 3])
    return { profits: r.list(n, () => Math.max(-most, r.int(-most, most) - down)) }
  },
  worst: (n) => ({ profits: range(0, n).map((i) => (i === n >> 1 ? 1 : -1)) }),
  approaches: [{ code: { js: `
function bestWorth(profits) {
  let top = profits[0];
  for (const profit of profits) if (profit > top) top = profit;
  if (top <= 0) return top;                                     //@ loss
  const sums = [0], low = [], high = [], n = profits.length;
  for (const profit of profits) sums.push(sums[sums.length - 1] + profit);   //@ sums
  for (let i = 0; i <= n; i++) {
    if (!low.length || sums[i] < sums[low[low.length - 1]]) low.push(i);   //@ low
  }
  for (let i = n; i >= 0; i--) {
    if (!high.length || sums[i] > sums[high[high.length - 1]]) high.push(i);   //@ high
  }
  high.reverse();

  let best = 0;
  const todo = [[0, low.length - 1, 0, high.length - 1]];
  while (todo.length > 0) {
    const [first, last, left, right] = todo.pop();
    if (first > last) continue;
    const middle = (first + last) >> 1, a = low[middle];        //@ middle
    let most = -Infinity, partner = left;                       //@ middle
    for (let k = left; k <= right; k++) {
      const worth = (sums[high[k]] - sums[a]) * (high[k] - a);  //@ try
      if (worth > most) {
        most = worth;                                           //@ try
        partner = k;                                            //@ try
      }
    }
    if (most > best) best = most;
    todo.push([first, middle - 1, left, partner]);              //@ split
    todo.push([middle + 1, last, partner, right]);              //@ split
  }
  return best;                                                  //@ done
}
` } }],
}
