// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[4, 1, 3], [0, 4, 8], [1, 2, 6], [1, 0, 4], [2, 0, 1], [0, 3, 6], [3, 5, 1]]
const state = (r, n, most) => { const known = r.list(n, () => (r.chance(0.3) ? -1 : r.int(0, most))); return { known, ticked: known.map((x) => x >= 0 && r.chance(0.4)) } }
export default {
  level: 'easy',
  sections: ['graph-search', 'greedy'],
  call: {
    name: 'nextStep',
    takes: {
      known: { type: 'int[]', label: 'Lengths so far', min: -1, max: 1000000000, least: 1, upTo: 100000, most: 7 },
      ticked: { type: 'bool[]', label: 'Ticks', least: 1, upTo: 100000, most: 7 },
      roads: { type: 'int[][]', label: 'Roads (two villages, length)', min: 0, max: 1000000000, least: 0, upTo: 200000, most: 9 },
    },
    gives: 'int[]',
    valid({ known, ticked, roads }) {
      const n = known.length
      if (ticked.length !== n) return 'There has to be one tick, true or false, for each length.'
      const v = ticked.findIndex((x, i) => x && known[i] < 0)
      if (v >= 0) return `Village ${v} has a tick but no length.`
      for (const road of roads) {
        if (road.length !== 3) return 'Each road needs two villages and a length, such as [0, 2, 15].'
        if (road[0] >= n || road[1] >= n) return `There is no village ${Math.max(road[0], road[1])}. With ${n} villages the last one is ${n - 1}.`
        if (road[0] === road[1]) return `A road leads from village ${road[0]} to itself.`
        if (road[2] < 1) return 'Each road is at least 1 long.'
      }
    },
  },
  examples: [
    { in: { known: [7, 3, 9, -1, 0, -1], ticked: [false, true, false, false, true, false], roads: FIRST }, out: [7, 3, 8, 13, 0, -1], why: 'Village 0 is the nearest without a tick, 7 away. Over it, village 2 is only 7 + 1 = 8 away, and village 3 gets its first length, 7 + 6 = 13.' },
    { in: { known: [0, -1, -1], ticked: [true, false, false], roads: [[1, 2, 4]] }, out: [0, -1, -1], why: 'The only village with a length has its tick already. So there is none to take, and the sheet stays as it is.' },
    { in: { known: [5, 0, 5, 12], ticked: [false, true, false, false], roads: [[0, 3, 9], [2, 3, 1], [1, 0, 5], [1, 2, 5]] }, out: [5, 0, 5, 12], why: 'The villages 0 and 2 are both 5 away, so 0 is taken. The way over it to village 3 is 14 long, and the 12 is better.' },
  ],
  hidden: [
    { name: 'A single village', in: { known: [0], ticked: [true], roads: [] }, breaks: 'Reading the length of a village that was never found. All have their tick, so nothing is left to take.' },
    { name: 'The rest is out of reach', in: { known: [0, -1, -1, -1], ticked: [true, false, false, false], roads: [[1, 2, 3], [3, 2, 1]] }, breaks: 'Taking -1 for the smallest length. Then village 1 would be finished without a way to it, and 2 would get a length.', catches: ['Takes -1 for a very short way'] },
    { name: 'The smallest length has a tick', in: { known: [0, 4, 6], ticked: [true, false, false], roads: [[0, 1, 4], [0, 2, 6], [1, 2, 1]] }, breaks: 'Taking the smallest number on the sheet. That is village 0, which is done, and the way over village 1 is missed.', catches: ['Takes a village that is finished already'] },
    { name: 'Two are equally near', in: { known: [6, 2, 2, 0], ticked: [false, false, false, true], roads: [[3, 1, 2], [3, 2, 2], [1, 0, 3], [2, 0, 1]] }, breaks: 'Taking the later of two equal villages. Village 1 comes first, and over it village 0 is 5 away, not 3.', catches: ['Takes the last one of several equally near'] },
    { name: 'The colleague made a mistake', in: { known: [0, 9, 2], ticked: [true, true, false], roads: [[2, 1, 3], [0, 2, 2]] }, breaks: 'Changing a village with a tick. The way over village 2 would be 5 long, but the 9 has to stay.', catches: ['Changes villages with a tick'] },
    { name: 'The first length for a village', in: { known: [0, -1], ticked: [false, false], roads: [[1, 0, 1000000000]] }, breaks: 'Asking only whether the new length is less than the old one. No length is less than -1, so village 1 would stay empty.', catches: ['Leaves villages without a length empty', 'Uses each road from its first village only'] },
    { name: 'Two roads to the same village', in: { known: [3, 8], ticked: [false, false], roads: [[0, 1, 2], [0, 1, 4]] }, breaks: 'Comparing with the sheet from before the step. After the road with 2 village 1 has 5, and 7 is no improvement on that.', catches: ['Compares with the old sheet only'] },
    { name: 'The longest lengths', in: { known: [1000000000, -1], ticked: [false, false], roads: [[0, 1, 1000000000]] }, breaks: 'Using 1,000,000,000 as a sign for "no length yet". Here it is a real length, and village 1 is 2,000,000,000 away.', catches: ['Leaves villages without a length empty'] },
    { name: 'Three are equally near', in: { known: [-1, 4, 4, 4], ticked: [false, false, false, false], roads: [[1, 0, 7], [2, 0, 2], [3, 0, 1]] }, breaks: 'Looking for the best of the three. The rule says village 1, so the new length is 11, although village 3 would give 5.', catches: ['Takes the last one of several equally near', 'Goes on from every village without a tick'] },
    { name: 'A short road, then a long one', in: { known: [9, 2, -1], ticked: [false, false, false], roads: [[1, 2, 3], [2, 1, 8], [0, 1, 1]] }, breaks: 'Taking village 2 for empty a second time. The first road has given it a 5, and the 10 of the second must not replace that.', catches: ['Compares with the old sheet only'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Going on from every village without a tick. Only the nearest one is allowed to hand on its length in this step.', catches: ['Goes on from every village without a tick'] },
    { name: 'Largest size, all roads at one village', size: 200000, make: (r, m) => { const n = Math.min(100000, Math.max(2, m >> 1)), middle = n >> 1; return { known: range(0, n).map((v) => (v === middle ? 1 : -1)), ticked: Array(n).fill(false), roads: range(0, m).map((i) => { const v = (middle + 1 + (i % (n - 1))) % n, length = r.int(1, 1000000); return i % 2 ? [middle, v, length] : [v, middle, length] }) } }, breaks: 'Forgetting that one village can have all roads. Each of the 99,999 others gets its first length, and two roads lead to each.', catches: ['Leaves villages without a length empty', 'Compares with the old sheet only'] },
    { name: 'Largest size, only the last one is open', size: 100000, make: (r, n) => ({ known: range(0, n).map((v) => (v === n - 1 ? 1000000000 : r.int(0, 1000))), ticked: range(0, n).map((v) => v < n - 1), roads: range(0, n - 1).map((v) => [v, n - 1, 1]) }), want: ({ known }) => known, breaks: 'Taking a small number that is ticked. Only village 99,999 is open, and it makes nothing shorter.', catches: ['Takes a village that is finished already'] },
  ],
  random(r, n) {
    if (n) { const size = Math.min(100000, Math.max(2, n >> 1)); return { ...state(r, size, 1000000), roads: r.list(n, () => { const a = r.int(0, size - 1); return [a, (a + r.int(1, size - 1)) % size, r.int(1, 1000)] }) } }
    const few = r.int(3, 6), pairs = r.shuffle(range(0, few).flatMap((a) => range(a + 1, few).map((b) => [a, b]))).slice(0, r.int(1, 7))
    return { ...state(r, few, 12), roads: pairs.map(([a, b]) => (r.chance(0.5) ? [a, b, r.int(1, 6)] : [b, a, r.int(1, 6)])) }
  },
  worst: (n) => ({ known: range(0, n).map((v) => n - v), ticked: Array(n).fill(false), roads: range(0, n - 1).map((v) => [n - 1, v, 1]) }),
  approaches: [{ code: { js: `
function nextStep(known, ticked, roads) {
  let near = -1;                                     //@ begin
  for (let v = 0; v < known.length; v++) {
    if (known[v] < 0 || ticked[v]) continue;
    if (near < 0 || known[v] < known[near]) {        //@ look
      near = v;                                      //@ nearer
    }
  }

  const after = known.slice();
  if (near < 0) return after;                        //@ none
  const d = known[near];                             //@ take
  for (const [a, b, length] of roads) {
    if (a !== near && b !== near) continue;
    const other = a === near ? b : a;                //@ road
    if (ticked[other]) continue;                     //@ keep
    if (after[other] < 0 || d + length < after[other]) {
      after[other] = d + length;                     //@ better
    }
  }
  return after;                                      //@ end
}
` } }],
}
