// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'shareBarges',
    takes: {
      head: { type: 'list', label: 'Tonnes on each barge', min: 0, max: 999, least: 0, upTo: 50000, most: 10 },
      k: { type: 'int', label: 'Number of tugs', min: 1, max: 1000, most: 10 },
    },
    gives: 'list[]',
  },
  examples: [
    { in: { head: [12, 7, 30, 9, 25, 16, 4], k: 3 }, out: [[12, 7, 30], [9, 25], [16, 4]], why: 'Seven barges for three tugs: two for each and one more for the first. 2, 2 and 3 would differ by one as well, but the longer tow has to come first.' },
    { in: { head: [5, 8, 5, 11, 3, 14, 2, 9, 6, 20], k: 4 }, out: [[5, 8, 5], [11, 3, 14], [2, 9], [6, 20]], why: 'Ten barges: each of the four tugs gets two, and the two that are left over go to the first two tugs, one each.' },
    { in: { head: [40, 15], k: 3 }, out: [[40], [15]], why: 'There is no barge for the third tug, so there are only two tows.' },
  ],
  hidden: [
    { name: 'No barge at all', in: { head: [], k: 3 }, breaks: 'Answering with a tow for each tug. There is nothing to hand out, so the answer is an empty list.', catches: ['Sends tugs off without a barge'] },
    { name: 'One barge, three tugs', in: { head: [8], k: 3 }, breaks: 'Filling up with empty tows. Two of the three tugs go home here.', catches: ['Sends tugs off without a barge'] },
    { name: 'A single tug', in: { head: [4, 9, 4], k: 1 }, breaks: 'A cut where none belongs. The only tug takes the whole tow as it is.' },
    { name: 'Comes out even', in: { head: [3, 1, 4, 1, 5, 9], k: 3 }, breaks: 'Forgetting the arrow at the cut. The lengths are 2, 2, 2 by every rule, but the first tow would still drag all the others along.', catches: ['Leaves the arrow at the cut'] },
    { name: 'One more than there are tugs', in: { head: [6, 2, 8, 7], k: 3 }, breaks: 'Giving the longer tow to the last tug. Right is 2, 1, 1.', catches: ['Puts the longer tows at the end', 'Leaves all that is over to the last tug'] },
    { name: 'Rounded up too often', in: { head: [1, 2, 3, 4, 5], k: 4 }, breaks: 'Two barges for everybody because 5 : 4 is rounded up. The tows 2, 2 and 1 leave the fourth tug with nothing.', catches: ['Rounds up for every tow'] },
    { name: 'Three left over', in: { head: [10, 20, 30, 40, 50, 60, 70], k: 4 }, breaks: 'Hanging all three barges that are left over onto the last tow. One for each of the first three tugs is right.', catches: ['Leaves all that is over to the last tug'] },
    { name: 'The same load on every barge', in: { head: [5, 5, 5, 5, 5], k: 2 }, breaks: 'A rule that looks at the loads. All are equal, and only the count says where to cut.', catches: ['Puts the longer tows at the end'] },
    { name: 'As many barges as tugs', size: 1000, make: (r, n) => ({ head: r.ints(n, 0, 999), k: Math.min(1000, n) }), want: ({ head }) => head.map((x) => [x]), breaks: 'Looking one barge past the cut. Every tow is a single barge, and behind the last one there is nothing.', catches: ['Leaves the arrow at the cut'] },
    { name: 'Largest size, seven tugs', size: 50000, make: (r, n) => ({ head: r.ints(n, 0, 999), k: 7 }), breaks: 'A recursion with one call for each barge. 50,000 calls inside each other are too deep for most languages.', catches: ['Puts the longer tows at the end'] },
    { name: 'Largest size, 997 tugs', size: 50000, make: (r, n) => ({ head: r.ints(n, 0, 999), k: Math.max(2, Math.floor(n / 50.15)) }), breaks: 'Rounding up. With 51 barges for each tug all are gone after 981 tugs, and 16 tugs wait for nothing.', catches: ['Rounds up for every tow'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Sharing out the remainder wrongly. 50,000 barges for 138 tugs leave 44 over, and they go to the first 44 tugs, one each.', catches: ['Puts the longer tows at the end', 'Leaves all that is over to the last tug'] },
  ],
  random: (r, n = r.int(0, 10)) => ({ head: r.ints(n, 0, n > 10 ? 999 : 30), k: n > 10 ? r.int(2, Math.min(1000, n)) : r.int(1, 6) }),
  worst: (n) => ({ head: range(0, n).map((i) => i % 1000), k: Math.min(1000, Math.max(1, n >> 1)) }),
  approaches: [{ code: { js: `
function shareBarges(head, k) {
  let count = 0;                                     //@ begin
  for (let node = head; node; node = node.next) count++;   //@ count
  const least = Math.floor(count / k), extra = count % k;  //@ divide
  const tows = [];                                   //@ divide
  let node = head;                                   //@ divide
  while (node) {
    tows.push(node);                                 //@ size
    const size = least + (tows.length <= extra ? 1 : 0);   //@ size
    for (let i = 1; i < size; i++) node = node.next; //@ walk
    const rest = node.next;                          //@ cut
    node.next = null;                                //@ cut
    node = rest;                                     //@ cut
  }
  return tows;                                       //@ end
}
` } }],
}
