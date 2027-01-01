// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'middleOf',
    takes: { head: { type: 'list', label: 'Linked list', min: -1000, max: 1000, least: 1, upTo: 100000, most: 8 } },
    gives: 'list',
  },
  examples: [
    { in: { head: [8, 3, 5, 1, 9, 4] }, out: [1, 9, 4], why: 'Six nodes have two in the middle, the 5 and the 1. The second one is the 1.' },
    { in: { head: [7, 2, 6] }, out: [2, 6], why: 'With three nodes the middle is plain: one before it, one behind it.' },
    { in: { head: [5] }, out: [5], why: 'A single node is its own middle.' },
  ],
  cases: [
    { name: 'Two nodes', in: { head: [1, 2] } },
    { name: 'Four nodes', in: { head: [1, 2, 3, 4] } },
    { name: 'Five nodes', in: { head: [1, 2, 3, 4, 5] } },
    { name: 'All values equal', in: { head: [3, 3, 3, 3, 3, 3, 3] } },
    { name: 'Smallest and largest value', in: { head: [1000, -1000] } },
    { name: '999 nodes', in: { head: from(0, 999) } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 8)) => ({ head: r.ints(n, 0, n > 8 ? 1000 : 30) }),
  worst: (n) => ({ head: from(0, n).map((i) => i % 1000) }),
  approaches: [{ code: { js: `
function middleOf(head) {
  let slow = head, fast = head;  //@ begin
  while (fast && fast.next) {
    slow = slow.next;            //@ move
    fast = fast.next.next;       //@ move
  }
  return slow;                   //@ end
}
` } }],
}
