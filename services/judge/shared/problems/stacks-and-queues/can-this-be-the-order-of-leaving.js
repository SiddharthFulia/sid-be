// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function play(r, enter, share) {
  const stack = [], leave = []
  for (const x of enter) {
    stack.push(x)
    while (stack.length && r.chance(share)) leave.push(stack.pop())
  }
  return [...leave, ...stack.reverse()]
}
export default {
  level: 'medium',
  call: {
    name: 'canLeave',
    takes: {
      enter: { type: 'int[]', label: 'Order of arriving', min: 1, max: 100000, least: 1, upTo: 50000, most: 8 },
      leave: { type: 'int[]', label: 'Order of leaving', min: 1, max: 100000, least: 1, upTo: 50000, most: 8 },
    },
    gives: 'bool',
    valid({ enter, leave }) {
      const all = new Set(enter)
      if (all.size !== enter.length) return 'Order of arriving: every number may stand there only once.'
      if (leave.length !== enter.length || new Set(leave).size !== leave.length || leave.some((x) => !all.has(x))) return 'Both orders need the same numbers, each once.'
    },
  },
  examples: [
    { in: { enter: [4, 7, 1, 9, 3], leave: [7, 9, 1, 3, 4] }, out: true, why: '4 and 7 roll in, 7 out. 1 and 9 roll in, 9 out, 1 out. 3 rolls in and out. At last 4 leaves, which was at the closed end all the time.' },
    { in: { enter: [2, 5, 8, 6], leave: [8, 2, 5, 6] }, out: false, why: 'When the 8 leaves, 2 and 5 are both inside, and the 5 stands nearer to the open end. So the 2 cannot leave before it.' },
    { in: { enter: [5, 1, 8], leave: [5, 1, 8] }, out: true, why: 'Each wagon rolls out again before the next one comes.' },
  ],
  cases: [
    { name: 'A single wagon', in: { enter: [100000], leave: [100000] } },
    { name: 'All in, then all out', in: { enter: [3, 8, 2, 7], leave: [7, 2, 8, 3] } },
    { name: 'The last one first, then 1 and 2', in: { enter: [1, 2, 3], leave: [3, 1, 2] } },
    { name: 'The first arrival leaves last', in: { enter: [9, 2, 4, 6, 1], leave: [2, 4, 6, 1, 9] } },
    { name: 'A jump over wagons that are out', in: { enter: [1, 2, 3, 4], leave: [2, 3, 4, 1] } },
    { name: 'Only the last two are swapped', in: { enter: [1, 2, 3, 4, 5], leave: [2, 5, 4, 1, 3] } },
    { name: 'Two trains one after the other', in: { enter: [1, 2, 3, 4, 5, 6], leave: [3, 2, 1, 6, 5, 4] } },
    { name: 'The blocked one is far down', in: { enter: [6, 5, 4, 3, 2, 1], leave: [3, 2, 1, 5, 6, 4] } },
    { name: 'Two that have to change places', in: { enter: [7, 3], leave: [3, 7] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 7)) {
    const enter = r.shuffle(range(1, n + 1)), leave = play(r, enter, n > 7 ? 0.49 : 0.4)
    if (n > 2 && r.chance(0.6)) { const i = r.int(0, n - 1), j = n > 7 ? Math.min(n - 1, i + 2) : r.int(0, n - 1); [leave[i], leave[j]] = [leave[j], leave[i]] }
    return { enter, leave }
  },
  worst: (n) => ({ enter: range(1, n + 1), leave: range(1, n + 1).reverse() }),
  approaches: [{ code: { js: `
function canLeave(enter, leave) {
  const siding = [];                             //@ begin
  let next = 0;                                  //@ begin
  for (const wagon of enter) {
    siding.push(wagon);                          //@ enter
    while (siding.length && siding.at(-1) === leave[next]) {   //@ out
      siding.pop();                              //@ out
      next++;                                    //@ out
    }
  }
  return siding.length === 0;                    //@ end
}
` } }],
}
