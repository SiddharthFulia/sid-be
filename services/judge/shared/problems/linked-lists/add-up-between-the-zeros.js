// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const beltOf = (r, n, divider, price) => {
  const belt = [0]
  while (belt.length < n - 1) belt.push(belt[belt.length - 1] && belt.length < n - 2 && r.chance(divider) ? 0 : price())
  return [...belt, 0]
}
export default {
  level: 'easy',
  call: {
    name: 'toPay',
    takes: { belt: { type: 'list', label: 'Prices on the belt, 0 is a bar', min: 0, max: 20000, least: 3, upTo: 100000, most: 9 } },
    gives: 'list',
    valid({ belt }) {
      if (belt[0] !== 0 || belt[belt.length - 1] !== 0) return 'The belt has to begin and to end with a 0.'
      if (belt.some((x, i) => i && x === 0 && belt[i - 1] === 0)) return 'Two zeros may not stand directly behind each other.'
    },
  },
  examples: [
    { in: { belt: [0, 85, 40, 0, 60, 0] }, out: [125, 60], why: 'Two customers. The first one pays 85 + 40, and the second one bought a single thing for 60.' },
    { in: { belt: [0, 70, 70, 70, 0] }, out: [210], why: 'One customer with three things of the same price. Two bars make only one group.' },
    { in: { belt: [0, 5, 20, 0, 8, 0, 8, 0] }, out: [25, 8, 8], why: 'The last two customers pay the same, but each of them has a node in the answer.' },
  ],
  hidden: [
    { name: 'One thing on the belt', in: { belt: [0, 9, 0] }, breaks: 'A 0 too much, in front or behind. There is one customer, so the answer has one node.' },
    { name: 'One thing for each customer', in: { belt: [0, 7, 0, 90, 0, 7, 0] }, breaks: 'A sum that is not set back to 0. The second customer would pay the 7 of the first one as well.', catches: ['Goes on adding behind a bar', 'Jumps over the first thing behind a bar', 'Takes the next bar for the end of the belt'] },
    { name: 'Two customers pay the same', in: { belt: [0, 30, 20, 0, 50, 0] }, breaks: 'Writing a sum only when somebody new begins. Nobody comes after the second customer, and that 50 is lost.', catches: ['Goes on adding behind a bar', 'Takes the next bar for the end of the belt'] },
    { name: 'Two things behind the last but one bar', in: { belt: [0, 11, 0, 4, 6, 0] }, breaks: 'Going on to the next node twice at a bar. Then the 4 is never seen, and the last customer pays 6.', catches: ['Jumps over the first thing behind a bar'] },
    { name: 'One customer with a full belt', in: { belt: [0, 1, 2, 3, 4, 5, 6, 0] }, breaks: 'Joining a thing with its neighbour only once. This customer has six things, and the sum is 21.', catches: ['Joins a thing only once with the next one'] },
    { name: 'Largest size, one customer', size: 100000, make: (r, n) => ({ belt: [0, ...Array(n - 2).fill(20000), 0] }), want: ({ belt }) => [(belt.length - 2) * 20000], breaks: 'A recursion that first goes to the end of the belt: 100,000 calls inside each other are too many.', catches: ['Joins a thing only once with the next one'] },
    { name: 'Longest belt, one thing each', size: 99999, make: (r, n) => ({ belt: range(0, n | 1).map((i) => (i % 2 ? r.int(1, 20000) : 0)) }), want: ({ belt }) => belt.filter((x) => x), breaks: 'Building the answer by walking to its end for every new node. With 49,999 customers that is more than a billion steps.', catches: ['Goes on adding behind a bar', 'Jumps over the first thing behind a bar', 'Takes the next bar for the end of the belt'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Any slip at a bar, 10,000 times and more. Groups of one thing and of many follow each other without any order.', catches: ['Goes on adding behind a bar', 'Jumps over the first thing behind a bar', 'Joins a thing only once with the next one', 'Takes the next bar for the end of the belt'] },
  ],
  random: (r, n = r.int(3, 9)) => ({ belt: beltOf(r, n, n > 9 ? 0.2 : 0.5, () => r.int(1, n > 9 ? 20000 : 9)) }),
  worst: (n) => ({ belt: range(0, n).map((i) => (i === n - 1 || (i % 2 === 0 && i < n - 2) ? 0 : 5)) }),
  approaches: [{ code: { js: `
function toPay(belt) {
  let last = belt, total = 0;         //@ begin
  for (let node = belt.next; node; node = node.next) {
    if (node.value !== 0) {
      total += node.value;            //@ add
    } else {
      node.value = total;             //@ close
      last.next = node;               //@ close
      last = node;                    //@ close
      total = 0;                      //@ again
    }
  }
  return belt.next;                   //@ end
}
` } }],
}
