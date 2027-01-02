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
  hidden: [
    { name: 'One day, full boxes', in: { change: [12], k: 6 }, breaks: 'Code that forgets that the start on place 0 is a stop.', catches: ['Forgets that the start on place 0 is a stop'] },
    { name: 'One day, one egg too many', in: { change: [7], k: 6 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'One box less', in: { change: [-6], k: 6 }, breaks: 'Code that counts only sums above zero.', catches: ['Forgets that the start on place 0 is a stop', 'Counts only sums above zero'] },
    { name: 'Boxes for a single egg', in: { change: [3, -7, 2, 5], k: 1 }, breaks: 'Code that notes only that the piece was there, not how often.', catches: ['Forgets that the start on place 0 is a stop', 'Counts only sums above zero', 'Notes only that the piece was there, not how often'] },
    { name: 'Nothing changes at all', in: { change: [0, 0, 0, 0], k: 3 }, breaks: 'Code that notes only that the piece was there, not how often.', catches: ['Forgets that the start on place 0 is a stop', 'Counts only sums above zero', 'Notes only that the piece was there, not how often'] },
    { name: 'All days below zero', in: { change: [-1, -2, -3, -4, -5], k: 5 }, breaks: 'Code that counts only sums above zero, or that forgets that the start on place 0 is a stop.', catches: ['Forgets that the start on place 0 is a stop', 'Counts only sums above zero', 'Notes only that the piece was there, not how often'] },
    { name: 'A total below zero meets one above', in: { change: [1, -3, 5, -2], k: 3 }, breaks: 'Code that takes the remainder as it comes, also below zero.', catches: ['Takes the remainder as it comes, also below zero', 'Forgets that the start on place 0 is a stop', 'Counts only sums above zero', 'Notes only that the piece was there, not how often'] },
    { name: 'The largest box', in: { change: [9999, 1, -10000, 10000, 5], k: 10000 }, breaks: 'Code that notes only that the piece was there, not how often.', catches: ['Forgets that the start on place 0 is a stop', 'Counts only sums above zero', 'Notes only that the piece was there, not how often'] },
    { name: 'As many days as places', in: { change: [1, 1, 1, 1, 1, 1, 1], k: 7 }, breaks: 'Code that forgets that the start on place 0 is a stop.', catches: ['Forgets that the start on place 0 is a stop'] },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Ways that are right but too slow. “Add up every stretch” runs out of time here in Python.', catches: ['every-stretch: python', 'Takes the remainder as it comes, also below zero', 'Forgets that the start on place 0 is a stop', 'Counts only sums above zero', 'Notes only that the piece was there, not how often'], near: ['every-stretch: js, cpp'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Add up every stretch” runs out of time here in Python.', catches: ['every-stretch: python', 'Forgets that the start on place 0 is a stop', 'Counts only sums above zero', 'Notes only that the piece was there, not how often'], near: ['every-stretch: cpp'] },
  ],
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
