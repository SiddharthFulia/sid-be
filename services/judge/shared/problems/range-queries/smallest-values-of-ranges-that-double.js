// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const powerBelow = (n) => 2 ** Math.floor(Math.log2(n))
export default {
  level: 'easy',
  sections: ['sliding-window', 'arrays'],
  call: {
    name: 'lowestByLength',
    takes: { heights: { type: 'int[]', label: 'Height under each bridge', min: 20, max: 100, least: 1, upTo: 30000, most: 12 } },
    gives: 'int[][]',
  },
  examples: [
    { in: { heights: [43, 39, 51, 47, 36, 45, 40, 38, 42] }, out: [[43, 39, 51, 47, 36, 45, 40, 38, 42], [39, 39, 47, 36, 36, 40, 38, 38], [39, 36, 36, 36, 36, 38], [36, 36]], why: 'For length 4 and bridge 0 the heights are 43, 39, 51 and 47, so 39. Length 8 fits on nine bridges twice, and 36 is in both stretches.' },
    { in: { heights: [40, 30, 50, 60] }, out: [[40, 30, 50, 60], [30, 30, 50], [30]], why: 'Four bridges are one stretch of length 4, so the last list has one entry.' },
    { in: { heights: [28] }, out: [[28]], why: 'Length 2 is longer than the road.' },
  ],
  hidden: [
    { name: 'A single bridge', in: { heights: [100] }, breaks: 'Code that always returns a second list.' },
    { name: 'Two bridges', in: { heights: [35, 34] }, breaks: 'Doubling only while the length is smaller than n. The length may also be equal to n.', catches: ['Stops one length too early'] },
    { name: 'Exactly eight', in: { heights: [70, 65, 90, 21, 80, 82, 64, 30] }, breaks: 'Leaving out the list for length 8. It has one single entry.', catches: ['Stops one length too early'] },
    { name: 'One fewer than eight', in: { heights: [50, 48, 46, 44, 42, 40, 38] }, breaks: 'Going on to length 8, or filling the lists up to full length.', catches: ['Keeps all lists equally long'] },
    { name: 'The fourth bridge is low', in: { heights: [90, 91, 92, 20, 93] }, breaks: 'Comparing with the neighbour. From bridge 0 on that covers three bridges only, and the low one is the fourth.', catches: ['Compares neighbours each time'] },
    { name: 'A low one far behind', in: { heights: [90, 89, 88, 87, 86, 85, 20, 84, 83, 82] }, breaks: 'Moving on by the whole length. Then the second half does not belong to the stretch.', catches: ['Moves on by the whole new length', 'Compares neighbours each time'] },
    { name: 'All the same', in: { heights: [45, 45, 45, 45, 45, 45] }, breaks: 'Mistakes in the number of entries. The heights themselves say nothing here.', catches: ['Only takes stretches side by side', 'Keeps all lists equally long'] },
    { name: 'A thousand bridges, by chance', size: 1000, make: 'random', breaks: 'Anything that is only right for a few lengths.', catches: ['Compares neighbours each time', 'Moves on by the whole new length'] },
    { name: 'A power of two', size: 16384, make: (r, n) => ({ heights: r.ints(powerBelow(n), 20, 100) }), breaks: 'Ending too early. The last list is for all bridges together.', catches: ['Stops one length too early'], near: ['each-stretch-by-itself: python'] },
    { name: 'Largest size, lower and lower', size: 30000, make: (r, n) => ({ heights: range(0, n).map((i) => 100 - Math.floor((i * 80) / (n - 1))) }), breaks: 'Looking through each stretch to its end. The lowest bridge is always the last one.', catches: ['each-stretch-by-itself: python'], near: ['each-stretch-by-itself: js, java, cpp'] },
    { name: 'Largest size, by chance', size: 30000, make: 'random', breaks: 'The same work with heights that go up and down.', catches: ['each-stretch-by-itself: python', 'Compares neighbours each time'], near: ['each-stretch-by-itself: js, java, cpp'] },
  ],
  random: (r, n = r.int(1, 12)) => ({ heights: r.ints(n, 20, r.pick([22, 100])) }),
  worst: (n) => ({ heights: range(0, n).map((i) => 100 - Math.floor((i * 80) / Math.max(1, n - 1))) }),
  approaches: [{ code: { js: `
function lowestByLength(heights) {
  const n = heights.length;
  const lists = [heights.slice()];           //@ begin
  for (let len = 2; len <= n; len *= 2) {
    const half = len / 2, last = lists[lists.length - 1], row = [];
    for (let i = 0; i + len <= n; i++) {
      const a = last[i], b = last[i + half];  //@ halves
      row.push(a < b ? a : b);               //@ write
    }
    lists.push(row);
  }
  return lists;                              //@ done
}
` } }],
}
