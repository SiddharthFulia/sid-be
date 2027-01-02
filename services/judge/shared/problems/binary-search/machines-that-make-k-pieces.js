// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'readyAt',
    takes: {
      minutes: { type: 'int[]', label: 'Minutes per waffle', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 4 },
      wanted: { type: 'int', label: 'Waffles wanted', min: 1, max: 1000000, most: 12 },
    },
    gives: 'long',
  },
  examples: [
    { in: { minutes: [3, 5, 7], wanted: 7 }, out: 12, why: 'After 12 minutes the irons have made 4, 2 and 1 waffles, 7 in all. A minute earlier there were only 6.' },
    { in: { minutes: [4, 4], wanted: 3 }, out: 8, why: 'Both irons finish at the same moment. After 4 minutes there are 2 waffles, after 8 there are 4. There never are exactly 3.' },
    { in: { minutes: [6], wanted: 4 }, out: 24, why: 'One iron makes one waffle after the other: 4 times 6 minutes.' },
  ],
  hidden: [
    { name: 'One waffle', in: { minutes: [9, 4, 6], wanted: 1 }, breaks: 'Code that gives every iron the same number of waffles.', catches: ['Divides the waffles by what all irons make in a minute', 'Counts waffles that are still in the iron', 'Gives every iron the same number of waffles'] },
    { name: 'One minute each', in: { minutes: [1, 1, 1], wanted: 10 }, breaks: 'Code that waits for a minute with exactly the wanted number.', catches: ['Waits for a minute with exactly the wanted number'] },
    { name: 'One fast iron among slow ones', in: { minutes: [1, 50, 60], wanted: 9 }, breaks: 'Code that counts waffles that are still in the iron.', catches: ['Counts waffles that are still in the iron', 'Gives every iron the same number of waffles'] },
    { name: 'All alike, not a full round', in: { minutes: [5, 5, 5, 5], wanted: 6 }, breaks: 'Code that divides the waffles by what all irons make in a minute.', catches: ['Divides the waffles by what all irons make in a minute', 'Counts waffles that are still in the iron', 'Waits for a minute with exactly the wanted number'] },
    { name: 'All alike, exactly two rounds', in: { minutes: [5, 5, 5], wanted: 6 }, breaks: 'Code that waits for a minute with exactly the wanted number, or that counts waffles that are still in the iron.', catches: ['Counts waffles that are still in the iron', 'Waits for a minute with exactly the wanted number'] },
    { name: 'Two finish together', in: { minutes: [2, 3], wanted: 4 }, breaks: 'Code that divides the waffles by what all irons make in a minute, or that waits for a minute with exactly the wanted number.', catches: ['Divides the waffles by what all irons make in a minute', 'Counts waffles that are still in the iron', 'Waits for a minute with exactly the wanted number'] },
    { name: 'One less than when two finish together', in: { minutes: [2, 3], wanted: 8 }, breaks: 'Code that gives every iron the same number of waffles, or that counts waffles that are still in the iron.', catches: ['Counts waffles that are still in the iron', 'Gives every iron the same number of waffles'] },
    { name: 'The first round is enough', in: { minutes: [6, 6, 9], wanted: 2 }, breaks: 'Code that gives every iron the same number of waffles, or that divides the waffles by what all irons make in a minute.', catches: ['Divides the waffles by what all irons make in a minute', 'Counts waffles that are still in the iron', 'Gives every iron the same number of waffles'] },
    { name: 'Minutes with one, two and three digits', in: { minutes: [100, 10, 9], wanted: 1 }, breaks: 'Code that gives every iron the same number of waffles, or that divides the waffles by what all irons make in a minute.', catches: ['Divides the waffles by what all irons make in a minute', 'Counts waffles that are still in the iron', 'Gives every iron the same number of waffles'] },
    { name: 'Too long for 32 bits', in: { minutes: [1000000000, 1000000000], wanted: 9 }, breaks: 'Code that waits for a minute with exactly the wanted number, or that counts waffles that are still in the iron.', catches: ['Divides the waffles by what all irons make in a minute', 'Counts waffles that are still in the iron', 'Waits for a minute with exactly the wanted number'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that gives every iron the same number of waffles, or that waits for a minute with exactly the wanted number.', catches: ['Divides the waffles by what all irons make in a minute', 'Counts waffles that are still in the iron', 'Waits for a minute with exactly the wanted number', 'Gives every iron the same number of waffles'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that divides the waffles by what all irons make in a minute, or that counts waffles that are still in the iron.', catches: ['Divides the waffles by what all irons make in a minute', 'Counts waffles that are still in the iron', 'Waits for a minute with exactly the wanted number'] },
  ],
  random(r, n) {
    if (!n) return { minutes: r.ints(r.int(1, 4), 1, r.pick([4, 9])), wanted: r.int(1, 12) }
    return { minutes: r.ints(n, 1, 1000000), wanted: r.int(n, 10 * n) }
  },
  worst: (n) => ({ minutes: range(0, n).map((i) => 1000000000 - i), wanted: Math.min(1000000, 40 * n) }),
  approaches: [{ code: { js: `
function readyAt(minutes, wanted) {
  let fastest = minutes[0];
  for (const each of minutes) if (each < fastest) fastest = each;
  let lo = 0, hi = fastest * wanted;          //@ begin
  while (hi - lo > 1) {
    const guess = Math.floor((lo + hi) / 2);
    let count = 0;
    for (const each of minutes) {
      count += Math.floor(guess / each);      //@ count
    }
    if (count >= wanted) hi = guess;          //@ enough
    else lo = guess;                          //@ few
  }
  return hi;                                  //@ done
}
` } }],
}
