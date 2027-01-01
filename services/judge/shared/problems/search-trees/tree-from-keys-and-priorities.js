// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const countsFor = (n, top) => {
  const counts = new Array(n), waiting = [[0, n - 1]]
  let next = n
  for (const [lo, hi] of waiting) {
    if (lo > hi) continue
    const middle = top(lo, hi)
    counts[middle] = next--
    waiting.push([lo, middle - 1], [middle + 1, hi])
  }
  return counts
}
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  sections: ['binary-trees'],
  call: {
    name: 'busiestOnTop',
    takes: {
      doors: { type: 'int[]', label: 'Door numbers, rising', min: 1, max: 1000000000, least: 0, upTo: 50000, most: 10 },
      counts: { type: 'int[]', label: 'Visits of each room', min: 0, max: 1000000000, least: 0, upTo: 50000, most: 10 },
    },
    gives: 'tree',
    valid({ doors, counts }) {
      if (doors.length !== counts.length) return 'Every door needs one count.'
      if (doors.some((x, i) => i && x <= doors[i - 1])) return 'The door numbers have to rise.'
      if (new Set(counts).size < counts.length) return 'All counts have to be different.'
    },
  },
  examples: [
    { in: { doors: [12, 18, 25, 31, 40, 47, 56, 63], counts: [30, 52, 17, 64, 8, 90, 41, 23] }, out: [47, 31, 56, 18, 40, null, 63, 12, 25], why: 'Room 47 has 90 visits, the most of all, so it is the root. Of the smaller doors 31 is the busiest, of the larger ones 56. They come next.' },
    { in: { doors: [5, 9, 14], counts: [3, 2, 1] }, out: [5, null, 9, null, 14], why: 'The busiest room has the smallest door number. All others are on its right, and there it goes on like this.' },
    { in: { doors: [2, 6, 7], counts: [1, 3, 2] }, out: [6, 2, 7], why: '6 is on top, one room is on each side.' },
  ],
  cases: [
    { name: 'No rooms', in: { doors: [], counts: [] } },
    { name: 'One room', in: { doors: [7], counts: [0] } },
    { name: 'Visits rise along the corridor', in: { doors: [1, 2, 3, 4, 5], counts: [10, 20, 30, 40, 50] } },
    { name: 'Visits fall along the corridor', in: { doors: [1, 2, 3, 4, 5], counts: [50, 40, 30, 20, 10] } },
    { name: 'The quietest room in the middle', in: { doors: [3, 6, 9, 12, 15], counts: [80, 40, 5, 30, 70] } },
    { name: 'A busy room after three quieter ones', in: { doors: [10, 20, 30, 40, 50, 60], counts: [99, 50, 40, 30, 70, 10] } },
    { name: 'High and low in turns', in: { doors: [1, 3, 5, 7, 9, 11, 13], counts: [6, 60, 5, 50, 4, 40, 3] } },
    { name: 'Smallest and largest numbers', in: { doors: [1, 1000000000], counts: [1000000000, 0] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(0, 10)) {
    const wide = n > 100 ? 9000 : 9
    let x = 0
    return { doors: r.list(n, () => { x += r.int(1, wide); return x }), counts: r.shuffle(r.list(n, (i) => i * wide + r.int(0, wide - 1))) }
  },
  worst(n) {
    const long = Math.min(484, n >> 3)
    return { doors: Array.from({ length: n }, (_, i) => 2 * i + 1), counts: countsFor(n, (lo, hi) => (hi > n - 1 - long ? hi : (lo + hi) >> 1)) }
  },
  approaches: [{ code: { js: `
function busiestOnTop(doors, counts) {
  const edge = [], visits = [];
  for (let i = 0; i < doors.length; i++) {
    const node = new TreeNode(doors[i]);         //@ node
    while (edge.length > 0 && visits[visits.length - 1] < counts[i]) {
      node.left = edge.pop();                    //@ pass left
      visits.pop();
    }
    if (edge.length > 0) edge[edge.length - 1].right = node;   //@ right
    edge.push(node);
    visits.push(counts[i]);
  }
  return edge.length > 0 ? edge[0] : null;       //@ done
}
` } }],
}
