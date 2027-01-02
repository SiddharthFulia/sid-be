// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['bits'],
  call: {
    name: 'possibleTimes',
    takes: { lit: { type: 'int', label: 'Number of lit lamps', min: 0, max: 11, most: 11 } },
    gives: 'string[]',
  },
  examples: [
    { in: { lit: 9 }, out: ['15:31', '15:47', '15:55', '15:59', '23:31', '23:47', '23:55', '23:59'], why: 'Two lamps are dark. The hour needs four lit ones, and only 15 and 23 have that many. The minute needs the other five.' },
    { in: { lit: 0 }, out: ['00:00'], why: 'All lamps are dark at midnight, and at no other time.' },
    { in: { lit: 10 }, out: [], why: 'One dark lamp is not enough. The hour or the minute is too large then, whichever lamp it is.' },
  ],
  hidden: [
    { name: 'One lamp', in: { lit: 1 }, breaks: 'Times such as 1:0. In all eleven answers here the hour or the minute is below 10 and needs a zero in front.', catches: ['Writes small numbers without a zero'] },
    { name: 'Two lamps', in: { lit: 2 }, breaks: 'An hour made of 16 and 8. That is 24:00, which the next day calls 00:00.', catches: ['Takes every pattern for a time'] },
    { name: 'Three lamps', in: { lit: 3 }, breaks: 'Writing the times in the order in which the lamps were chosen. 00:13 has to come before 00:19.', catches: ['Leaves the times in the order of the lamps'] },
    { name: 'Four lamps', in: { lit: 4 }, breaks: 'A minute made of 32, 16, 8 and 4. That is 60, and a clock shows 59 at most.', catches: ['Checks the hour and not the minute'] },
    { name: 'Six lamps', in: { lit: 6 }, breaks: 'A clock that ends at noon. Times such as 13:07 belong to the day as well.', catches: ['Stops at noon'] },
    { name: 'Eight lamps', in: { lit: 8 }, breaks: 'Only three lamps are dark here, and then most patterns are no time: 27 hours, or 61 minutes.', catches: ['Takes every pattern for a time', 'Checks the hour and not the minute'] },
    { name: 'All lamps', in: { lit: 11 }, breaks: 'Believing the lamps. They would say 31:63, and the right answer is an empty list.', catches: ['Takes every pattern for a time'] },
  ],
  random: (r) => ({ lit: r.int(0, 11) }),
  worst: () => ({ lit: 5 }),
  approaches: [{ code: { js: `
const WORTH = [16, 8, 4, 2, 1, 32, 16, 8, 4, 2, 1];

function possibleTimes(lit) {
  const two = (x) => String(x).padStart(2, '0');
  const times = [];

  function go(lamp, left, hour, minute) {
    if (hour > 23 || minute > 59 || left > 11 - lamp) return;   //@ cut
    if (lamp === 11) {
      times.push(two(hour) + ':' + two(minute));                //@ found
      return;
    }
    go(lamp + 1, left, hour, minute);                           //@ dark
    if (left === 0) return;
    if (lamp < 5) go(lamp + 1, left - 1, hour + WORTH[lamp], minute);   //@ light
    else go(lamp + 1, left - 1, hour, minute + WORTH[lamp]);    //@ light
  }

  go(0, lit, 0, 0);
  return times;                                                 //@ end
}
` } }],
}
