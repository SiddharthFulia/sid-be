// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'bagsBetween',
    takes: { head: { type: 'list', label: 'Apples in the crates', min: 1, max: 1000000000, least: 1, upTo: 50000, most: 5 } },
    gives: 'list',
  },
  examples: [
    { in: { head: [28, 42, 9] }, out: [28, 14, 42, 3, 9], why: '28 and 42 apples both fit into bags of 14. For 42 and 9 the largest bag has 3 apples.' },
    { in: { head: [5, 5, 20] }, out: [5, 5, 5, 5, 20], why: 'Two crates with 5 apples each need one bag of 5 each. And 20 apples are four such bags.' },
    { in: { head: [16, 27] }, out: [16, 1, 27], why: 'No larger number divides both 16 and 27, so each apple gets a bag of its own.' },
  ],
  hidden: [
    { name: 'A single crate', in: { head: [12] }, breaks: 'Reading the number of a neighbour that does not exist.' },
    { name: 'The last pair', in: { head: [10, 4, 6, 15] }, breaks: 'Stopping one pair too early. 6 and 15 need a bag of 3 between them.', catches: ['Leaves out the last pair'] },
    { name: 'Three alike', in: { head: [8, 8, 8] }, breaks: 'Going on from the new node instead of the next crate. It is an 8 as well, and the next pair would never end.', catches: ['Goes on from the new node'] },
    { name: 'Each pair for itself', in: { head: [30, 12, 9, 45, 50] }, breaks: 'Taking the size from the pair before into the next one. 9 and 45 fit into bags of 9, whatever stood before them.', catches: ['Takes the size of the pair before along'] },
    { name: 'More than one remainder', in: { head: [26, 10, 35, 21] }, breaks: 'Stopping after the first remainder. 26 leaves 6 when divided by 10, but the largest common size is 2.', catches: ['Takes only one remainder'] },
    { name: 'The rest of the list', in: { head: [3, 6, 7, 14, 1] }, breaks: 'Bending the arrow to the new node before the way to the next crate is safe. Everything behind it is lost.', catches: ['Loses the crates behind'] },
    { name: 'Nearly a billion apples', size: 1000, make: (r, n) => ({ head: range(0, n).map(() => 1000000000 - r.int(0, 999)) }), breaks: 'Trying every size from the smaller number down. These neighbours have less than 1,000 in common, which comes up at the very end.', catches: ['try-every-size'] },
    { name: 'A thousand small crates by chance', size: 1000, make: (r, n) => ({ head: r.list(n, () => r.int(1, 99) * r.pick([1, 6, 12, 30])) }), breaks: 'A slip that shows only in a long list, at some pair in the middle.', catches: ['Takes the size of the pair before along', 'Takes only one remainder'] },
    { name: 'Largest size, the slowest remainders', size: 50000, make: 'worst', want: ({ head }) => head.flatMap((v, i) => (i ? [1, v] : [v])), breaks: 'Trying every size, or a call inside a call for each crate. These two numbers need more than 40 remainders each time.', catches: ['try-every-size'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Walking from the head to each place where a node is put in. That adds up to billions of steps.', catches: ['try-every-size', 'Leaves out the last pair'] },
  ],
  random: (r, n = r.int(1, 5)) => ({ head: r.list(n, () => (n > 8 ? r.int(1, 30000) * r.pick([2, 6, 12, 30, 420, 30030]) : r.int(1, 8) * r.pick([1, 2, 3, 6]))) }),
  worst: (n) => ({ head: range(0, n).map((i) => (i % 2 ? 433494437 : 701408733)) }),
  approaches: [{ code: { js: `
function common(a, b) {
  while (b !== 0) [a, b] = [b, a % b];
  return a;
}

function bagsBetween(head) {
  let node = head;                             //@ begin
  while (node.next) {
    const size = common(node.value, node.next.value);   //@ size
    node.next = new ListNode(size, node.next); //@ put
    node = node.next.next;                     //@ next
  }
  return head;                                 //@ end
}
` } }],
}
