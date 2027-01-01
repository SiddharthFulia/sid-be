// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const most = (list) => list.reduce((a, b) => (b > a ? b : a), 0)
export default {
  level: 'easy',
  sections: ['stacks-and-queues', 'two-pointers'],
  call: {
    name: 'heaviestPair',
    takes: { head: { type: 'list', label: 'Weights, the first child first', min: 8, max: 150, least: 2, upTo: 50000, most: 10 } },
    gives: 'int',
    valid: ({ head }) => (head.length % 2 ? 'The number of children has to be even.' : undefined),
  },
  examples: [
    { in: { head: [41, 27, 55, 38, 63, 19] }, out: 93, why: 'The pairs are 41 + 19 = 60, 27 + 63 = 90 and 55 + 38 = 93. The two heaviest children, 63 and 55, do not sit together.' },
    { in: { head: [20, 35, 62, 17, 48, 26, 71, 33] }, out: 106, why: 'The second child weighs 35 and the last but one 71. The other three pairs make 53, 88 and 65.' },
  ],
  hidden: [
    { name: 'Two children', in: { head: [12, 90] }, breaks: 'Leaving out a node in the middle, as for an odd number. These two are the only pair.', catches: ['Leaves one child out in the middle'] },
    { name: 'The heavy pair sits outside', in: { head: [80, 10, 20, 75] }, breaks: 'Pairing each child with its neighbour. Then the 80 sits with the 10, and the largest sum is 95 and not 155.', catches: ['Pairs children who stand side by side', 'Leaves one child out in the middle'] },
    { name: 'The heavy pair sits in the middle', in: { head: [10, 80, 75, 20] }, breaks: 'Looking at the first and the last child only. They make 30, and the two between them 155.', catches: ['Looks only at the first and the last', 'Pairs children who stand side by side'] },
    { name: 'Two heavy ones in front', in: { head: [140, 130, 9, 12] }, breaks: 'Adding the two largest weights. 140 and 130 both stand in the front half, so they never meet.', catches: ['Adds the two heaviest', 'Pairs children who stand side by side'] },
    { name: 'From light to heavy', in: { head: [10, 20, 30, 40, 50, 60] }, breaks: 'Putting the halves together without turning one. Each right pair makes 70 here, but 30 + 60 would be 90.', catches: ['Pairs the halves in the same direction', 'Adds the two heaviest'] },
    { name: 'All weigh the same', in: { head: [44, 44, 44, 44, 44, 44] }, breaks: 'Starting with a best sum that is too large, or returning a single weight. Every pair makes 88.' },
    { name: 'The lightest and the heaviest', in: { head: [150, 8, 8, 150] }, breaks: 'Pairs that are off by one place. The two of 150 stand at the very ends and make 300 together.', catches: ['Leaves one child out in the middle', 'Pairs the halves in the same direction'] },
    { name: 'Largest size, from light to heavy', size: 50000, make: (r, m, n = m + (m % 2)) => ({ head: range(0, n).map((i) => 8 + Math.floor((143 * i) / n)) }), breaks: 'Halves that run in the same direction. The heaviest of both halves would meet, and no right pair weighs that much.', catches: ['Pairs the halves in the same direction', 'Adds the two heaviest'] },
    { name: 'Largest size, two in the middle', size: 50000, make: (r, m, n = m + (m % 2)) => ({ head: range(0, n).map((i) => (i === n / 2 || i === n / 2 - 1 ? 150 : r.int(8, 99))) }), want: () => 300, breaks: 'A middle that is off by one. Only the 25,000th and the 25,001st child weigh 150, and they sit together.', catches: ['Looks only at the first and the last', 'Leaves one child out in the middle'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Recursion down to the end of the line. 50,000 calls inside each other are too many in most languages.', catches: ['Looks only at the first and the last'] },
  ],
  random: (r, m = 2 * r.int(1, 5), n = m + (m % 2)) => ({ head: r.ints(n, 8, 150) }),
  worst: (m, n = m + (m % 2)) => ({ head: range(0, n).map((i) => 8 + ((i * 37) % 143)) }),
  approaches: [{ code: { js: `
function heaviestPair(head) {
  let front = null, slow = head, fast = head;           //@ begin
  while (fast) {
    fast = fast.next.next;                              //@ turn
    const rest = slow.next;                             //@ turn
    slow.next = front;                                  //@ turn
    front = slow;                                       //@ turn
    slow = rest;                                        //@ turn
  }
  let best = 0;
  while (slow) {
    best = Math.max(best, front.value + slow.value);    //@ pair
    front = front.next;
    slow = slow.next;
  }
  return best;                                          //@ end
}
` } }],
}
