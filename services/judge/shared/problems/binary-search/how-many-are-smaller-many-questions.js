// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['search-trees', 'offline-methods'],
  call: {
    name: 'howManyFaster',
    takes: {
      times: { type: 'int[]', label: 'Times of the runners', min: 0, max: 1000000, least: 0, upTo: 50000, most: 9 },
      asked: { type: 'int[]', label: 'Times that are asked for', min: 0, max: 1000000, least: 1, upTo: 50000, most: 6 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { times: [52, 47, 61, 47, 58, 70, 44], asked: [58, 47, 80, 40] }, out: [4, 1, 7, 0], why: 'Faster than 58 were 52, 47, 47 and 44. Faster than 47 was only the 44. All seven were faster than 80, and nobody was faster than 40.' },
    { in: { times: [35, 35, 35, 35], asked: [35, 36] }, out: [0, 4], why: 'An equal time does not count as faster. One second later all four are ahead.' },
    { in: { times: [100, 9, 20], asked: [10, 99] }, out: [1, 2], why: 'Only 9 is smaller than 10. Smaller than 99 are 9 and 20.' },
  ],
  cases: [
    { name: 'No runners', in: { times: [], asked: [5, 0] } },
    { name: 'One runner, asked before, at and after', in: { times: [8], asked: [7, 8, 9] } },
    { name: 'All with the same time', in: { times: [6, 6, 6, 6, 6], asked: [6, 5, 7] } },
    { name: 'The same question twice', in: { times: [4, 1, 9, 3], asked: [4, 4] } },
    { name: 'Sorted from slow to fast', in: { times: [90, 70, 50, 30, 10], asked: [50, 20, 95] } },
    { name: 'Questions from large to small', in: { times: [5, 12, 7, 12, 3], asked: [13, 12, 7, 3, 1] } },
    { name: 'Between two equal groups', in: { times: [2, 8, 2, 8, 2, 8], asked: [5, 8, 2] } },
    { name: 'Smallest and largest time', in: { times: [1000000, 0, 500], asked: [0, 1000000] } },
    { name: 'A single question', in: { times: [5, 3, 8], asked: [8] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const top = n ? 1000000 : 15
    return { times: r.ints(n ?? r.int(0, 9), 0, top), asked: r.ints(n ?? r.int(1, 5), 0, top) }
  },
  worst: (n) => ({ times: range(0, n).map((i) => 2 * (n - i)), asked: range(0, n).map((i) => (7919 * i) % (2 * n + 1)) }),
  approaches: [{ code: { js: `
function howManyFaster(times, asked) {
  const sorted = [...times].sort((a, b) => a - b);   //@ sort
  const answers = [];
  for (const time of asked) {
    let lo = 0, hi = sorted.length;           //@ range
    while (lo < hi) {
      const middle = (lo + hi) >> 1;
      if (sorted[middle] < time) lo = middle + 1;   //@ right
      else hi = middle;                       //@ left
    }
    answers.push(lo);                         //@ write
  }
  return answers;                             //@ done
}
` } }],
}
