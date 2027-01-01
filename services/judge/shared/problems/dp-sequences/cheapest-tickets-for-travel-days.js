// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'cheapestTickets',
    takes: {
      days: { type: 'int[]', label: 'Travel days', min: 1, max: 1000000, least: 1, upTo: 100000, most: 8 },
      prices: { type: 'int[]', label: 'Prices for 1, 7 and 30 days', min: 1, max: 1000, least: 3, upTo: 3, most: 3 },
    },
    gives: 'int',
    valid: ({ days }) => (days.some((d, i) => i && d <= days[i - 1]) ? 'Every travel day has to be later than the one before it.' : undefined),
  },
  examples: [
    { in: { days: [1, 4, 5, 6, 8, 10, 14], prices: [2, 7, 15] }, out: 11, why: 'One ticket for 7 days covers the days 4 to 10. Days 1 and 14 get a ticket each: 2 + 7 + 2 = 11.' },
    { in: { days: [3, 9, 15, 20, 26, 32], prices: [4, 9, 15] }, out: 15, why: 'A ticket for 30 days that begins on day 3 is good until day 32. Six single ones would cost 24.' },
    { in: { days: [10], prices: [6, 4, 9] }, out: 4, why: 'Here the ticket for 7 days is the cheapest one, so you buy it for a single day.' },
  ],
  cases: [
    { name: 'First and last day of a ticket', in: { days: [2, 8], prices: [5, 8, 20] } },
    { name: 'One day too late for the ticket', in: { days: [2, 9], prices: [5, 8, 20] } },
    { name: 'Day 31 is outside', in: { days: [1, 31], prices: [5, 9, 6] } },
    { name: 'Every day of a week', in: { days: [1, 2, 3, 4, 5, 6, 7], prices: [1, 7, 20] } },
    { name: 'The longest ticket is the cheapest', in: { days: [1, 40, 70], prices: [9, 8, 3] } },
    { name: 'Two crowded weeks with a gap', in: { days: [1, 2, 3, 5, 7, 60, 61, 63, 64, 66], prices: [3, 9, 40] } },
    { name: 'A crowded week that begins late', in: { days: [1, 6, 7, 8, 9, 12], prices: [2, 6, 20] } },
    { name: 'A single day with a cheap week', in: { days: [5, 6, 7, 20], prices: [4, 3, 11] } },
    { name: 'The last possible day', in: { days: [1, 1000000], prices: [1000, 1000, 1000] } },
    { name: 'A month beats two weeks', in: { days: [1, 2, 4, 6, 8, 9], prices: [5, 6, 9] } },
    { name: 'A single day before a crowded week', in: { days: [1, 6, 7, 8, 12], prices: [3, 8, 12] } },
  ],
  large: [1000, 100000],
  random(r, n = null) {
    let day = 0
    const wide = n ? 10 : r.pick([2, 5, 20]), days = range(0, n ?? r.int(1, 8)).map(() => (day += r.int(1, wide)))
    return { days, prices: n ? [r.int(1, 300), r.int(100, 1000), r.int(300, 1000)] : [r.int(1, 6), r.int(1, 20), r.int(1, 40)] }
  },
  worst: (n) => ({ days: range(0, n).map((i) => 10 * i + ((i * i) % 7) + 1), prices: [330, 640, 1000] }),
  approaches: [{ code: { js: `
function cheapestTickets(days, prices) {
  const cost = [0];                                  //@ begin
  let week = 0, month = 0;
  days.forEach((today, i) => {
    while (days[week] <= today - 7) week++;          //@ week
    while (days[month] <= today - 30) month++;       //@ month
    cost.push(Math.min(                              //@ write
      cost[i] + prices[0],                           //@ pay
      cost[week] + prices[1],                        //@ pay
      cost[month] + prices[2],
    ));
  });
  return cost[days.length];                          //@ end
}
` } }],
}
