// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'withoutSoloist',
    takes: { head: { type: 'list', label: 'Ages from left to right', min: 6, max: 99, least: 1, upTo: 50000, most: 9 } },
    gives: 'list',
  },
  examples: [
    { in: { head: [31, 54, 22, 47, 63, 38] }, out: [31, 54, 22, 63, 38], why: 'Six singers, so the 22 and the 47 both stand in the middle. The one farther right steps out.' },
    { in: { head: [44, 26, 71] }, out: [44, 71], why: 'Of three singers the second one is the middle.' },
    { in: { head: [58, 33] }, out: [58], why: 'With two singers the second one is the one farther right, and it is the last of the row as well.' },
  ],
  hidden: [
    { name: 'The only singer', in: { head: [17] }, breaks: 'Asking for the node before the middle when there is none. The only singer steps out and the row is empty.', catches: ['Leaves a single singer standing', 'Lets both walkers begin in front of the row'] },
    { name: 'The soloist stands last', in: { head: [12, 80] }, breaks: 'Writing the next singer over the soloist. Nobody stands behind the second of two.', catches: ['Writes the next singer over the soloist', 'Takes the first of two middles'] },
    { name: 'Two of the same age', in: { head: [50, 50] }, breaks: 'Returning the row as it was. Both are 50, but one singer has to be missing.', catches: ['Writes the next singer over the soloist'] },
    { name: 'One on each side', in: { head: [6, 99, 7] }, breaks: 'Stopping on the middle and bending **its** arrow. Then the 7 is missing and the 99 stays.', catches: ['Takes out the one behind the middle', 'Lets both walkers begin in front of the row'] },
    { name: 'Two middles', in: { head: [20, 21, 22, 23] }, breaks: 'Taking the first of the two in the middle. The one farther right is the 22.', catches: ['Takes the first of two middles', 'Takes out the one behind the middle'] },
    { name: 'Five in the row', in: { head: [8, 16, 24, 32, 40] }, breaks: 'Walkers that start at the same place in front of the row. With an odd number the slow one comes one step too far.', catches: ['Lets both walkers begin in front of the row'] },
    { name: 'All of one age but one', in: { head: [30, 30, 30, 9, 30, 30] }, breaks: 'A slip by one to either side. Then the 9 would still be in the row.', catches: ['Takes the first of two middles', 'Takes out the one behind the middle'] },
    { name: 'Largest size, one is older', size: 50000, make: (r, n) => ({ head: range(0, n).map((i) => (i === n >> 1 ? 99 : 40)) }), want: ({ head }) => head.filter((x) => x === 40), breaks: 'A slip by one in a long row. 49,999 singers are 40, and only the one in the middle is 99.', catches: ['Takes the first of two middles', 'Takes out the one behind the middle'] },
    { name: 'Largest odd size, by chance', size: 49999, make: (r, n) => ({ head: r.ints(n, 6, 99) }), breaks: 'A recursion with one call for each singer. Python stops long before 49,999 calls inside each other.', catches: ['Lets both walkers begin in front of the row'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ head: r.ints(n, 6, 99) }),
  worst: (n) => ({ head: range(0, n).map((i) => 6 + (i % 94)) }),
  approaches: [{ code: { js: `
function withoutSoloist(head) {
  const front = new ListNode(0, head);   //@ front
  let slow = front, fast = head;         //@ front
  while (fast && fast.next) {
    slow = slow.next;                    //@ move
    fast = fast.next.next;               //@ move
  }
  slow.next = slow.next.next;            //@ skip
  return front.next;                     //@ end
}
` } }],
}
