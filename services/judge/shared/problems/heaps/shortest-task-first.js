// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'printOrder',
    takes: { tasks: { type: 'int[][]', label: 'Arrival and minutes of each task', min: 0, max: 1000000, least: 0, upTo: 10000, most: 8 } },
    gives: 'int[]',
    valid({ tasks }) {
      const odd = tasks.findIndex((t) => t.length !== 2), bad = tasks.findIndex((t) => t[1] < 1 || t[1] > 10000)
      if (odd >= 0) return `Task ${odd} has to be two numbers, arrival and minutes.`
      return bad >= 0 ? `Task ${bad} needs ${tasks[bad][1]} minutes. From 1 to 10,000 are allowed.` : undefined
    },
  },
  examples: [
    { in: { tasks: [[1, 5], [0, 3], [2, 6], [2, 2], [4, 2], [20, 3]] }, out: [1, 3, 4, 0, 2, 5], why: 'Task 3 needs only 2 minutes, but at minute 0 it is not there yet. So task 1 begins, and at minute 3 task 3 passes 0 and 2, which have been waiting longer.' },
    { in: { tasks: [[0, 4], [0, 1], [0, 4], [0, 2]] }, out: [1, 3, 0, 2], why: 'All are there from the start, so they are done from the shortest to the longest. Of the two with 4 minutes the smaller number goes first.' },
    { in: { tasks: [[9, 1], [3, 8]] }, out: [1, 0], why: 'The printer begins at minute 3, as nothing else is there. Task 0 is much shorter, but it comes at minute 9 and has to wait until 11.' },
  ],
  cases: [
    { name: 'No tasks', in: { tasks: [] } },
    { name: 'One task that comes late', in: { tasks: [[1000000, 1]] } },
    { name: 'All come at the same time', in: { tasks: [[5, 5], [5, 1], [5, 3], [5, 2], [5, 9], [5, 6], [5, 7]] } },
    { name: 'All need the same', in: { tasks: [[3, 4], [1, 4], [2, 4], [0, 4], [1, 4]] } },
    { name: 'Comes just when the printer is free', in: { tasks: [[0, 3], [1, 5], [3, 2]] } },
    { name: 'Comes one minute too late', in: { tasks: [[0, 3], [1, 5], [4, 2]] } },
    { name: 'Each comes when the one before is done', in: { tasks: [[0, 2], [0, 9], [2, 3], [5, 1], [6, 8], [14, 4]] } },
    { name: 'A long one waits until the end', in: { tasks: [[0, 1], [0, 10000], [1, 2], [3, 2], [5, 2], [7, 2]] } },
    { name: 'The later one has the smaller number', in: { tasks: [[2, 5], [1, 5], [0, 4], [30, 1]] } },
    { name: 'Many wait behind a long one', in: { tasks: [[0, 20], [1, 9], [2, 6], [3, 8], [4, 1], [5, 3], [6, 2]] } },
  ],
  large: [1000, 10000],
  random(r, n) {
    if (n) return { tasks: r.list(n, () => [r.int(0, Math.min(1000000, 40 * n)), r.int(1, 100)]) }
    const late = r.pick([0, 8, 25])
    return { tasks: r.list(r.int(0, 8), () => [r.int(0, late), r.int(1, 7)]) }
  },
  worst: (n) => ({ tasks: range(0, n).map((i) => [i % 7, 1 + ((n - i) % 9973)]) }),
  approaches: [{ code: { js: `
function printOrder(tasks) {
  const line = tasks.map((_, i) => i).sort((a, b) => tasks[a][0] - tasks[b][0]);   //@ sort
  const waiting = [], order = [];                         //@ sort
  let time = 0, k = 0;
  while (order.length < tasks.length) {
    if (waiting.length === 0) time = Math.max(time, tasks[line[k]][0]);            //@ rest
    while (k < line.length && tasks[line[k]][0] <= time) {             //@ open
      add(waiting, [tasks[line[k]][1], line[k]]);         //@ open
      k++;                                                //@ open
    }
    const [needs, i] = takeTop(waiting);                  //@ print
    order.push(i);                                        //@ print
    time += needs;                                        //@ print
  }
  return order;                                           //@ end
}

// fewer minutes first, then the smaller number
const before = (a, b) => (a[0] === b[0] ? a[1] < b[1] : a[0] < b[0]);

function add(heap, pair) {
  let i = heap.push(pair) - 1;
  while (i > 0 && before(heap[i], heap[(i - 1) >> 1])) {
    const up = (i - 1) >> 1;
    [heap[i], heap[up]] = [heap[up], heap[i]];
    i = up;
  }
}

function takeTop(heap) {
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
