// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const days = (n) => `${n.toLocaleString('en-US')} ${n === 1 ? 'day' : 'days'}`
export default {
  level: 'easy',
  call: {
    name: 'dayOfEntry',
    takes: {
      today: { type: 'int', label: 'Today, 0 to 6', min: 0, max: 6 },
      days: { type: 'long', label: 'Days from now', min: -1000000000000000, max: 1000000000000000, most: 999 },
    },
    gives: 'int',
  },
  examples: [
    { in: { today: 1, days: -17 }, out: 5, why: 'Today is Tuesday. Two weeks ago it was Tuesday too, and three more days back lead over Monday and Sunday to Saturday.' },
    { in: { today: 4, days: 10 }, out: 0, why: 'A week after Friday it is Friday again. Three days later it is Monday.' },
    { in: { today: 3, days: -21 }, out: 3, why: 'Exactly three weeks ago. It was a Thursday as well.' },
    { in: { today: 6, days: 1 }, out: 0, why: 'After Sunday, day 6, the numbers begin again with 0.' },
  ],
  cases: [
    { name: 'Today itself', in: { today: 2, days: 0 } },
    { name: 'The day before a Monday', in: { today: 0, days: -1 } },
    { name: 'Exactly one week ahead', in: { today: 5, days: 7 } },
    { name: 'One day more than a week back', in: { today: 0, days: -8 } },
    { name: 'A year with 366 days', in: { today: 3, days: 366 } },
    { name: 'A century of 36,525 days back', in: { today: 6, days: -36525 } },
    { name: 'A million days ahead', in: { today: 4, days: 1000000 } },
  ],
  large: [1000, 1000000, 1000000000000000],
  random: (r, n) => ({ today: r.int(0, 6), days: n ?? r.int(-40, 40) }),
  worst: (n) => ({ today: 3, days: -n }),
  approaches: [{ code: { js: `
function dayOfEntry(today, days) {
  const place = today + days;          //@ place
  const rest = place % 7;              //@ rest
  return (rest + 7) % 7;               //@ lift
}
` } }],
}
