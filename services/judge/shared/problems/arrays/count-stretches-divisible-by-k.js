// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['hashing', 'number-theory'],
  call: {
    name: 'countFittingStretches',
    takes: {
      change: { type: 'int[]', label: 'Change per day', min: -10000, max: 10000, least: 1, upTo: 20000, most: 8 },
      k: { type: 'int', label: 'Eggs in a box', min: 1, max: 10000, most: 8 },
    },
    gives: 'int',
  },
  examples: [
    { in: { change: [3, 1, -4, -2, 8, 8, -1], k: 6 }, out: 4, why: '3 + 1 − 4 = 0. Then −4 − 2 = −6, and −2 + 8 = 6. The fourth is 3 + 1 − 4 − 2 + 8 = 6, the first and the third joined.' },
    { in: { change: [5, 5, 5], k: 5 }, out: 6, why: 'Each day is a full box, so every stretch fits: three single days, two pairs and all three.' },
    { in: { change: [1, 1, -5, 2], k: 4 }, out: 1, why: '1 − 5 = −4 is one full box less. All four days make −1, and there one egg is missing.' },
    { in: { change: [2, 9], k: 7 }, out: 0, why: '2, 9 and 11 all leave a remainder when divided by 7.' },
  ],
  cases: [
    { name: 'One day, full boxes', in: { change: [12], k: 6 } },
    { name: 'One day, one egg too many', in: { change: [7], k: 6 } },
    { name: 'One box less', in: { change: [-6], k: 6 } },
    { name: 'Boxes for a single egg', in: { change: [3, -7, 2, 5], k: 1 } },
    { name: 'Nothing changes at all', in: { change: [0, 0, 0, 0], k: 3 } },
    { name: 'All days below zero', in: { change: [-1, -2, -3, -4, -5], k: 5 } },
    { name: 'A total below zero meets one above', in: { change: [1, -3, 5, -2], k: 3 } },
    { name: 'The largest box', in: { change: [9999, 1, -10000, 10000, 5], k: 10000 } },
    { name: 'As many days as places', in: { change: [1, 1, 1, 1, 1, 1, 1], k: 7 } },
  ],
  large: [1000, 20000],
  random: (r, n = r.int(1, 8)) => ({ change: n > 8 ? r.ints(n, -10000, 10000) : r.ints(n, -9, 9), k: n > 8 ? r.pick([6, 97, 1000, 10000]) : r.int(1, 8) }),
  worst: (n) => ({ change: Array(n).fill(0), k: 6 }),
  approaches: [{ code: { js: `
function countFittingStretches(change, k) {
  const stops = Array(k).fill(0);         //@ begin
  stops[0] = 1;                           //@ begin
  let place = 0, count = 0;
  for (const step of change) {
    place = (place + step) % k;           //@ walk
    if (place < 0) place += k;            //@ walk
    count += stops[place];                //@ look
    stops[place]++;                       //@ store
  }
  return count;                           //@ end
}
` } }],
}
