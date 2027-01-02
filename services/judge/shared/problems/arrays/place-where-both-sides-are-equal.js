// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'balancedDay',
    takes: { entries: { type: 'int[]', label: 'Entries, one per day', min: -1000, max: 1000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { entries: [4, -2, 3, -5, 4, -1, 4] }, out: 2, why: 'Before day 2 stand 4 and −2, together 2. After it stand −5, 4, −1 and 4, also 2. Day 5 fits as well, but day 2 comes first.' },
    { in: { entries: [6, 4, -9, 5] }, out: 0, why: 'Nothing stands before day 0, so that side is 0. The three entries after it, 4, −9 and 5, make 0 too.' },
    { in: { entries: [1, 8, 2] }, out: -1, why: 'Day 1 comes closest with 1 on the left and 2 on the right, but the same amount is wanted.' },
  ],
  hidden: [
    { name: 'One entry', in: { entries: [7] }, breaks: 'Code that leaves out the first and the last day.', catches: ['Counts the day itself on the left side', 'Leaves out the first and the last day'] },
    { name: 'Two entries', in: { entries: [5, 5] }, breaks: 'Code that counts the day itself on the left side.', catches: ['Counts the day itself on the left side'] },
    { name: 'Only the first day fits', in: { entries: [9, 2, 1, -3] }, breaks: 'Code that leaves out the first and the last day, or that counts the day itself on the left side.', catches: ['Counts the day itself on the left side', 'Leaves out the first and the last day'] },
    { name: 'Only the last day fits', in: { entries: [5, -7, 2, 8] }, breaks: 'Code that leaves out the first and the last day, or that counts the day itself on the left side.', catches: ['Counts the day itself on the left side', 'Leaves out the first and the last day'] },
    { name: 'All zeros', in: { entries: [0, 0, 0, 0] }, breaks: 'Code that goes on to the last day that fits.', catches: ['Leaves out the first and the last day', 'Goes on to the last day that fits'] },
    { name: 'The left side is larger, then falls back', in: { entries: [6, 1, -5, 3, 2] }, breaks: 'Code that gives up as soon as the left side is larger.', catches: ['Counts the day itself on the left side', 'Gives up as soon as the left side is larger'] },
    { name: 'The right side is below 0 at first', in: { entries: [9, -4, -2, 1, 3] }, breaks: 'Code that gives up as soon as the left side is larger, or that counts the day itself on the left side.', catches: ['Counts the day itself on the left side', 'Gives up as soon as the left side is larger'] },
    { name: 'The two halves are equal, no day is', in: { entries: [3, 1, 1, 3] }, breaks: 'Code that counts the day itself on the left side.', catches: ['Counts the day itself on the left side'] },
    { name: 'Largest numbers', in: { entries: [1000, 1000, -1000, 1000, 1000] }, breaks: 'Code that goes on to the last day that fits, or that counts the day itself on the left side.', catches: ['Counts the day itself on the left side', 'Goes on to the last day that fits'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Add up both sides for each day” runs out of time here in some languages.', catches: ['add-up-both: js, python', 'Counts the day itself on the left side', 'Goes on to the last day that fits', 'Gives up as soon as the left side is larger'], near: ['add-up-both: java, cpp'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Add up both sides for each day” runs out of time here in some languages.', catches: ['add-up-both: js, python, cpp'], near: ['add-up-both: java'] },
  ],
  random(r, n = r.int(1, 8)) {
    const far = n > 8 ? 1000 : 4
    if (r.chance(0.4)) return { entries: r.ints(n, -far, far) }
    // The same entries on both sides, in another order
    const side = r.ints((n - 1) >> 1, -far, far)
    return { entries: [...side, ...r.ints(n - 2 * side.length, 0, 1), ...r.shuffle(side)] }
  },
  worst: (n) => ({ entries: Array.from({ length: n }, (_, i) => (i === n - 1 ? 999 : 1000)) }),
  approaches: [{ code: { js: `
function balancedDay(entries) {
  let total = 0, before = 0;                       //@ total
  for (const entry of entries) total += entry;     //@ total
  for (let day = 0; day < entries.length; day++) {
    const after = total - before - entries[day];   //@ rest
    if (before === after) return day;              //@ found
    before += entries[day];                        //@ move
  }
  return -1;                                       //@ none
}
` } }],
}
