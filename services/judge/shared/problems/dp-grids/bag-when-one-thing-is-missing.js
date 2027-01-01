// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  sections: ['offline-methods'],
  call: {
    name: 'bestBags',
    takes: {
      stones: { type: 'int[][]', label: 'Stones [grams, points]', min: 1, max: 1000000, least: 1, upTo: 1000, most: 6, width: 2 },
      days: { type: 'int[][]', label: 'Days [missing, limit]', min: 0, max: 1000, least: 1, upTo: 160000, most: 5, width: 2 },
    },
    gives: 'int[]',
    valid: ({ stones, days }) => (stones.some((s) => s[0] > 1000) ? 'A stone weighs 1 to 1,000 grams.' : days.some((d) => d[0] >= stones.length) ? 'The missing stone must be one of the list, counted from 0.' : undefined),
  },
  examples: [
    { in: { stones: [[5, 6], [5, 9], [2, 7], [1, 5], [4, 13]], days: [[1, 7], [2, 7], [4, 5], [3, 6]] }, out: [25, 18, 12, 20], why: 'Without stone 1 the stones 2, 3 and 4 fill the bag: 7 + 5 + 13. Without stone 2 the stones 3 and 4 are best. Without stone 4 it is 7 + 5, more than stone 1 alone. On the last day the stones 2 and 4 give 7 + 13.' },
    { in: { stones: [[3, 7], [3, 7], [4, 8]], days: [[0, 6], [2, 6]] }, out: [8, 14], why: 'If one of the two equal stones is away, the other one alone gives 7, and stone 2 is better. On day 1 both are there.' },
    { in: { stones: [[2, 30]], days: [[0, 5], [0, 0]] }, out: [0, 0], why: 'The only stone is away, so the bag stays empty.' },
  ],
  hidden: [
    { name: 'A bag for nothing', in: { stones: [[1, 5], [2, 3]], days: [[0, 0], [1, 0]] }, breaks: 'A table that begins at 1 gram. With a limit of 0 the bag stays empty.' },
    { name: 'A twin takes its place', in: { stones: [[4, 9], [4, 9], [3, 5]], days: [[0, 4], [1, 4], [2, 8]] }, breaks: 'Taking a stone back out of the full table. The number 9 at 4 grams holds stone 0 or stone 1, and without one of them it is still 9.', catches: ['Takes the stone back out of the full table'] },
    { name: 'Two small ones instead', in: { stones: [[6, 20], [3, 9], [3, 10]], days: [[0, 6], [1, 6]] }, breaks: 'Leaving a hole where the missing stone was. Two other stones fill these 6 grams.', catches: ['Takes the stone back out of the full table'] },
    { name: 'Back at the fork', in: { stones: [[2, 3], [2, 4]], days: [[0, 4], [1, 4]] }, breaks: 'Going on with the same bag after the first half. Stone 1 was put in for day 0 and must not be in there for day 1.', catches: ['Goes down both halves with the same bag'] },
    { name: 'One from the front, one from the back', in: { stones: [[3, 8], [2, 5], [4, 9]], days: [[1, 7]] }, breaks: 'Looking only at the stones before the missing one, or only at those behind it. The best bag has one of each.', catches: ['Takes the better side instead of both'] },
    { name: 'Five grams and one gram', in: { stones: [[5, 9], [1, 2], [1, 3]], days: [[1, 6]] }, breaks: 'Giving each side half of the limit. Here the front needs 5 of the 6 grams.', catches: ['Shares only in the middle of the limit'] },
    { name: 'Only one of each', in: { stones: [[2, 7], [5, 1]], days: [[1, 6]] }, breaks: 'Going up through the weights. Then stone 0 is packed three times and gives 21.', catches: ['Walks up through the weights and packs stones twice'] },
    { name: 'The first and the last one', in: { stones: [[2, 5], [2, 9], [2, 4]], days: [[0, 2], [2, 2]] }, breaks: 'Counting the stones from 1. The last one has the number 2 here.', catches: ['Counts the missing stone from 1'] },
    { name: 'The same stone for weeks', in: { stones: [[1, 2], [3, 9], [2, 5]], days: [[1, 3], [0, 5], [1, 2], [1, 3], [0, 4]] }, breaks: 'Keeping only one day for each stone, or returning the answers in the order in which they were found.' },
    { name: 'Largest size, by chance', size: 160000, make: 'random', breaks: 'Packing a new bag for each day. 160,000 tables with a million steps each do not get done.', catches: ['each-day-anew', 'from-both-ends: python'] },
    { name: 'Largest size, light stones', size: 160000, make: (r, n) => { const k = Math.max(1, Math.min(1000, Math.ceil(n / 50))); return { stones: r.list(k, () => [r.int(1, 3), r.int(1, 1000000)]), days: r.list(n, () => [r.int(0, k - 1), 1000]) } }, breaks: 'A fast way that counts on heavy stones. Here every stone goes through the whole table.', catches: ['each-day-anew', 'from-both-ends: python'] },
    { name: 'Largest size, one stone is always away', size: 160000, make: (r, n) => { const k = Math.max(1, Math.min(1000, Math.ceil(n / 50))); return { stones: r.list(k, () => [r.int(1, 1000), 1000000]), days: r.list(n, () => [k - 1, r.int(900, 1000)]) } }, breaks: 'Packing anew although the same stone is away. One table answers all 160,000 days here.', catches: ['each-day-anew', 'from-both-ends: python'] },
  ],
  random(r, n) {
    const k = n ? Math.max(1, Math.min(1000, Math.ceil(n / 50))) : r.int(1, 6), top = n ? 1000 : r.int(4, 12)
    return { stones: r.list(k, () => [r.int(1, n ? 1000 : 6), r.int(1, n ? 1000000 : 20)]), days: r.list(n || r.int(1, 5), () => [r.int(0, k - 1), r.int(n ? 900 : 0, top)]) }
  },
  approaches: [{ code: { js: `
function bestBags(stones, days) {
  let width = 1;
  const asked = stones.map(() => []);
  days.forEach(([missing, limit], day) => {
    asked[missing].push(day);
    width = Math.max(width, limit + 1);
  });
  const best = new Array(days.length).fill(0);

  function pack(bag, lo, hi) {
    const more = bag.slice();
    for (let i = lo; i < hi; i++) {                          //@ pack
      const [g, points] = stones[i];
      for (let w = width - 1; w >= g; w--) {
        more[w] = Math.max(more[w], more[w - g] + points);
      }
    }
    return more;
  }

  function go(lo, hi, bag) {
    if (hi - lo === 1) {
      for (const day of asked[lo]) best[day] = bag[days[day][1]];   //@ leaf
      return;
    }
    const mid = (lo + hi) >> 1;
    go(lo, mid, pack(bag, mid, hi));                         //@ left
    go(mid, hi, pack(bag, lo, mid));                         //@ right
  }

  go(0, stones.length, new Array(width).fill(0));            //@ begin
  return best;                                               //@ end
}
` } }],
}
