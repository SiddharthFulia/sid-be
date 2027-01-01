// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const timeOf = (way, { first, second, change }) => way.reduce((sum, line, i) => sum + (line === 1 ? first[i] : second[i]) + (i && way[i - 1] !== line ? change : 0), 0)
export default {
  level: 'medium',
  call: {
    name: 'quickestWay',
    takes: {
      first: { type: 'int[]', label: 'Seconds on line 1', min: 1, max: 1000, least: 1, upTo: 200000, most: 7 },
      second: { type: 'int[]', label: 'Seconds on line 2', min: 1, max: 1000, least: 1, upTo: 200000, most: 7 },
      change: { type: 'int', label: 'Seconds for a change', min: 0, max: 1000, most: 1000 },
    },
    gives: 'int[]',
    valid: ({ first, second }) => (first.length === second.length ? undefined : 'Both lines need the same number of stations.'),
  },
  same: (got, want, input) => Array.isArray(got) && got.length === input.first.length && got.every((line) => line === 1 || line === 2) && timeOf(got, input) === timeOf(want, input),
  examples: [
    { in: { first: [4, 2, 8, 7, 7, 2], second: [3, 7, 3, 4, 9, 5], change: 3 }, out: [1, 1, 2, 2, 1, 1], why: 'The stations take 4 + 2 + 3 + 4 + 7 + 2 = 22 seconds, and two changes take 6, so 28 in all. Beginning on line 2 would save a second and cost a third change.' },
    { in: { first: [1, 4, 4, 4], second: [9, 2, 2, 2], change: 5 }, out: [1, 2, 2, 2], why: 'The change pays only over three stations: 5 seconds more once, and 2 seconds less at each of them. That makes 12 instead of 13.' },
    { in: { first: [6, 5], second: [5, 6], change: 2 }, out: [1, 1], why: 'Line 1 takes 11 seconds from start to end, and so does line 2. `[2, 2]` is right as well. Changing over to the faster machine takes 12.' },
  ],
  hidden: [
    { name: 'One station', in: { first: [5], second: [3], change: 4 }, breaks: 'Code that puts every jar on line 1 first and lets it pay for line 2. Here the jar can begin on line 2 for nothing.', catches: ['Always begins on line 1', 'Ends on line 1 without a look'] },
    { name: 'Changing is free', in: { first: [2, 9, 1, 8], second: [7, 3, 6, 4], change: 0 }, breaks: 'Code that never leaves its line. With a price of 0 the faster machine is best at every station.', catches: ['Stays on one line from start to end'] },
    { name: 'One fast machine on the other line', in: { first: [3, 5, 3], second: [9, 4, 9], change: 2 }, breaks: 'Going over for each faster machine. It saves 1 second here and costs 2 for the way there and 2 for the way back.', catches: ['Takes the faster machine at every station'] },
    { name: 'Small gains that add up', in: { first: [1, 4, 4, 4, 4], second: [8, 2, 2, 2, 2], change: 5 }, breaks: 'Going over only if it pays at this very station. Each one saves 2 seconds, and only all four together are worth the 5.', catches: ['Changes only when it pays at once', 'Writes down which line is ahead'] },
    { name: 'The other line wins at the end', in: { first: [2, 2, 2, 9], second: [9, 9, 9, 1], change: 3 }, breaks: 'Code that reads its notes from line 1 without comparing both times at the last station.', catches: ['Ends on line 1 without a look', 'Stays on one line from start to end'] },
    { name: 'The lead changes, the jar does not', in: { first: [2, 6, 2, 6], second: [4, 3, 4, 3], change: 4 }, breaks: 'Writing down which line is ahead at each station. Line 1 is ahead at first, but the best way was on line 2 from the beginning.', catches: ['Writes down which line is ahead'] },
    { name: 'All machines alike', in: { first: [4, 4, 4, 4], second: [4, 4, 4, 4], change: 1 }, breaks: 'Code that changes when both ways are equally quick. Nothing is gained here, and each change costs a second.' },
    { name: 'Largest and smallest numbers', in: { first: [1000, 1, 1000], second: [1, 1000, 1], change: 1000 }, breaks: 'Going over for each faster machine. The station in the middle saves 999 seconds, and the way there and back takes 2,000.', catches: ['Takes the faster machine at every station'] },
    { name: 'Largest size, one second at a time', size: 200000, make: (r, n) => ({ first: range(0, n).map((i) => (i ? 3 : 1)), second: range(0, n).map((i) => (i ? 2 : 1000)), change: 1000 }), want: ({ first }) => first.map(() => 2), breaks: 'Judging a change by the next station. Line 2 saves 1 second at each of 199,999 stations, never enough at once.', catches: ['every-way', 'Changes only when it pays at once', 'Writes down which line is ahead'] },
    { name: 'Largest size, fast and slow in turn', size: 200000, make: (r, n) => ({ first: range(0, n).map((i) => (i % 2 ? 1000 : 1)), second: range(0, n).map((i) => (i % 2 ? 1 : 1000)), change: 1000 }), want: ({ first }) => first.map(() => 1), breaks: 'Following the fast machines from line to line. Each change costs 1,000 seconds and saves 999.', catches: ['every-way', 'Takes the faster machine at every station'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying the ways one by one. Their number has more than 60,000 digits.', catches: ['every-way', 'Takes the faster machine at every station', 'Changes only when it pays at once', 'Stays on one line from start to end'] },
  ],
  random: (r, n = r.int(1, 7)) => (n > 7 ? { first: r.ints(n, 1, 1000), second: r.ints(n, 1, 1000), change: r.int(200, 500) } : { first: r.ints(n, 1, 9), second: r.ints(n, 1, 9), change: r.int(0, 6) }),
  worst: (n) => ({ first: range(0, n).map((i) => (i * 7 + 3) % 10 + 1), second: range(0, n).map((i) => (i * 3 + 5) % 11 + 1), change: 4 }),
  approaches: [{ code: { js: `
function quickestWay(first, second, change) {
  const n = first.length;
  let one = first[0], two = second[0];                 //@ begin
  const fromOne = Array(n).fill(0), fromTwo = Array(n).fill(0);  //@ begin
  for (let i = 1; i < n; i++) {
    const overOne = two + change, overTwo = one + change;
    fromOne[i] = one <= overOne ? 1 : 2;               //@ note
    fromTwo[i] = two <= overTwo ? 2 : 1;               //@ note
    one = Math.min(one, overOne) + first[i];           //@ time
    two = Math.min(two, overTwo) + second[i];          //@ time
  }
  let line = one <= two ? 1 : 2;                       //@ last
  const way = Array(n);
  for (let i = n - 1; i >= 0; i--) {
    way[i] = line;                                     //@ back
    line = line === 1 ? fromOne[i] : fromTwo[i];       //@ back
  }
  return way;                                          //@ end
}
` } }],
}
