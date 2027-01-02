// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['greedy'],
  call: {
    name: 'turnsToHalf',
    takes: { litres: { type: 'int[]', label: 'Litres in an hour', min: 1, max: 10000000, least: 1, upTo: 200000, most: 7 } },
    gives: 'int',
  },
  examples: [
    { in: { litres: [12, 40, 6, 3, 19] }, out: 4, why: 'All together use 80 litres, so at most 40 may be left. Turn the 40 twice, then the 19 and the 12 once: 60, 50, 40.5, 34.5. After three turns half a litre is still too much.' },
    { in: { litres: [7, 7] }, out: 2, why: 'After one turn 10.5 litres flow. After the second it is exactly half of 14, and that is enough.' },
    { in: { litres: [50, 1, 2] }, out: 2, why: 'The first turn saves 25 of 53 litres, a little less than half. The best next one is the same valve again.' },
  ],
  hidden: [
    { name: 'One fountain', in: { litres: [1] }, breaks: 'Going on until less than half is left. One turn leaves exactly half, and that is allowed.', catches: ['Goes on until less than half is left'] },
    { name: 'All the same', in: { litres: [4, 4, 4, 4] }, breaks: 'Turning a valve a second time too early. Each one has to be turned once, and then exactly half is left.', catches: ['Goes on until less than half is left', 'Counts a turn as closing the valve'] },
    { name: 'Again and again the same valve', in: { litres: [64, 1, 1, 1] }, breaks: 'Turning each valve only once. The 32 that is left is still the largest by far.', catches: ['Turns each valve only once'] },
    { name: 'Odd numbers', in: { litres: [9, 9, 5, 5, 3] }, breaks: 'Whole-number division. Every 9 that becomes 4 in place of 4.5 saves half a litre that is not there.', catches: ['Rounds the halves down'] },
    { name: 'An odd sum', in: { litres: [3, 2] }, breaks: 'Rounding the goal. Half of 5 is 2.5, and after two turns exactly 2.5 litres flow.', catches: ['Rounds the goal down', 'Goes on until less than half is left'] },
    { name: 'One huge fountain', in: { litres: [10000000, 1, 1, 1, 1] }, breaks: 'Believing that one turn of the huge one is half of everything. Two litres are missing, and the 5,000,000 still saves the most.', catches: ['Turns each valve only once', 'Counts a turn as closing the valve'] },
    { name: 'Halves of halves', in: { litres: [6, 1, 1, 1, 1] }, breaks: 'Taking 1 for the half of 3. The 6 becomes 3 and then 1.5, so 5.5 litres flow after two turns, and 5 are allowed.', catches: ['Rounds the halves down', 'Turns each valve only once'] },
    { name: 'Half a litre too much', in: { litres: [11, 9, 7, 5, 3, 1] }, breaks: 'Losing the digits behind the point. With exact halves the sum reaches the goal only with the last turn.', catches: ['Rounds the halves down'] },
    { name: 'Less than a hundredth too much', in: { litres: [65, ...Array(64).fill(1)] }, breaks: 'Keeping only two digits behind the point. After seven turns 64.5078125 litres flow, and only 64.5 are allowed.', catches: ['Counts in whole hundredths'] },
    { name: 'A thousandth too much', in: { litres: [513, ...Array(512).fill(1)] }, breaks: 'Comparing with a small tolerance. After ten turns the sum is above the goal by less than a thousandth, so one more turn is needed.', catches: ['Counts in whole hundredths'] },
    { name: 'Largest size, all the same', size: 200000, make: (r, n) => ({ litres: Array(n).fill(9999999) }), want: ({ litres }) => litres.length, breaks: 'Looking through all fountains for each of the 200,000 turns. Adding up in 32 bits fails here as well.', catches: ['search-the-largest', 'Adds up in 32 bits', 'Goes on until less than half is left'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Sorting once and turning each valve once in this order. Large fountains need a second turn before small ones get their first.', catches: ['search-the-largest', 'Turns each valve only once', 'Counts a turn as closing the valve'] },
    { name: 'Largest size, a few huge ones', size: 200000, make: (r, n) => ({ litres: range(0, n).map((i) => (i % Math.max(1, n >> 5) ? 1 : 10000000)) }), breaks: 'Turning the tiny fountains before the halves of the huge ones come first again.', catches: ['Turns each valve only once'] },
    { name: 'Largest size, from small to large', size: 200000, make: (r, n) => ({ litres: range(0, n).map((i) => 1 + Math.floor((i * 9999999) / (n - 1))) }), breaks: 'Searching from the front each time. The largest stands at the very end, and its half goes far back into the crowd.', catches: ['search-the-largest', 'Turns each valve only once'] },
    { name: 'Largest size, next to nothing too much', size: 200000, make: (r, n) => { const ones = 2 ** Math.floor(Math.log2(n - 1)); return { litres: [ones + 1, ...Array(ones).fill(1)] } }, breaks: 'Rounding anything at all. After 18 turns the sum is above the goal by four millionths of a litre.', catches: ['Counts in whole hundredths'] },
  ],
  random: (r, n = r.int(1, 7)) => ({ litres: r.ints(n, 1, n > 7 ? 10000000 : r.pick([6, 20, 99])) }),
  worst: (n) => ({ litres: range(0, n).map((i) => 1000000 + ((i * 7919) % 99991)) }),
  approaches: [{ code: { js: `
function turnsToHalf(litres) {
  litres.sort((a, b) => b - a);                          //@ begin
  const halves = [];                                     //@ begin
  let i = 0, j = 0, flowing = 0;                         //@ begin
  for (const amount of litres) flowing += amount;        //@ begin
  const goal = flowing / 2;                              //@ begin
  while (flowing > goal) {
    const first = j === halves.length || (i < litres.length && litres[i] >= halves[j]);   //@ choose
    const half = (first ? litres[i++] : halves[j++]) / 2;   //@ turn
    halves.push(half);                                   //@ turn
    flowing -= half;                                     //@ turn
  }
  return halves.length;                                  //@ end
}
` } }],
}
