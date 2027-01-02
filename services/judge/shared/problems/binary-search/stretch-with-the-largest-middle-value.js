// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const byChance = (r, n) => r.ints(n, -10000, 10000)
const inBlocks = (r, n, k) => range(0, n).map((i) => { const d = i % (3 * k); return d < k >> 1 || (d >= (k >> 1) + k - 1 && d < 2 * k - 1) ? r.int(5000, 10000) : r.int(-10000, -5000) })
export default {
  level: 'hard',
  sections: ['arrays', 'sorting'],
  call: {
    name: 'warmestStay',
    takes: {
      noons: { type: 'int[]', label: 'Temperatures at noon', min: -10000, max: 10000, least: 1, upTo: 100000, most: 8 },
      k: { type: 'int', label: 'Shortest stay, in days', min: 1, max: 100000, most: 8 },
    },
    gives: 'int',
    valid: ({ noons, k }) => (k > noons.length ? 'The shortest stay is longer than the list of days.' : undefined),
  },
  examples: [
    { in: { noons: [20, 15, 13, 25, 29, 11, 17], k: 4 }, out: 20, why: 'The first five days in order are 13, 15, 20, 25, 29, with 20 in the middle. All stays of four days are worse: 15, 15, 13 and 17.' },
    { in: { noons: [14, 3, 9, 12], k: 4 }, out: 9, why: 'Only the whole list is long enough. In order it is 3, 9, 12, 14. The two in the middle are 9 and 12, and the lower one counts.' },
    { in: { noons: [-9, -3, -7, -5, -8], k: 2 }, out: -5, why: 'The stay from the second to the fourth day has -7, -5, -3. Any two days in a row have a -7 or something colder as the lower one.' },
  ],
  hidden: [
    { name: 'A single day', in: { noons: [-50], k: 1 }, breaks: 'Beginning with 0 as the best so far. The only stay has -50.' },
    { name: 'All days needed', in: { noons: [26, 11, 18, 24, 15, 30], k: 6 }, breaks: 'Taking the higher one of the two in the middle. They are 18 and 24, and 18 counts.', catches: ['Takes the higher one of two middle days', 'Needs one day more than k'] },
    { name: 'Two warm days at the beginning', in: { noons: [30, 28, 5, 6, 27, 4], k: 2 }, breaks: 'Forgetting the sum 0 before the first day. The best stay begins right there.', catches: ['Never begins on the first day', 'Takes the higher one of two middle days'] },
    { name: 'Three are better than two', in: { noons: [7, 1, 6, 2], k: 2 }, breaks: 'Looking at stays of exactly k days. With two days the lower one counts, and next to each warm day there is a cold one.', catches: ['Looks at stays of exactly k days', 'Never begins on the first day'] },
    { name: 'One hot day', in: { noons: [1, 2, 30, 3, 1], k: 3 }, breaks: 'Forgetting how long a stay has to be. One day alone has the best middle value, but it is too short.', catches: ['Forgets the shortest stay', 'Needs one day more than k'] },
    { name: 'Exactly k days', in: { noons: [4, 9, 26, 25, 24, 6, 3], k: 3 }, breaks: 'Going one day too far back. The three warm days are enough, and each further day is cold.', catches: ['Needs one day more than k', 'Forgets the shortest stay'] },
    { name: 'All days alike', in: { noons: [8, 8, 8, 8], k: 2 }, breaks: 'Counting only days that are warmer than the guess, and not those that are just as warm.' },
    { name: 'Warm days on both sides of a cold spell', in: { noons: [3, 16, 18, 5, 1, 7, 20, 17, 2], k: 4 }, breaks: 'Stopping at k + 1 days. Only the seven days from the first warm one to the last have more warm than cold ones.', catches: ['Looks at stays of k and k + 1 days', 'Looks at stays of exactly k days'] },
    { name: 'Coldest and hottest', in: { noons: [-10000, 10000, -10000, 10000, 10000, -10000], k: 3 }, breaks: 'A search that leaves out the lowest or the highest value. Both occur here.' },
    { name: 'Six hundred days with cold spells', size: 600, make: (r, n) => { const k = Math.min(40, (n >> 2) * 2); return { noons: inBlocks(r, n, k), k } }, breaks: 'Stopping at a few days more than k. With k = 40 the best stay has 79 days, 40 of them warm.', catches: ['Looks at stays of k and k + 1 days'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ noons: byChance(r, n), k: Math.max(1, n >> 2) }), breaks: 'Putting every stay in order. There are billions of them, and the shortest has 25,000 days.', catches: ['every-stay', 'Forgets the shortest stay'] },
    { name: 'Largest size, short stays', size: 100000, make: (r, n) => ({ noons: byChance(r, n), k: 5 }), breaks: 'Letting each stay grow to the last day. With at least five days that still makes almost 5 billion stays.', catches: ['every-stay'] },
    { name: 'Largest size, warm and cold in turn', size: 100000, make: (r, n) => ({ noons: range(0, n).map((i) => (i % 2 ? r.int(-10000, -5000) : r.int(5000, 10000))), k: 1000 > n >> 1 ? n >> 1 : 1000 }), breaks: 'Looking at stays of exactly k days. With 1,000 days half of them are cold, with 1,001 the warm ones win.', catches: ['every-stay', 'Looks at stays of exactly k days'] },
    { name: 'Largest size, one long cold spell', size: 100000, make: (r, n) => { const k = (n >> 2) * 2; return { noons: inBlocks(r, n, k), k } }, breaks: 'Leaving out the longest stays that can matter. Here it is one of 99,999 days, with 50,000 warm ones.', catches: ['every-stay', 'Looks at stays of k and k + 1 days'] },
    { name: 'Largest size, colder every day', size: 100000, make: 'worst', want: ({ noons, k }) => noons[k >> 1], breaks: 'Moving every new day past all others. Each one is the coldest so far and belongs at the very front of the list.', catches: ['every-stay', 'Takes the higher one of two middle days'] },
  ],
  random(r, n) {
    if (n > 8) return { noons: byChance(r, n), k: r.int(1, n) }
    const days = n ?? r.int(1, 8), top = r.pick([3, 9, 30])
    return { noons: r.ints(days, r.pick([0, -top]), top), k: r.int(1, days) }
  },
  worst(n) { return { noons: range(0, n).map((i) => 10000 - Math.floor((i * 20000) / n)), k: Math.max(1, n >> 3) } },
  approaches: [{ code: { js: `
function warmestStay(noons, k) {
  const values = [...noons].sort((a, b) => a - b);    //@ sort
  let lo = 0, hi = values.length - 1;                 //@ sort
  while (lo < hi) {
    const middle = (lo + hi + 1) >> 1;
    if (canReach(noons, k, values[middle])) lo = middle;   //@ guess yes
    else hi = middle - 1;                             //@ no
  }
  return values[lo];                                  //@ done
}

function canReach(noons, k, guess) {
  const sums = [0];
  let low = 0;
  for (let last = 1; last <= noons.length; last++) {
    sums.push(sums[last - 1] + (noons[last - 1] >= guess ? 1 : -1));
    if (last < k) continue;
    low = Math.min(low, sums[last - k]);              //@ low
    if (sums[last] > low) return true;                //@ found
  }
  return false;                                       //@ never
}
` } }],
}
