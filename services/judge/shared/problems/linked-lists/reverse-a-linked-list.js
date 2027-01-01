// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'turnAround',
    takes: { head: { type: 'list', label: 'Linked list', min: -1000, max: 1000, least: 0, upTo: 100000, most: 7 } },
    gives: 'list',
  },
  examples: [
    { in: { head: [4, 9, 2, 7] }, out: [7, 2, 9, 4], why: 'The 7 was last and comes first now. The 4 has become the end.' },
    { in: { head: [5, 5, 8] }, out: [8, 5, 5], why: 'Equal values are fine. Both nodes with a 5 move to the back.' },
    { in: { head: [] }, out: [], why: 'Without a node there is no arrow to turn.' },
  ],
  cases: [
    { name: 'A single node', in: { head: [3] } },
    { name: 'Two nodes', in: { head: [1, 2] } },
    { name: 'The same from both sides', in: { head: [6, 1, 6] } },
    { name: 'All values equal', in: { head: [4, 4, 4, 4] } },
    { name: 'Smallest and largest value', in: { head: [-1000, 0, 1000] } },
    { name: '800 nodes', in: { head: Array.from({ length: 800 }, (_, i) => i) } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 7)) => ({ head: r.ints(n, 0, n > 7 ? 1000 : 20) }),
  worst: (n) => ({ head: Array.from({ length: n }, (_, i) => i % 1000) }),
  approaches: [{ code: { js: `
function turnAround(head) {
  let turned = null, node = head;  //@ begin
  while (node) {
    const rest = node.next;        //@ keep
    node.next = turned;            //@ turn
    turned = node;                 //@ move
    node = rest;                   //@ move
  }
  return turned;                   //@ end
}
` } }],
}
