// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const totals = (rain) => { let sum = 0; return rain.map((x) => (sum += x)) }
export default {
  level: 'easy',
  sections: ['binary-search', 'arrays'],
  call: {
    name: 'firstDays',
    takes: {
      rain: { type: 'int[]', label: 'Litres of rain on each day', min: 0, max: 10000, least: 1, upTo: 200000, most: 8 },
      wishes: { type: 'int[]', label: 'Litres each gardener needs', min: 0, max: 2000000000, least: 1, upTo: 200000, most: 6 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { rain: [3, 0, 4, 0, 0, 2, 6], wishes: [7, 10, 3, 16, 0] }, out: [2, 6, 0, -1, 0], why: 'In the evenings the tank holds 3, 3, 7, 7, 7, 9 and 15 litres. 7 litres are there on day 2 for the first time. 10 are reached on day 6, and 16 never. 0 litres are enough on day 0 already.' },
    { in: { rain: [0, 5], wishes: [1, 5, 6] }, out: [1, 1, -1], why: 'Day 0 was dry. On day 1 there are 5 litres, which is enough for 1 and for 5.' },
  ],
  hidden: [
    { name: 'One dry day', in: { rain: [0], wishes: [1] }, breaks: 'Returning 1, the number of days, for a wish that is never filled.', catches: ['Gives the number of days for never'] },
    { name: 'A wish for nothing', in: { rain: [0, 0, 5], wishes: [0] }, breaks: 'Waiting for the first rain. An empty tank is enough for 0 litres, so it is day 0.', catches: ['Waits for more than the wish', 'Stops at any day that fits'] },
    { name: 'Dry days after the rain', in: { rain: [4, 0, 0, 0, 0], wishes: [4] }, breaks: 'Stopping at any day with exactly 4 litres. All five have them, and the first one is asked for.', catches: ['Stops at any day that fits', 'Waits for more than the wish'] },
    { name: 'Just enough on the last day', in: { rain: [2, 2, 2], wishes: [6, 7] }, breaks: 'Missing the last day, or taking it for a wish of one litre more.', catches: ['Waits for more than the wish', 'Gives the number of days for never'] },
    { name: 'From large to small', in: { rain: [1, 1, 1, 1], wishes: [4, 3, 2, 1] }, breaks: 'Returning the days in the order of the sorted wishes. The first gardener needs most and waits longest.', catches: ['Answers in the order of the sorted wishes'] },
    { name: 'A little every day', in: { rain: [2, 1, 2, 1, 2], wishes: [5, 8, 3] }, breaks: 'Looking for a single day with so much rain. It comes together over several days.', catches: ['Looks for one wet day'] },
    { name: 'Largest size, late wishes', size: 200000, make: (r, n) => ({ rain: range(0, n).map(() => 1), wishes: range(0, n).map((i) => n - (i % 10)) }), want: ({ wishes }) => wishes.map((w) => w - 1), breaks: 'Adding up anew for each wish. Each one is filled on one of the last ten days.', catches: ['add-up-for-each-wish', 'Looks for one wet day'] },
    { name: 'Largest size, as much as possible', size: 200000, make: (r, n) => ({ rain: range(0, n).map(() => 10000), wishes: range(0, n).map((i) => 2000000000 - 5000 * (i % 3)) }), want: ({ rain: { length: n }, wishes }) => wishes.map((w) => (Math.ceil(w / 10000) <= n ? Math.ceil(w / 10000) - 1 : -1)), breaks: 'Adding up anew for each wish, or a total that does not hold two billion.', catches: ['add-up-for-each-wish', 'Looks for one wet day'] },
    { name: 'Largest size, one storm', size: 200000, make: (r, n) => ({ rain: range(0, n).map((i) => (i ? 0 : 10000)), wishes: range(0, n).map(() => 10000) }), want: ({ wishes }) => wishes.map(() => 0), breaks: 'Finding some day with 10,000 litres by halving and then walking back day by day. All days have them, so each walk is about 100,000 days long.', catches: ['Stops at any day that fits', 'Waits for more than the wish'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Adding up anew for each wish. On average a large part of the days is gone through.', catches: ['add-up-for-each-wish', 'Answers in the order of the sorted wishes', 'Stops at any day that fits'] },
  ],
  random(r, size) {
    const n = size ?? r.int(1, 8), rain = r.list(n, () => (r.chance(size ? 0.9 : 0.35) ? 0 : r.int(1, size ? 10000 : 5)))
    const all = totals(rain).at(-1)
    return { rain, wishes: r.list(size ?? r.int(1, 6), () => r.int(0, size ? Math.floor(all * 1.05) : all + 2)) }
  },
  worst: (n) => ({ rain: range(0, n).map(() => 1), wishes: range(0, n).map(() => n) }),
  approaches: [{ code: { js: `
function firstDays(rain, wishes) {
  const line = wishes.map((_, i) => i).sort((a, b) => wishes[a] - wishes[b]);  //@ sort
  const answers = wishes.map(() => -1);               //@ sort
  let at = 0, tank = 0;                               //@ sort
  for (let day = 0; day < rain.length; day++) {
    tank += rain[day];                                //@ add
    while (at < line.length && wishes[line[at]] <= tank) {
      answers[line[at++]] = day;                      //@ serve
    }
  }
  return answers;                                     //@ end
}
` } }],
}
