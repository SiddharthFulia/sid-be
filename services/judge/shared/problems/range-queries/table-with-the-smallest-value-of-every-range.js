// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['dp-grids'],
  call: {
    name: 'weakestReception',
    takes: {
      bars: { type: 'int[]', label: 'Bars at each station', min: 0, max: 9, least: 1, upTo: 800, most: 6 },
    },
    gives: 'int[][]',
  },
  examples: [
    { in: { bars: [4, 6, 2, 5, 3] }, out: [[4, 4, 2, 2, 2], [6, 2, 2, 2], [2, 2, 2], [5, 3], [3]], why: 'From station 0 to 1 the weakest is 4, and from station 2 on it is 2. Row 3 starts behind this 2: station 3 alone has 5, and up to station 4 it is 3.' },
    { in: { bars: [1, 2, 3] }, out: [[1, 1, 1], [2, 2], [3]], why: 'The reception gets better on the way, so the start always is the weakest.' },
    { in: { bars: [7] }, out: [[7]], why: 'One station, one trip: on and off at the same place.' },
  ],
  hidden: [
    { name: 'No reception at the start', in: { bars: [0, 9, 9] }, breaks: 'Taking 0 for “nothing found yet”. It is the weakest station of all.', catches: ['Takes 0 for not known yet'] },
    { name: 'No reception in the middle', in: { bars: [5, 0, 8, 3] }, breaks: 'Going on with the old number behind the 0. Row 0 is 5, 0, 0, 0.', catches: ['Takes 0 for not known yet', 'Looks only at the two last stations'] },
    { name: 'The best reception everywhere', in: { bars: [9, 9, 9, 9] }, breaks: 'A start value that is too small. With 8 or 0 as the first guess the nines never appear.', catches: ['Begins with 0 bars'] },
    { name: 'It gets worse all the way', in: { bars: [8, 6, 5, 1] }, breaks: 'Leaving out the last station of the trip. Here it always is the weakest.', catches: ['Leaves out the last station'] },
    { name: 'It gets better all the way', in: { bars: [1, 5, 6, 8] }, breaks: 'Keeping the number of the row above. Station 0 is the weakest, but not for those who get on later.', catches: ['Does not begin anew for each start', 'Leaves out the first station'] },
    { name: 'The weakest lies between the ends', in: { bars: [7, 2, 9, 9, 8] }, breaks: 'Comparing only the two ends of a trip, or the two last stations.', catches: ['Compares only start and end', 'Looks only at the two last stations'] },
    { name: 'Two stations', in: { bars: [3, 6] }, breaks: 'Rows of equal length. The second one has a single entry.', catches: ['Fills the whole square'] },
    { name: 'Three hundred stations, by chance', size: 300, make: 'random', breaks: 'A slip that needs a longer line to show. 45,150 entries have to be right.', catches: ['Looks only at the two last stations', 'Compares only start and end'] },
    { name: 'Largest size, by chance', size: 800, make: 'random', breaks: 'Nothing new, only the longest table that can be asked for.' },
    { name: 'Largest size, falling very slowly', size: 800, make: (r, n) => ({ bars: range(0, n).map((i) => 9 - Math.floor((i * 10) / n)) }), breaks: 'Skipping stations because nothing seems to change. The number falls nine times, every 80 stations.' },
  ],
  random: (r, n = 0) => ({ bars: r.ints(n || r.int(1, 6), 0, 9) }),
  worst: (n) => ({ bars: range(0, n).map((i) => (i * 7) % 10) }),
  approaches: [{ code: { js: `
function weakestReception(bars) {
  const table = [];
  for (let i = 0; i < bars.length; i++) {
    let low = bars[i];                              //@ begin
    const row = [];
    for (let j = i; j < bars.length; j++) {
      low = Math.min(low, bars[j]);                 //@ smaller
      row.push(low);                                //@ write
    }
    table.push(row);
  }
  return table;                                     //@ end
}
` } }],
}
