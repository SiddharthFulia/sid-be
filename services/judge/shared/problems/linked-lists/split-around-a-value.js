// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'fewFirst',
    takes: {
      head: { type: 'list', label: 'Things in the baskets', min: 0, max: 1000, least: 0, upTo: 100000, most: 7 },
      x: { type: 'int', label: 'Fewer than x', min: 0, max: 1000, most: 99 },
    },
    gives: 'list',
  },
  examples: [
    { in: { head: [7, 4, 9, 5, 2], x: 5 }, out: [4, 2, 7, 9, 5], why: '4 and 2 are smaller than 5 and go first. 7, 9 and 5 follow. In both groups the order is the old one.' },
    { in: { head: [3, 1, 8], x: 6 }, out: [3, 1, 8], why: 'The small ones stand in front already. They are not sorted, so 3 stays before 1.' },
    { in: { head: [6, 9], x: 2 }, out: [6, 9], why: 'Nobody has fewer than 2 things.' },
    { in: { head: [], x: 4 }, out: [], why: 'Nobody waits at the till, so the new line is empty too.' },
  ],
  cases: [
    { name: 'One customer', in: { head: [3], x: 3 } },
    { name: 'Two in the wrong order', in: { head: [8, 1], x: 5 } },
    { name: 'Everybody is small', in: { head: [3, 1, 2], x: 9 } },
    { name: 'Everybody has exactly x', in: { head: [4, 4, 4], x: 4 } },
    { name: 'Always in turn', in: { head: [9, 1, 8, 2, 7, 3], x: 5 } },
    { name: 'The small ones at the end', in: { head: [6, 7, 8, 1, 2], x: 5 } },
    { name: 'The first one is small, the last one too', in: { head: [1, 6, 5, 2], x: 5 } },
    { name: 'Empty and very full baskets', in: { head: [1000, 0, 1000, 0], x: 1000 } },
    { name: '900 customers', in: { head: from(0, 900).map((i) => (i * 37) % 101), x: 50 } },
    { name: 'Nothing is smaller than 0', in: { head: [0, 3, 0], x: 0 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 7)) => (n > 7 ? { head: r.ints(n, 0, 1000), x: r.int(300, 700) } : { head: r.ints(n, 0, 9), x: r.int(0, 10) }),
  worst: (n) => ({ head: from(0, n).map((i) => (i % 2 ? i % 500 : 1000 - (i % 500))), x: 500 }),
  approaches: [{ code: { js: `
function fewFirst(head, x) {
  const upper = new ListNode(0), lower = new ListNode(0);  //@ start
  let few = upper, many = lower;                           //@ start
  for (; head; head = head.next) {
    if (head.value < x) {
      few.next = head;                                     //@ few
      few = head;                                          //@ few
    } else {
      many.next = head;                                    //@ many
      many = head;                                         //@ many
    }
  }
  many.next = null;                                        //@ cut
  few.next = lower.next;                                   //@ join
  return upper.next;                                       //@ end
}
` } }],
}
