// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'very hard',
  sections: ['binary-search', 'greedy'],
  call: {
    name: 'leastStrain',
    takes: {
      minutes: { type: 'int[]', label: 'Minutes', min: 1, max: 1000, least: 1, upTo: 40000, most: 8 },
      days: { type: 'int', label: 'Days', min: 1, max: 40000, most: 8 },
    },
    gives: 'long',
    valid: ({ minutes, days }) => (days > minutes.length ? 'There must be a chapter for each day.' : undefined),
  },
  examples: [
    { in: { minutes: [4, 4, 5, 1, 4, 2, 1], days: 4 }, out: 117, why: 'The days take 4, then 4, then 5 1 and then 4 2 1. That makes 16 + 16 + 36 + 49 = 117.' },
    { in: { minutes: [2, 9, 2], days: 2 }, out: 125, why: 'The long chapter shares its day with one of the short ones: 11 · 11 + 2 · 2 = 125.' },
    { in: { minutes: [4, 4, 4], days: 1 }, out: 144, why: 'All 12 minutes on one day, and 12 · 12 = 144.' },
  ],
  hidden: [
    { name: 'One chapter', in: { minutes: [7], days: 1 }, breaks: 'A search for the fee that divides by the number of days less one, or a list that needs two chapters.' },
    { name: 'A day for each chapter', in: { minutes: [3, 8, 5, 8], days: 4 }, breaks: 'A fee that cannot fall to 0. Here every chapter stands alone.' },
    { name: 'All chapters equal', in: { minutes: [6, 6, 6, 6, 6, 6, 6], days: 5 }, breaks: 'Waiting for a fee that gives exactly this number of days. Between 4 and 7 days each day more saves the same, so several numbers are equally good.', catches: ['Takes the fee off for the days it used'] },
    { name: 'One giant among dwarfs', in: { minutes: [2, 3, 1, 60, 2, 4, 1], days: 4 }, breaks: 'Filling each day up to the average. The giant makes the average so high that the days before it are far too full.', catches: ['Fills each day up to the average'] },
    { name: 'Six alike in three days', in: { minutes: [5, 5, 5, 5, 5, 5], days: 3 }, breaks: 'Cutting the longest day into two again and again. The first cut in the middle is not part of the best plan.', catches: ['Halves the longest day'] },
    { name: 'Two long days', in: { minutes: [9, 9, 9, 9, 9, 9, 9, 9], days: 2 }, breaks: 'A fee that is not allowed to grow enough. To bring it down to two days it has to be more than 800 here.', catches: ['Stops at a fee that is too small'] },
    { name: '300 short chapters, 120 days', size: 300, make: (r, n) => ({ minutes: r.ints(n, 1, 2), days: Math.ceil(n * 0.4) }), breaks: 'Taking the fee off for the days of the last try. With short chapters many numbers of days are equally good for one fee.', catches: ['Takes the fee off for the days it used', 'Halves the longest day'] },
    { name: '8,000 chapters, 200 days', size: 8000, make: (r, n) => ({ minutes: r.ints(n, 1, 1000), days: Math.min(200, n) }), breaks: 'Trying all beginnings for each end and each day. That would be more than 6 billion steps.', catches: ['one-row-for-each-day', 'Fills each day up to the average', 'Halves the longest day'] },
    { name: 'Most chapters, 20 days', size: 40000, make: (r, n) => ({ minutes: r.ints(n, 1, 1000), days: Math.min(20, n) }), breaks: 'Keeping the result in 32 bits. Every one of the 20 days has about a million minutes.', catches: ['one-row-for-each-day', 'Keeps the result in 32 bits', 'Stops at a fee that is too small'] },
    { name: 'Most chapters, half as many days', size: 40000, make: 'worst', breaks: 'A row for each day. 600 million entries take seconds, even when each one is found in one step.', catches: ['one-row-for-each-day', 'the-best-start-only-moves-on'] },
    { name: 'Most chapters, all the same length', size: 40000, make: (r, n) => ({ minutes: Array(n).fill(1000), days: Math.ceil(n * 0.7) }), breaks: 'Taking the fee off for the days of the last try. All numbers from 20,000 to 40,000 days are equally good for one fee.', catches: ['one-row-for-each-day', 'the-best-start-only-moves-on', 'Takes the fee off for the days it used'] },
    { name: 'Everything on one day', size: 40000, make: (r, n) => ({ minutes: Array(n).fill(1000), days: 1 }), breaks: 'Too small a number for the largest answer, 1,600,000,000,000,000.', catches: ['Keeps the result in 32 bits', 'Stops at a fee that is too small'] },
    { name: 'Most chapters and most days', size: 40000, make: (r, n) => ({ minutes: r.ints(n, 1, 1000), days: n }), breaks: 'A row for each day, although nothing is left to choose: each chapter has its own day.', catches: ['one-row-for-each-day', 'the-best-start-only-moves-on'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ minutes: r.ints(n, 1, r.int(1, 9)), days: r.int(1, n) }),
  worst: (n) => { let x = 12345; return { minutes: Array.from({ length: n }, () => { x = (x * 1103 + 12347) % 1000003; return 1 + (x % 1000) }), days: Math.ceil(n / 2) } },
  approaches: [{ code: { js: `
function leastStrain(minutes, days) {
  const n = minutes.length, sums = [0];
  for (const m of minutes) sums.push(sums.at(-1) + m);              //@ sums
  const strain = new Float64Array(n + 1), used = new Int32Array(n + 1);
  const starts = new Int32Array(n + 1), since = new Float64Array(n + 1);

  function walk(fee) {
    let now = 0, size = 1;
    for (let end = 1; end <= n; end++) {
      const x = sums[end];
      while (now + 1 < size && since[now + 1] <= x) now++;
      const start = starts[now], last = x - sums[start];
      strain[end] = strain[start] + last * last + fee;
      used[end] = used[start] + 1;
      const height = strain[end] + x * x;
      let first;
      while (true) {
        const s = starts[size - 1], z = sums[s];
        first = Math.ceil((height - strain[s] - z * z) / (2 * (x - z)));
        if (first > since[size - 1]) break;
        size--;
      }
      starts[size] = end;
      since[size++] = first;
    }
  }

  let low = 0, high = Math.floor(sums[n] ** 2 / Math.max(1, days - 1)) + 1, best = 0;
  while (low <= high) {
    const fee = Math.floor((low + high) / 2);
    walk(fee);
    best = Math.max(best, strain[n] - fee * days); //@ keep
    if (used[n] === days) break;                   //@ hit
    if (used[n] > days) low = fee + 1;             //@ up
    else high = fee - 1;                           //@ down
  }
  return best;                                     //@ end
}
` } }],
}
