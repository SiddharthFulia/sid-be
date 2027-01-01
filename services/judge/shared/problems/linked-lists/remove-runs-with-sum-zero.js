// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const level = (f) => (f < 0 ? `floor −${-f}` : `floor ${f}`)
export default {
  level: 'medium',
  call: {
    name: 'usefulRides',
    takes: { head: { type: 'list', label: 'Floors up or down', min: -50, max: 50, least: 0, upTo: 100000, most: 8 } },
    gives: 'list',
  },
  examples: [
    { in: { head: [4, -6, 2, 3, -5, 5, -4] }, out: [3, -4], why: 'After +4, −6, +2 the lift is where it began, so these three go. Later −5 and +5 bring it back to the same floor.' },
    { in: { head: [1, 2, -3, 1, 4, -4] }, out: [1], why: 'The first three go, and so do +4 and −4. The +1 between them stays.' },
    { in: { head: [5, -2, -3] }, out: [], why: 'The lift ends where it began, so the whole list was for nothing.' },
    { in: { head: [6, 0, -1] }, out: [6, -1], why: 'A ride of 0 floors is a run with the sum 0 all by itself.' },
  ],
  cases: [
    { name: 'No ride', in: { head: [] } },
    { name: 'One ride of 0 floors', in: { head: [0] } },
    { name: 'Only up', in: { head: [1, 2, 3] } },
    { name: 'Two floors up, then up and down twice', in: { head: [2, 2, -2, 2, -2] } },
    { name: 'A run inside a longer one', in: { head: [3, 4, -4, -3, 5] } },
    { name: 'A floor comes again after it was cut', in: { head: [2, 1, -3, 2, 4, -4, 7] } },
    { name: 'The run at the very end', in: { head: [8, 3, -1, -2] } },
    { name: 'Below the ground', in: { head: [-2, -1, 1, -6, 6] } },
    { name: '900 rides up and down', in: { head: from(0, 900).map((i) => ((i * i + 3 * i) % 11) - 4) } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 8)) => ({ head: n > 8 ? r.ints(n, -50, 50) : r.ints(n, -3, 3) }),
  worst: (n) => ({ head: from(0, n).map((i) => (i < 0.6 * n ? 1 : i < 0.9 * n ? -1 : 2)) }),
  approaches: [{ code: { js: `
function usefulRides(head) {
  const leader = new ListNode(0, head), last = new Map();
  let floor = 0;
  for (let node = leader; node; node = node.next) {
    floor += node.value;                //@ note
    last.set(floor, node);              //@ note
  }
  floor = 0;
  for (let node = leader; node; node = node.next) {
    floor += node.value;                //@ bend
    node.next = last.get(floor).next;   //@ bend
  }
  return leader.next;                   //@ end
}
` } }],
}
