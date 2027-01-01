// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'readingFromEnd',
    takes: {
      head: { type: 'list', label: 'Readings, the oldest first', min: -90, max: 60, least: 1, upTo: 50000, most: 9 },
      k: { type: 'int', label: 'Counted from the end', min: 1, max: 50000 },
    },
    gives: 'int',
    valid: ({ head, k }) => (k > head.length ? `There are only ${head.length} readings, so k can be at most ${head.length}.` : undefined),
  },
  examples: [
    { in: { head: [12, 9, 15, 7, 11, 18, 14], k: 3 }, out: 11, why: 'The newest reading is 14, the one before it 18, and the third from the end is 11.' },
    { in: { head: [3, -4, 0], k: 3 }, out: 3, why: 'There are three readings, so the third from the end is the oldest.' },
    { in: { head: [6, 2, 5, 8], k: 1 }, out: 8, why: 'Number 1 from the end is the last node itself.' },
  ],
  hidden: [
    { name: 'Only one reading', in: { head: [-7], k: 1 }, breaks: 'Sending the front walker k + 1 steps ahead. There is no second step to take here.', catches: ['Leaves one node too many between the walkers'] },
    { name: 'The newest of two', in: { head: [20, 31], k: 1 }, breaks: 'Sending the front walker only k − 1 steps ahead. Then the back one falls off the end together with it.', catches: ['Leaves one node too few between the walkers', 'Counts from the front'] },
    { name: 'The oldest of four', in: { head: [4, -1, 6, 2], k: 4 }, breaks: 'Asking for the node before the wanted one. With k as large as the list there is none.', catches: ['Leaves one node too many between the walkers'] },
    { name: 'Exactly in the middle', in: { head: [1, 2, 3, 4, 5], k: 3 }, breaks: 'Being off by one in either direction. From both ends the 3 is the third node.', catches: ['Leaves one node too many between the walkers', 'Leaves one node too few between the walkers'] },
    { name: 'The ring of four is not full twice', in: { head: [9, 8, 7, 6, 5, 4], k: 4 }, breaks: 'Keeping the last four readings in a ring and taking its first place. After six readings the oldest of them lies at the third.', catches: ['Takes the first place of the ring for the oldest'] },
    { name: 'A day with 0 degrees', in: { head: [6, 4, 4, 0, 8, 7], k: 4 }, breaks: 'Taking a reading of 0 for the end of the list, as `while node.value` does.', catches: ['Stops at a reading of 0'] },
    { name: 'Nearly all the same', in: { head: [5, 5, 5, 9, 5, 5], k: 2 }, breaks: 'A slip by one towards the front. Only the node before the wanted one holds a 9.', catches: ['Leaves one node too many between the walkers'] },
    { name: 'Largest size, readings by chance', size: 50000, make: 'random', breaks: 'Going back from the end again and again to find the node before. Every step back costs a walk from the head.', catches: ['Counts from the front'] },
    { name: 'Largest size, the newest', size: 50000, make: (r, n) => ({ head: [...r.ints(n - 1, -90, 59), 60], k: 1 }), want: () => 60, breaks: 'Walking on from every node to see whether the end is near. That is 1.25 billion steps.', catches: ['Leaves one node too few between the walkers', 'Stops at a reading of 0'] },
    { name: 'Largest size, the oldest', size: 50000, make: (r, n) => ({ head: [-90, ...r.ints(n - 1, -89, 60)], k: n }), want: () => -90, breaks: 'A recursion that counts on its way back. 50,000 calls inside each other are too many in most languages.', catches: ['Leaves one node too many between the walkers'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ head: r.ints(n, -90, 60), k: r.int(1, n) }),
  worst: (n) => ({ head: from(0, n).map((i) => (i % 150) - 90), k: Math.ceil(n / 2) }),
  approaches: [{ code: { js: `
function readingFromEnd(head, k) {
  let front = head, back = head;                    //@ begin
  for (let i = 0; i < k; i++) front = front.next;   //@ ahead
  while (front) {
    front = front.next;                             //@ both
    back = back.next;                               //@ both
  }
  return back.value;                                //@ end
}
` } }],
}
