// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  call: {
    name: 'reverseGroups',
    takes: {
      head: { type: 'list', label: 'Linked list', min: 0, max: 9999, least: 0, upTo: 100000, most: 8 },
      k: { type: 'int', label: 'Size of a group', min: 1, max: 100000 },
    },
    gives: 'list',
  },
  examples: [
    { in: { head: [5, 1, 8, 3, 9, 2, 7, 4], k: 3 }, out: [8, 1, 5, 2, 9, 3, 7, 4], why: '5, 1, 8 and 3, 9, 2 are full groups and turn around. 7 and 4 are only two, so they stay.' },
    { in: { head: [16, 12, 14, 19], k: 2 }, out: [12, 16, 19, 14], why: 'The second group ends exactly at the end of the belt. It is full and turns too.' },
    { in: { head: [30, 80], k: 3 }, out: [30, 80], why: 'There is no full group, so nothing happens.' },
  ],
  cases: [
    { name: 'Empty belt', in: { head: [], k: 2 } },
    { name: 'k is 1', in: { head: [1, 2, 3], k: 1 } },
    { name: 'The whole list is one group', in: { head: [1, 2, 3, 4], k: 4 } },
    { name: 'One parcel too few', in: { head: [1, 2, 3, 4], k: 5 } },
    { name: 'k far larger than the list', in: { head: [1, 2, 3], k: 100000 } },
    { name: 'Three groups and one left over', in: { head: [1, 2, 3, 4, 5, 6, 7], k: 2 } },
    { name: 'Two groups of four', in: { head: [1, 2, 3, 4, 5, 6, 7, 8], k: 4 } },
    { name: 'Equal numbers', in: { head: [6, 6, 1, 6, 6], k: 3 } },
    { name: 'Smallest and largest number', in: { head: [0, 9999, 9999, 0, 0], k: 2 } },
    { name: '700 parcels in groups of 33', in: { head: from(0, 700), k: 33 } },
  ],
  large: [1000, 100000],
  random: (r, n) => ({ head: r.ints(n ?? r.int(0, 8), 0, n ? 9999 : 60), k: n ? r.int(2, 40) : r.chance(0.8) ? r.int(1, 3) : r.int(4, 9) }),
  worst: (n) => ({ head: from(0, n).map((i) => i % 1000), k: 7 }),
  approaches: [{ code: { js: `
function reverseGroups(head, k) {
  const gate = new ListNode(0, head);            //@ gate
  let before = gate;                             //@ gate
  while (true) {
    let last = before;
    for (let i = 0; i < k; i++) {
      last = last.next;                          //@ count short
      if (!last) return gate.next;               //@ short end
    }
    const tail = before.next, rest = last.next;  //@ count
    let node = tail, turned = rest;
    while (node !== rest) {
      const after = node.next;                   //@ turn
      node.next = turned;                        //@ turn
      turned = node;                             //@ turn
      node = after;
    }
    before.next = last;                          //@ hook
    before = tail;                               //@ hook
  }
}
` } }],
}
