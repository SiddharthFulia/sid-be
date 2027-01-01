// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const mirrored = (half, middle = []) => [...half, ...middle, ...[...half].reverse()]
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'readsSameBothWays',
    takes: { head: { type: 'list', label: 'Linked list', min: 0, max: 1000, least: 0, upTo: 100000, most: 7, stays: true } },
    gives: 'bool',
  },
  examples: [
    { in: { head: [2, 7, 4, 7, 2] }, out: true, why: 'From behind it is 2, 7, 4, 7, 2 as well. The 4 in the middle has no partner and needs none.' },
    { in: { head: [6, 3, 1, 6] }, out: false, why: 'Both ends are 6, but behind the first one comes a 3 and before the last one a 1.' },
    { in: { head: [9, 9, 4, 4] }, out: false, why: 'Every colour is there twice, yet from behind it begins with a 4.' },
    { in: { head: [5, 8, 8, 5] }, out: true, why: 'With an even number of beads the two in the middle have to be equal.' },
  ],
  cases: [
    { name: 'No bead', in: { head: [] } },
    { name: 'One bead', in: { head: [8] } },
    { name: 'Two equal beads', in: { head: [3, 3] } },
    { name: 'Two different beads', in: { head: [3, 0] } },
    { name: 'All beads equal', in: { head: [1, 1, 1, 1, 1, 1] } },
    { name: 'Only the innermost pair differs', in: { head: [1, 2, 3, 4, 2, 1] } },
    { name: 'The same row twice', in: { head: [4, 5, 6, 4, 5, 6] } },
    { name: 'Two colours in turn', in: { head: [1, 2, 1, 2] } },
    { name: 'Smallest and largest colour', in: { head: [1000, 0, 0, 1000] } },
    { name: '801 beads, one wrong', in: { head: mirrored(from(0, 400), [400]).map((x, i) => (i === 700 ? x + 1 : x)) } },
    { name: 'Three beads, the same both ways', in: { head: [5, 9, 5] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 7)) {
    const half = r.ints(n >> 1, 1, n > 7 ? 1000 : 3), out = mirrored(half, n % 2 ? [r.int(1, 3)] : [])
    if (n > 7 ? false : r.chance(0.5)) out[r.int(0, n - 1)] = r.int(1, 3)
    return { head: out.slice(0, n) }
  },
  worst: (n) => ({ head: mirrored(from(0, n >> 1).map((i) => i % 1000), n % 2 ? [7] : []) }),
  approaches: [{ code: { js: `
function turn(node) {
  let before = null;
  while (node) {
    const rest = node.next;
    node.next = before;
    before = node;
    node = rest;
  }
  return before;
}

function readsSameBothWays(head) {
  let slow = head, fast = head;
  while (fast && fast.next) {
    slow = slow.next;                   //@ middle
    fast = fast.next.next;              //@ middle
  }
  const last = turn(slow);              //@ turn
  let front = head, back = last, same = true;
  while (back && same) {
    same = front.value === back.value;  //@ equal differ
    front = front.next;                 //@ equal
    back = back.next;                   //@ equal
  }
  turn(last);                           //@ mend
  return same;                          //@ end
}
` } }],
}
