// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'foldList',
    takes: { head: { type: 'list', label: 'Linked list', min: 0, max: 1000, least: 0, upTo: 50000, most: 7 } },
    gives: 'list',
  },
  examples: [
    { in: { head: [3, 9, 4, 7, 2, 8] }, out: [3, 8, 9, 2, 4, 7], why: 'From the front come 3, 9, 4 and from the back 8, 2, 7, always in turn.' },
    { in: { head: [6, 1, 5, 2, 7] }, out: [6, 7, 1, 2, 5], why: 'With an odd number the flag in the middle, the 5, has no partner. It comes last.' },
    { in: { head: [40, 90] }, out: [40, 90], why: 'First and last are in this order already.' },
  ],
  cases: [
    { name: 'No flag', in: { head: [] } },
    { name: 'One flag', in: { head: [5] } },
    { name: 'Three flags', in: { head: [1, 2, 3] } },
    { name: 'Four flags', in: { head: [1, 2, 3, 4] } },
    { name: 'Five flags', in: { head: [1, 2, 3, 4, 5] } },
    { name: 'Seven flags', in: { head: [1, 2, 3, 4, 5, 6, 7] } },
    { name: 'All numbers equal', in: { head: [2, 2, 2, 2, 2, 2] } },
    { name: 'Smallest and largest number', in: { head: [0, 0, 1000, 1000, 0] } },
    { name: '801 flags', in: { head: from(0, 801) } },
  ],
  large: [1000, 50000],
  random: (r, n = r.int(0, 7)) => ({ head: r.ints(n, 0, n > 7 ? 1000 : 40) }),
  worst: (n) => ({ head: from(0, n).map((i) => i % 1000) }),
  approaches: [{ code: { js: `
function foldList(head) {
  if (!head) return null;             //@ none
  let slow = head, fast = head;       //@ begin
  while (fast.next && fast.next.next) {
    slow = slow.next;                 //@ half
    fast = fast.next.next;            //@ half
  }
  let node = slow.next, back = null;  //@ cut
  slow.next = null;                   //@ cut
  while (node) {
    const rest = node.next;
    node.next = back;                 //@ turn
    back = node;                      //@ turn
    node = rest;                      //@ turn
  }
  let front = head;
  while (back) {
    const f = front.next, b = back.next;
    front.next = back;                //@ tie
    back.next = f;                    //@ tie
    front = f;
    back = b;
  }
  return head;                        //@ end
}
` } }],
}
