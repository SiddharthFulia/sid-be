// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'machineOfEach',
    takes: {
      machines: { type: 'int', label: 'Machines', min: 1, max: 10000, most: 5 },
      minutes: { type: 'int[]', label: 'Minutes of each load', min: 1, max: 10000, least: 0, upTo: 10000, most: 9 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { machines: 3, minutes: [3, 1, 5, 4, 6, 2, 1, 3] }, out: [0, 1, 1, 0, 2, 0, 1, 1], why: 'At minute 3 load 3 goes into machine 0, though machine 2 has been empty all the time. Load 5 comes at minute 5 and has to wait until 7, then 0 and 1 are free at once.' },
    { in: { machines: 1, minutes: [4, 2, 2] }, out: [0, 0, 0], why: 'With one machine there is nothing to choose. The loads begin at minute 0, 4 and 6.' },
    { in: { machines: 2, minutes: [5, 5, 1, 1] }, out: [0, 1, 0, 0], why: 'Load 2 waits until minute 5 for machine 0. Load 3 waits until 6. In this minute both machines finish, so it takes the smaller number.' },
  ],
  cases: [
    { name: 'No loads', in: { machines: 4, minutes: [] } },
    { name: 'More machines than loads', in: { machines: 5, minutes: [9, 9, 9] } },
    { name: 'Each is done before the next one comes', in: { machines: 3, minutes: [1, 1, 1, 1] } },
    { name: 'Free in the very minute of arrival', in: { machines: 2, minutes: [2, 1, 2, 4, 1] } },
    { name: 'Long idle, but the larger number', in: { machines: 4, minutes: [2, 2, 1, 1, 1, 3, 1] } },
    { name: 'Several free at once, several in line', in: { machines: 3, minutes: [8, 7, 6, 2, 5, 1, 4, 3] } },
    { name: 'The line gets longer and longer', in: { machines: 2, minutes: [5, 9, 4, 7, 3, 8, 2, 6] } },
    { name: 'One very long load', in: { machines: 2, minutes: [10000, 2, 3, 1, 1, 4] } },
    { name: 'Ten loads, six machines', in: { machines: 6, minutes: [9, 4, 7, 12, 3, 10, 2, 6, 5, 8] } },
    { name: 'Nine loads, five machines', in: { machines: 5, minutes: [6, 4, 9, 6, 11, 2, 6, 4, 11] } },
  ],
  large: [1000, 10000],
  random(r, n) {
    if (n) { const machines = Math.max(1, Math.round(n / 20)); return { machines, minutes: r.ints(n, 1, Math.min(10000, 2 * machines)) } }
    const machines = r.int(1, 5)
    return { machines, minutes: r.ints(r.int(0, 9), 1, r.pick([3, 2 * machines + 1])) }
  },
  worst: (n) => ({ machines: Math.min(10000, n), minutes: range(0, n).map((i) => 1 + ((i * 7919) % 10000)) }),
  approaches: [{ code: { js: `
function machineOfEach(machines, minutes) {
  const smaller = (a, b) => a < b;
  const sooner = (a, b) => (a[0] === b[0] ? a[1] < b[1] : a[0] < b[0]);
  const free = Array.from({ length: machines }, (_, m) => m);          //@ begin
  const running = [], result = [];                        //@ begin
  let time = 0;
  minutes.forEach((need, i) => {
    time = Math.max(time, i);
    if (free.length === 0) time = Math.max(time, running[0][0]);       //@ wait
    while (running.length > 0 && running[0][0] <= time) {              //@ back
      add(free, takeTop(running, sooner)[1], smaller);    //@ back
    }
    const m = takeTop(free, smaller);                     //@ run
    add(running, [time + need, m], sooner);               //@ run
    result.push(m);                                       //@ run
  });
  return result;                                          //@ end
}

function add(heap, x, before) {
  let i = heap.push(x) - 1;
  while (i > 0 && before(heap[i], heap[(i - 1) >> 1])) {
    const up = (i - 1) >> 1;
    [heap[i], heap[up]] = [heap[up], heap[i]];
    i = up;
  }
}

function takeTop(heap, before) {
  const top = heap[0], last = heap.pop();
  if (heap.length === 0) return top;
  heap[0] = last;
  let i = 0;
  while (true) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && before(heap[child + 1], heap[child])) child++;
    if (child >= heap.length || !before(heap[child], heap[i])) return top;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
