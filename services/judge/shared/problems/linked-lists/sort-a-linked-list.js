// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['sorting'],
  call: {
    name: 'sortList',
    takes: { head: { type: 'list', label: 'Linked list', min: -100000, max: 100000, least: 0, upTo: 50000, most: 7 } },
    gives: 'list',
  },
  examples: [
    { in: { head: [6, 2, 9, 4, 2, 7] }, out: [2, 2, 4, 6, 7, 9], why: 'Two letters go to house 2, and both are in the answer.' },
    { in: { head: [30, 4, 100, 5] }, out: [4, 5, 30, 100], why: 'These are numbers, not words: 100 comes after 30, although it begins with a 1.' },
    { in: { head: [8, -3] }, out: [-3, 8], why: 'Numbers below zero come first.' },
  ],
  cases: [
    { name: 'No letter', in: { head: [] } },
    { name: 'One letter', in: { head: [5] } },
    { name: 'In order already', in: { head: [1, 2, 3, 4, 5] } },
    { name: 'The other way round', in: { head: [5, 4, 3, 2, 1] } },
    { name: 'All to the same house', in: { head: [7, 7, 7, 7] } },
    { name: 'The smallest at the end', in: { head: [2, 3, 4, 5, 1] } },
    { name: 'One, two and three digits', in: { head: [100, 9, 10, 99, 1] } },
    { name: 'Smallest and largest number', in: { head: [100000, 0, -100000, 100000, -1] } },
    { name: '777 letters', in: { head: from(0, 777).map((i) => (i * 389) % 777) } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(0, 7)) {
    const [a, b] = n > 7 ? [-100000, 100000] : r.chance(0.5) ? [0, 6] : [-15, 120]
    return { head: r.ints(n, a, b) }
  },
  worst: (n) => ({ head: from(0, n) }),
  approaches: [{ code: { js: `
function cut(node, size) {
  for (let i = 1; i < size && node; i++) node = node.next;
  if (!node) return null;
  const rest = node.next;
  node.next = null;
  return rest;
}

function merge(end, a, b) {
  while (a && b) {
    if (a.value <= b.value) { end.next = a; a = a.next; }
    else { end.next = b; b = b.next; }
    end = end.next;
  }
  end.next = a || b;
  while (end.next) end = end.next;
  return end;
}

function sortList(head) {
  let count = 0;
  for (let node = head; node; node = node.next) count++;  //@ count
  const gate = new ListNode(0, head);
  for (let size = 1; size < count; size *= 2) {           //@ one round size
    let end = gate, node = gate.next;
    while (node) {
      const a = node;
      const b = cut(a, size);                             //@ cut
      node = cut(b, size);                                //@ cut
      end = merge(end, a, b);                             //@ merge
    }
  }
  return gate.next;                                       //@ end
}
` } }],
}
