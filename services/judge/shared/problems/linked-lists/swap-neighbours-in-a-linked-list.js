// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'swapNeighbours',
    takes: { head: { type: 'list', label: 'Linked list', min: 0, max: 1000, least: 0, upTo: 100000, most: 7 } },
    gives: 'list',
  },
  examples: [
    { in: { head: [7, 2, 9, 4, 6] }, out: [2, 7, 4, 9, 6], why: '7 and 2 change places, 9 and 4 do too. The 6 has no partner and stays at the end.' },
    { in: { head: [12, 35] }, out: [35, 12], why: 'One pair, and the 35 leads the line now.' },
    { in: { head: [5, 5, 3, 8] }, out: [5, 5, 8, 3], why: 'The two with a 5 change places as well, one just cannot see it.' },
    { in: { head: [] }, out: [], why: 'Nobody is in the line.' },
  ],
  cases: [
    { name: 'One dancer', in: { head: [4] } },
    { name: 'Three dancers', in: { head: [1, 2, 3] } },
    { name: 'Two pairs', in: { head: [1, 2, 3, 4] } },
    { name: 'Three pairs', in: { head: [1, 2, 3, 4, 5, 6] } },
    { name: 'Seven dancers', in: { head: [1, 2, 3, 4, 5, 6, 7] } },
    { name: 'All numbers equal', in: { head: [8, 8, 8, 8] } },
    { name: 'Smallest and largest number', in: { head: [1000, 0, 0, 1000] } },
    { name: '801 dancers', in: { head: from(0, 801) } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 7)) => ({ head: r.ints(n, 0, n > 7 ? 1000 : 40) }),
  worst: (n) => ({ head: from(0, n).map((i) => i % 1000) }),
  approaches: [{ code: { js: `
function swapNeighbours(head) {
  const leader = new ListNode(0, head);      //@ leader
  let before = leader;                       //@ leader
  while (before.next && before.next.next) {  //@ look stop
    const one = before.next;                 //@ look
    const two = one.next;                    //@ look
    one.next = two.next;                     //@ rest
    two.next = one;                          //@ turn
    before.next = two;                       //@ turn
    before = one;                            //@ move
  }
  return leader.next;                        //@ end
}
` } }],
}
