// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['binary-trees'],
  call: {
    name: 'whoKnows',
    takes: {
      n: { type: 'int', label: 'Kilometres of the trail', min: 1, max: 1000000000, most: 10 },
      place: { type: 'int', label: 'Kilometre with the fallen tree', min: 0, max: 999999999 },
    },
    gives: 'int[][]',
    valid: ({ n, place }) => (place < n ? undefined : `With ${n} kilometres the last one has the number ${n - 1}.`),
  },
  examples: [
    { in: { n: 10, place: 6 }, out: [[0, 9], [5, 9], [5, 7], [5, 6], [6, 6]], why: 'The halves are 0 to 4 and 5 to 9. The right one has five kilometres, so its left part gets three, 5 to 7. That is cut behind 6, and 5 to 6 behind 5.' },
    { in: { n: 7, place: 3 }, out: [[0, 6], [0, 3], [2, 3], [3, 3]], why: 'Kilometre 3 is the middle one of seven. It belongs to the left part, which is 0 to 3.' },
    { in: { n: 5, place: 4 }, out: [[0, 4], [3, 4], [4, 4]], why: 'The right part has only two kilometres, so the way down ends sooner than on the left.' },
  ],
  hidden: [
    { name: 'A trail of one kilometre', in: { n: 1, place: 0 }, breaks: 'Beginning with 0 to n instead of 0 to n − 1. The only kilometre has the number 0, and one part is the whole answer.' },
    { name: 'Two kilometres', in: { n: 2, place: 1 }, breaks: 'Stopping as soon as a part has two kilometres. The one with the single kilometre is then never told.', catches: ['Stops one level too early'] },
    { name: 'The middle of nine', in: { n: 9, place: 4 }, breaks: 'Giving the middle kilometre to the right. Of 0 to 8 the left part is 0 to 4, and it contains kilometre 4.', catches: ['Gives the odd kilometre to the right part', 'Sends the middle itself to the right'] },
    { name: 'Eight kilometres', in: { n: 8, place: 5 }, breaks: 'Stopping when the middle is the place, as a binary search does. 5 is the middle of 4 to 7, but the ranger of 4 to 5 has to know as well.', catches: ['Ends when the middle is the place', 'Sends the middle itself to the right'] },
    { name: 'No power of two', in: { n: 6, place: 5 }, breaks: 'Filling the trail up to eight kilometres, because that halves nicely. Nobody looks after kilometres 6 and 7.', catches: ['Fills the trail up to a power of two'] },
    { name: 'The last of thirteen', in: { n: 13, place: 12 }, breaks: 'Any loop that waits for a fixed number of levels. Here four rangers know it, for kilometre 0 there would be five.', catches: ['Gives the odd kilometre to the right part', 'Fills the trail up to a power of two'] },
    { name: 'The first of thirteen', in: { n: 13, place: 0 }, breaks: 'Skipping the place because its number is 0, or stopping when the end of a part becomes 1.', catches: ['Stops one level too early'] },
    { name: 'Longest trail, the first kilometre', size: 1000000000, make: (r, n) => ({ n, place: 0 }), want: ({ n }) => { const out = [[0, n - 1]]; for (let k = n; k > 1;) { k = Math.ceil(k / 2); out.push([0, k - 1]) } return out }, breaks: 'Writing down all parts of the tree. Nearly two billion of them fit into no memory.', catches: ['every-part', 'Stops one level too early'] },
    { name: 'Longest trail, the last kilometre', size: 1000000000, make: (r, n) => ({ n, place: n - 1 }), want: ({ n }) => { const out = [[0, n - 1]]; for (let k = n; k > 1;) { k = Math.floor(k / 2); out.push([n - k, n - 1]) } return out }, breaks: 'The same flood of parts, and a middle that is wrong by one somewhere in the thirty cuts.', catches: ['every-part', 'Gives the odd kilometre to the right part'] },
    { name: 'Longest trail, somewhere', size: 1000000000, make: 'random', breaks: 'A mistake that needs many cuts to show, such as the wrong side for a middle that is hit exactly.', catches: ['every-part', 'Gives the odd kilometre to the right part', 'Fills the trail up to a power of two'] },
  ],
  random: (r, n = r.int(1, 10)) => ({ n, place: r.int(0, n - 1) }),
  worst: (n) => ({ n, place: 0 }),
  approaches: [{ code: { js: `
function whoKnows(n, place) {
  let a = 0, b = n - 1;                 //@ begin
  const found = [[a, b]];               //@ begin
  while (a < b) {
    const m = Math.floor((a + b) / 2);  //@ middle
    if (place <= m) b = m;              //@ middle left
    else a = m + 1;                     //@ right
    found.push([a, b]);                 //@ write
  }
  return found;                         //@ end
}
` } }],
}
