// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['dp-sequences', 'greedy'],
  call: {
    name: 'fewestStops',
    takes: {
      goal: { type: 'int', label: 'Goal at km', min: 1, max: 1000000, most: 200 },
      start: { type: 'int', label: 'Fuel at start', min: 1, max: 1000000, most: 200 },
      stations: { type: 'int[][]', label: 'Place and fuel of each station', min: 1, max: 1000000, least: 0, upTo: 5000, most: 7 },
    },
    gives: 'int',
    valid({ goal, stations }) {
      const odd = stations.findIndex((s) => s.length !== 2), row = stations.findIndex((s, i) => i && s[0] <= stations[i - 1][0]), far = stations.findIndex((s) => s[0] >= goal), full = stations.findIndex((s) => s[1] > 10000)
      if (odd >= 0) return `Station ${odd} has to be two numbers, place and fuel.`
      if (row >= 0) return `The stations have to stand in the order of the road, but station ${row} does not come after the one before it.`
      if (far >= 0) return `Station ${far} is not before the goal at ${goal}.`
      return full >= 0 ? `Station ${full} has fuel for ${stations[full][1]} km. At most 10,000 are allowed.` : undefined
    },
  },
  examples: [
    { in: { goal: 36, start: 10, stations: [[4, 12], [8, 6], [15, 3], [20, 5], [27, 9]] }, out: 3, why: 'Stop at 4, 8 and 27: 10 + 12 + 6 + 9 = 37. With two stops the bus gets to km 28 at most.' },
    { in: { goal: 30, start: 10, stations: [[5, 4], [10, 20], [25, 40]] }, out: 1, why: 'The stop at 10 is enough. The tank is empty on arrival there, and again at the goal. Both are allowed.' },
    { in: { goal: 50, start: 8, stations: [[3, 5], [15, 60]] }, out: -1, why: 'Even with the 5 from the first station the tank is empty at 13, and the next fuel is at 15.' },
  ],
  cases: [
    { name: 'No stations, enough fuel', in: { goal: 1000000, start: 1000000, stations: [] } },
    { name: 'No stations, too little fuel', in: { goal: 9, start: 8, stations: [] } },
    { name: 'No stop needed', in: { goal: 12, start: 20, stations: [[3, 9], [7, 9]] } },
    { name: 'The tank is empty on arrival, each time', in: { goal: 14, start: 3, stations: [[3, 4], [7, 2], [9, 5]] } },
    { name: 'Two of four are just enough', in: { goal: 32, start: 12, stations: [[2, 9], [5, 7], [9, 11], [11, 1]] } },
    { name: 'One gap is too wide', in: { goal: 40, start: 5, stations: [[2, 4], [5, 3], [13, 99]] } },
    { name: 'A large one that comes too late', in: { goal: 30, start: 6, stations: [[2, 3], [4, 5], [6, 4], [16, 20]] } },
    { name: 'All hold the same', in: { goal: 25, start: 5, stations: [[5, 5], [7, 5], [10, 5], [15, 5], [18, 5]] } },
    { name: 'Many small ones for one gap', in: { goal: 36, start: 9, stations: [[1, 3], [2, 6], [3, 5], [4, 8], [5, 9], [6, 1], [7, 4], [8, 10]] } },
    { name: 'Large numbers', in: { goal: 1000000, start: 975000, stations: [[10, 10000], [20, 9999], [30, 10000], [40, 5000]] } },
    { name: 'The shortest way', in: { goal: 1, start: 1, stations: [] } },
    { name: 'One litre is missing at the very end', in: { goal: 1000000, start: 999999, stations: [[999999, 1]] } },
  ],
  large: [1000, 5000],
  random(r, n) {
    const make = (count, step, high, tank) => { let at = 0; const stations = r.list(count, () => [at += r.int(1, step), r.int(1, high)]); return { goal: at + r.int(1, step), start: tank, stations } }
    return n ? make(n, 20, 60, 300) : make(r.int(0, 7), r.pick([4, 9]), r.pick([6, 14]), r.int(1, 10))
  },
  worst: (n) => ({ goal: 11 * n + 1, start: 10 * n, stations: range(0, n).map((i) => [i + 1, 1 + (i % 2)]) }),
  approaches: [{ code: { js: `
function fewestStops(goal, start, stations) {
  const passed = [];      // fuel, the most on top
  let reach = start, stops = 0, i = 0;                    //@ begin
  while (reach < goal) {
    while (i < stations.length && stations[i][0] <= reach) {           //@ pass
      add(passed, stations[i++][1]);                      //@ pass
    }
    if (passed.length === 0) return -1;                   //@ empty stuck
    reach += takeLargest(passed);                         //@ back
    stops++;                                              //@ back
  }
  return stops;                                           //@ end
}

function add(heap, x) {
  let i = heap.push(x) - 1;
  while (i > 0 && heap[i] > heap[(i - 1) >> 1]) {
    const up = (i - 1) >> 1;
    [heap[i], heap[up]] = [heap[up], heap[i]];
    i = up;
  }
}

function takeLargest(heap) {
  const top = heap[0], last = heap.pop();
  if (heap.length === 0) return top;
  heap[0] = last;
  let i = 0;
  while (true) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1] > heap[child]) child++;
    if (child >= heap.length || heap[child] <= heap[i]) return top;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
