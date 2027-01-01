// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const rising = (r, n, most) => r.ints(n, 0, most).sort((a, b) => a - b)
export default {
  level: 'medium',
  call: {
    name: 'onlySingles',
    takes: { head: { type: 'list', label: 'Codes in rising order', min: 0, max: 1000000, least: 0, upTo: 100000, most: 7 } },
    gives: 'list',
    valid: ({ head }) => (head.some((v, i) => i && v < head[i - 1]) ? 'Codes in rising order: each one has to be as large as the one before, or larger.' : undefined),
  },
  examples: [
    { in: { head: [2, 2, 5, 8, 8] }, out: [5], why: 'The codes 2 and 8 were handed in twice, so both tickets of each are void. Only 5 is there once.' },
    { in: { head: [1, 4, 4, 4, 6, 9] }, out: [1, 6, 9], why: 'All three tickets with the code 4 go. The others stay in their order.' },
    { in: { head: [3, 3, 7, 7] }, out: [], why: 'Two runs side by side. No ticket is left.' },
    { in: { head: [10, 20, 30] }, out: [10, 20, 30], why: 'Every code is there only once, so nothing changes.' },
  ],
  cases: [
    { name: 'No ticket', in: { head: [] } },
    { name: 'One ticket', in: { head: [7] } },
    { name: 'All with the same code', in: { head: [5, 5, 5, 5, 5] } },
    { name: 'Copies only at the front', in: { head: [1, 1, 2, 3] } },
    { name: 'Copies only at the end', in: { head: [1, 2, 3, 3] } },
    { name: 'Two runs side by side, then a single one', in: { head: [2, 2, 6, 6, 9] } },
    { name: 'Runs and single ones in turn', in: { head: [1, 2, 2, 3, 4, 4, 5] } },
    { name: 'Three, then three', in: { head: [4, 4, 4, 5, 5, 5, 6] } },
    { name: 'Smallest and largest code', in: { head: [0, 1000000, 1000000] } },
    { name: '700 tickets', in: { head: from(0, 700).map((i) => i - (i % 7 < 3 ? i % 7 : 0)) } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 7)) => ({ head: n > 7 ? rising(r, n, Math.min(1000000, 2 * n)) : rising(r, n, 6) }),
  worst: (n) => ({ head: from(0, n).map((i) => i - (i % 5 === 1 ? 1 : 0)) }),
  approaches: [{ code: { js: `
function onlySingles(head) {
  const leader = new ListNode(0, head);                           //@ leader
  let last = leader;                                              //@ leader
  while (last.next) {
    const first = last.next;                                      //@ look
    let end = first;
    while (end.next && end.next.value === first.value)            //@ run
      end = end.next;                                             //@ run
    if (end === first) {
      last = first;                                               //@ alone
    } else {
      last.next = end.next;                                       //@ skip
    }
  }
  return leader.next;                                             //@ end
}
` } }],
}
