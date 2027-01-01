// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'possibleBookings',
    takes: { days: { type: 'int[]', label: 'Days, 1 free, 0 taken', min: 0, max: 1, least: 1, upTo: 200000, most: 10 } },
    gives: 'long',
  },
  examples: [
    { in: { days: [1, 0, 1, 1, 1, 1, 0, 1, 1] }, out: 14, why: 'The single free day allows 1 booking. The four free days allow 4 of one day, 3 of two, 2 of three and 1 of four days, that is 10. The two at the end allow 3.' },
    { in: { days: [0, 0] }, out: 0, why: 'The hut is never free.' },
    { in: { days: [1, 1, 1] }, out: 6, why: 'Three single days, two pairs of days and all three.' },
  ],
  hidden: [
    { name: 'One free day', in: { days: [1] }, breaks: 'Waiting for a taken day before anything is counted. The row ends with a free day.', catches: ['Loses the free days at the end'] },
    { name: 'One taken day', in: { days: [0] }, breaks: 'Beginning to count with 1. No booking is possible here.' },
    { name: 'A taken day between', in: { days: [1, 1, 0, 1] }, breaks: 'Going on with the old count behind a taken day. The third free day does not touch the other two.', catches: ['Does not begin again after a taken day'] },
    { name: 'Free at the end', in: { days: [0, 1, 1] }, breaks: 'Adding a run of free days only when a taken day ends it. The last run is ended by nothing.', catches: ['Loses the free days at the end', 'Counts the free days', 'Counts the runs'] },
    { name: 'Only single days', in: { days: [1, 0, 1, 0, 1, 0] }, breaks: 'Asking for two different days. A booking may begin and end on the same day, and here all three do.', catches: ['Wants two different days', 'Does not begin again after a taken day'] },
    { name: 'Five in a row', in: { days: [0, 1, 1, 1, 1, 1, 0] }, breaks: 'Counting only what begins on the first free day. Besides those five there are ten more.', catches: ['Counts the free days', 'Counts the runs'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Small slips that add up: there are thousands of short runs of free days.', catches: ['Counts the free days', 'Wants two different days'] },
    { name: 'Largest size, all free', size: 200000, make: 'worst', want: ({ days: { length: n } }) => (n * (n + 1)) / 2, breaks: 'Walking on from every day, and a count in 32 bits: 20,000,100,000 bookings are possible.', catches: ['from-every-day', 'Counts in 32 bits', 'Loses the free days at the end'] },
    { name: 'Largest size, one day taken', size: 200000, make: (r, n) => ({ days: range(0, n).map((i) => (i === n >> 1 ? 0 : 1)) }), want: ({ days: { length: n } }, a = n >> 1, b = n - a - 1) => (a * (a + 1)) / 2 + (b * (b + 1)) / 2, breaks: 'Carrying the count over the one taken day in the middle, and a total in 32 bits.', catches: ['from-every-day', 'Does not begin again after a taken day', 'Counts in 32 bits'] },
    { name: 'Largest size, three long runs', size: 200000, make: (r, n, gap = Math.max(2, Math.ceil(n / 3))) => ({ days: range(0, n).map((i) => (i % gap === gap - 1 ? 0 : 1)) }), breaks: 'Multiplying the length of a run with the next number in 32 bits. Each run has more than 60,000 days.', catches: ['from-every-day', 'Counts in 32 bits'] },
  ],
  random: (r, n = r.int(1, 10)) => ({ days: r.list(n, () => (r.chance(n > 10 ? 0.9 : 0.65) ? 1 : 0)) }),
  worst: (n) => ({ days: Array(n).fill(1) }),
  approaches: [{ code: { js: `
function possibleBookings(days) {
  let run = 0, count = 0;                            //@ begin
  for (const free of days) {
    if (free === 1) run++;                           //@ free
    else run = 0;                                    //@ taken
    count += run;                                    //@ add
  }
  return count;                                      //@ end
}
` } }],
}
