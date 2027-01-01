// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'turnEvenGroups',
    takes: { head: { type: 'list', label: 'Numbers on the beads', min: 0, max: 9999, least: 1, upTo: 50000, most: 10 } },
    gives: 'list',
  },
  examples: [
    { in: { head: [7, 3, 8, 2, 9, 4, 6, 1, 5] }, out: [7, 8, 3, 2, 9, 4, 6, 1, 5], why: 'The groups are 7, then 3 and 8, then 2, 9, 4, then 6, 1, 5. Only the second has an even number. The last one should have four beads, but three are left, and three is odd.' },
    { in: { head: [4, 9, 2, 7, 5] }, out: [4, 2, 9, 5, 7], why: 'The third group should have three beads and gets two, 7 and 5. Two is even, so it is turned.' },
    { in: { head: [8, 3] }, out: [8, 3], why: 'Both groups have one bead. Nothing is turned.' },
  ],
  hidden: [
    { name: 'One bead', in: { head: [5] }, breaks: 'Asking for the bead behind the first one and reading its number. There is none.' },
    { name: 'Two left where four should be', in: { head: [1, 2, 3, 4, 5, 6, 7, 8] }, breaks: 'Turning only groups that are full. Here 7 and 8 are two beads, and two is even.', catches: ['Leaves the last group alone when it is not full'] },
    { name: 'Four left where five should be', in: { head: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24] }, breaks: 'Going by the planned size of five, which is odd. The last group has four beads and is turned.', catches: ['Goes by the planned size of the last group', 'Leaves the last group alone when it is not full'] },
    { name: 'Three groups, all full', in: { head: [10, 20, 30, 40, 50, 60] }, breaks: 'Forgetting to lead the turned pair on to the rest, which drops 40, 50 and 60 from the string.', catches: ['Loses everything behind a turned group', 'Turns the odd groups as well'] },
    { name: 'Four groups, all full', in: { head: [9, 8, 7, 6, 5, 4, 3, 2, 1, 0] }, breaks: 'Going on from the wrong end of the turned pair. Then the third group begins one bead too early.', catches: ['Goes on from the wrong end of a turned group'] },
    { name: 'Equal numbers side by side', in: { head: [6, 6, 1, 1, 6, 6, 1, 6] }, breaks: 'Finding the end of a group by the number on a bead instead of by the bead itself.', catches: ['Leaves the last group alone when it is not full'] },
    { name: 'Smallest and largest number', in: { head: [0, 9999, 0, 0, 9999] }, breaks: 'Taking a bead with the number 0 for the end of the string.', catches: ['Goes by the planned size of the last group'] },
    { name: 'The last group has 120 of 141', size: 9990, make: (r, n) => ({ head: from(0, n) }), breaks: 'Going by the plan far out on the string: 140 full groups use 9,870 beads, and 120 are left of a group of 141.', catches: ['Goes by the planned size of the last group', 'Leaves the last group alone when it is not full'] },
    { name: 'Largest size, numbers by chance', size: 50000, make: 'random', breaks: 'One step of a recursion for every bead. 50,000 calls inside each other are more than most languages allow.', catches: ['Turns the odd groups as well'] },
    { name: 'Largest size, counted through', size: 50000, make: 'worst', breaks: 'Walking from the first bead again for every bead. That adds up to 1.25 billion steps.', catches: ['Loses everything behind a turned group'] },
  ],
  random: (r, n = r.int(1, 10)) => ({ head: r.ints(n, 0, n > 10 ? 9999 : 40) }),
  worst: (n) => ({ head: from(0, n).map((i) => i % 10000) }),
  approaches: [{ code: { js: `
function turnEvenGroups(head) {
  let before = head, size = 2;               //@ begin
  while (before.next) {
    let last = before, count = 0;            //@ count
    while (count < size && last.next) {      //@ count
      last = last.next;                      //@ count
      count++;                               //@ count
    }
    if (count % 2) {
      before = last;                         //@ skip
    } else {
      const first = before.next, rest = last.next;
      let node = first, turned = rest;
      while (node !== rest) {
        const after = node.next;             //@ turn
        node.next = turned;                  //@ turn
        turned = node;                       //@ turn
        node = after;                        //@ turn
      }
      before.next = last;                    //@ hook
      before = first;                        //@ hook
    }
    size++;
  }
  return head;                               //@ end
}
` } }],
}
