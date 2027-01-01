// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'addResult',
    takes: {
      head: { type: 'list', label: 'Results on the board', min: -60, max: 120, least: 0, upTo: 50000, most: 8 },
      x: { type: 'int', label: 'New result', min: -60, max: 120 },
    },
    gives: 'list',
    valid: ({ head }) => (head.some((v, i) => i && v < head[i - 1]) ? 'The results on the board have to rise from left to right.' : undefined),
  },
  examples: [
    { in: { head: [-4, -1, 2, 5, 9], x: 3 }, out: [-4, -1, 2, 3, 5, 9], why: 'The 3 belongs between 2 and 5.' },
    { in: { head: [-2, 0, 0, 6], x: -5 }, out: [-5, -2, 0, 0, 6], why: 'Nobody was better than −5, so the new node is the first one now.' },
    { in: { head: [1, 4, 4], x: 4 }, out: [1, 4, 4, 4], why: 'Equal results all stay on the board. On which side of them the new one goes makes no difference.' },
  ],
  hidden: [
    { name: 'An empty board', in: { head: [], x: -3 }, breaks: 'Reading the first result before looking whether there is one.', catches: ['Forgets that the new result can be the first'] },
    { name: 'Better than the only one', in: { head: [0], x: -1 }, breaks: 'Starting on the first node and only looking behind it. Then −1 lands behind the 0.', catches: ['Forgets that the new result can be the first'] },
    { name: 'Worse than all others', in: { head: [-8, -3, 1], x: 4 }, breaks: 'Waiting for a larger result to come. None does, and the new one is never hung in.', catches: ['Hangs it in only in front of a larger one', 'Goes one node too far'] },
    { name: 'Right behind the first', in: { head: [-6, 10, 20, 30], x: 0 }, breaks: 'Bending the arrow of the node before too early. Then nobody knows the way to 10, 20 and 30 any more.', catches: ['Bends the arrows in the wrong order'] },
    { name: 'Everybody the same', in: { head: [3, 3, 3], x: 3 }, breaks: 'Treating the board like a set, in which a number stands only once. Here four players have a 3.', catches: ['Leaves out a result that is there already'] },
    { name: 'Exactly par', in: { head: [-5, 0, 5], x: 0 }, breaks: 'Taking a 0 for “nothing there”, or returning the new node instead of the head.', catches: ['Returns the new node', 'Leaves out a result that is there already'] },
    { name: 'Smallest and largest number', in: { head: [-60, -60, 120, 120], x: 120 }, breaks: 'A mark of your own, such as 100, for “larger than every result”.', catches: ['Leaves out a result that is there already'] },
    { name: '9,000 results, the new one is last', size: 9000, make: (r, n) => ({ head: r.ints(n, -60, 119).sort((a, b) => a - b), x: 120 }), breaks: 'Giving up at the last node. There is nothing larger than 120 to stop at.', catches: ['Hangs it in only in front of a larger one', 'Goes one node too far'] },
    { name: 'Largest size, results by chance', size: 50000, make: 'random', breaks: 'Starting at the head again after every step. The place lies far inside the list, so that adds up to many millions of steps.', catches: ['Returns the new node'] },
    { name: 'Largest size, the new one is first', size: 50000, make: (r, n) => ({ head: r.ints(n, 0, 120).sort((a, b) => a - b), x: -60 }), breaks: 'Returning the old head. The new node stands before it, and nobody would see it.', catches: ['Forgets that the new result can be the first'] },
  ],
  random: (r, n = r.int(0, 8)) => ({ head: r.ints(n, n > 8 ? -60 : -9, n > 8 ? 120 : 15).sort((a, b) => a - b), x: n > 8 ? r.int(-20, 90) : r.int(-10, 16) }),
  worst: (n) => ({ head: from(0, n).map((i) => Math.floor((i * 170) / n) - 60), x: 120 }),
  approaches: [{ code: { js: `
function addResult(head, x) {
  const gate = new ListNode(0, head);              //@ gate
  let before = gate;                               //@ gate
  while (before.next && before.next.value < x) {
    before = before.next;                          //@ walk
  }
  const node = new ListNode(x, before.next);       //@ new
  before.next = node;                              //@ hook
  return gate.next;                                //@ end
}
` } }],
}
