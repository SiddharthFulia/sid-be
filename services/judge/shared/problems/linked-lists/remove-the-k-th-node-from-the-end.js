// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const nodes = (n) => `${n} ${n === 1 ? 'node' : 'nodes'}`
export default {
  level: 'medium',
  call: {
    name: 'removeFromEnd',
    takes: {
      head: { type: 'list', label: 'Linked list', min: -1000, max: 1000, least: 1, upTo: 100000, most: 7 },
      k: { type: 'int', label: 'Number from the end, k', min: 1, max: 100000, most: 7 },
    },
    gives: 'list',
    valid: ({ head, k }) => (k > head.length ? `Number from the end, k: the list has only ${nodes(head.length)}.` : undefined),
  },
  examples: [
    { in: { head: [6, 1, 8, 3, 5], k: 2 }, out: [6, 1, 8, 5], why: 'From the end the 5 is number 1 and the 3 is number 2. The 3 goes.' },
    { in: { head: [4, 9, 7], k: 3 }, out: [9, 7], why: 'The third from the end is the first node here. The list begins with the 9 now.' },
    { in: { head: [2], k: 1 }, out: [], why: 'The only node goes, nothing is left.' },
  ],
  cases: [
    { name: 'The last node goes', in: { head: [1, 2, 3, 4], k: 1 } },
    { name: 'Two nodes, the first goes', in: { head: [1, 2], k: 2 } },
    { name: 'Two nodes, the last goes', in: { head: [1, 2], k: 1 } },
    { name: 'The middle of three', in: { head: [5, 0, 9], k: 2 } },
    { name: 'The first of six', in: { head: [6, 5, 4, 3, 2, 1], k: 6 } },
    { name: 'Smallest and largest value', in: { head: [-1000, 1000, 0], k: 2 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 7)) { return { head: r.ints(n, 0, n > 7 ? 1000 : 20), k: r.int(1, n) } },
  worst: (n) => ({ head: range(0, n).map((i) => i % 1000), k: Math.ceil(n / 2) }),
  approaches: [{ code: { js: `
function removeFromEnd(head, k) {
  const helper = new ListNode(0, head);  //@ begin
  let front = helper, rear = helper;     //@ begin
  for (let i = 0; i < k; i++) {          //@ ahead
    front = front.next;                  //@ step
  }
  while (front.next) {                   //@ walk
    front = front.next;                  //@ together
    rear = rear.next;                    //@ together
  }
  rear.next = rear.next.next;            //@ cut
  return helper.next;                    //@ end
}
` } }],
}
