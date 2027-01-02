// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'takeDueNotes',
    takes: { steps: { type: 'int[]', label: 'New note, or -day to open', min: -36500, max: 36500, least: 1, upTo: 200000, most: 12 } },
    gives: 'int[][]',
    valid: ({ steps }) => (steps.includes(0) ? 'There is no day 0. A step is a day, or a day with a minus in front of it.' : undefined),
  },
  examples: [
    { in: { steps: [9, 4, 12, 4, -8, 7, -9, -10] }, out: [[4, 4], [7, 9], []], why: 'Up to day 8 only the two notes for day 4 are due. The note for day 7 comes in later and still goes before the 9. Up to day 10 nothing is left, because the 12 is not due yet.' },
    { in: { steps: [-3, 5, -5, 6] }, out: [[], [5]], why: 'The first time the box is empty. A note for day 5 is due on day 5 itself. Nobody opens the box after the 6 went in.' },
    { in: { steps: [8, 3, 15, -20, 2, -1, -2] }, out: [[3, 8, 15], [], [2]], why: 'Before a holiday he takes out all notes up to day 20. After that the smaller days 1 and 2 follow, and they count as they stand there.' },
  ],
  hidden: [
    { name: 'An empty box is opened', in: { steps: [-1] }, breaks: 'Looking at the first note of an empty box, or leaving this entry out. The answer is a list with one empty list in it.', catches: ['Writes nothing down when nothing is due'] },
    { name: 'The box stays closed', in: { steps: [7, 2] }, breaks: 'Returning what is left in the box at the end. Without a negative step the answer has no entry.' },
    { name: 'For this very day', in: { steps: [5, -5] }, breaks: 'Comparing with < in place of <=. A note for day 5 is due on day 5.', catches: ['Leaves the notes for that very day in the box'] },
    { name: 'Twice the same day', in: { steps: [3, 3, -4] }, breaks: 'Taking one note and closing the box, or keeping each day only once. Both notes are due.', catches: ['Takes one note and closes the box', 'Takes only the notes for exactly that day'] },
    { name: 'Forgotten for weeks', in: { steps: [2, 6, -30] }, breaks: 'Taking only notes for exactly day 30. What was due long ago is still to be done.', catches: ['Takes only the notes for exactly that day', 'Takes one note and closes the box'] },
    { name: 'The earliest came in last', in: { steps: [10, 8, 3, -9] }, breaks: 'Treating the box like a waiting line. In front lies the 10, which is not due, but behind it are two that are.', catches: ['Stops at the oldest note that is not due', 'Returns them in the order in which they came in'] },
    { name: 'Written after the box was opened', in: { steps: [6, -7, 4, -7] }, breaks: 'Sorting all notes before the first step. The 4 does not exist yet when the box is opened for the first time.', catches: ['Sorts all notes before the first step'] },
    { name: 'Far ahead and back again', in: { steps: [20, -25, 18, -10, -18] }, breaks: 'Going on from the latest day so far. After day 25 comes day 10, and then the 18 is not due.', catches: ['Believes that days can only rise'] },
    { name: 'Emptied and filled again', in: { steps: [4, 9, -9, -9, 5, 1, -9] }, breaks: 'A heap that is damaged when its last note is taken. The box is opened while it is empty, and then used again.', catches: ['Leaves the notes for that very day in the box', 'Writes nothing down when nothing is due'] },
    { name: 'First and last day', in: { steps: [36500, 1, -1, -36499, -36500] }, breaks: 'A note that is taken a day too early or too late. Day 36,500 is not due on day 36,499.', catches: ['Leaves the notes for that very day in the box'] },
    { name: 'Largest size, all at once', size: 200000, make: (r, n) => ({ steps: range(0, n).map((i) => (i < n - 1 ? 36500 - Math.floor((i * 36499) / n) : -36500)) }), breaks: 'Returning the notes as they came in. 199,999 of them went in from the latest day to the earliest, and all come out together.', catches: ['Returns them in the order in which they came in', 'Takes one note and closes the box'] },
    { name: 'Largest size, nothing is ever due', size: 200000, make: (r, n) => ({ steps: range(0, n).map((i) => (i < n >> 1 ? 36500 : -1)) }), want: ({ steps }) => steps.filter((x) => x < 0).map(() => []), breaks: 'Reading the whole box each time. 100,000 notes for a far day are read 100,000 times, and none is ever due.', catches: ['read-the-whole-box', 'Writes nothing down when nothing is due'] },
    { name: 'Largest size, day after day', size: 200000, make: (r, n) => ({ steps: range(0, n).map((i) => (i < n >> 1 ? r.int(18250, 36500) : -1 - Math.floor(((i - (n >> 1)) * 36499) / n))) }), breaks: 'Reading notes that are not due for a long time. The box holds 100,000 notes, and the days rise slowly.', catches: ['read-the-whole-box'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Mixing up days when notes go in and come out all the time. Days far ahead and close ones take turns here.', catches: ['Takes one note and closes the box', 'Sorts all notes before the first step', 'Believes that days can only rise'] },
  ],
  random(r, n = r.int(2, 12)) {
    const last = n > 12 ? 36500 : r.pick([5, 9, 30]), notes = r.pick([5, 6, 7])
    return { steps: range(0, n).map(() => (r.int(1, 10) <= notes ? r.int(1, last) : -r.int(1, last))) }
  },
  worst: (n) => ({ steps: range(0, n).map((i) => (i < n >> 1 ? 36500 - Math.floor((i * 36499) / n) : -18250 - Math.floor(((i - (n >> 1)) * 36499) / n))) }),
  approaches: [{ code: { js: `
function takeDueNotes(steps) {
  const heap = [], taken = [];
  for (const step of steps) {                            //@ step
    if (step > 0) {                                      //@ step
      add(heap, step);                                   //@ add
    } else {
      const due = [];
      while (heap.length > 0 && heap[0] <= -step) {      //@ look
        due.push(takeTop(heap));                         //@ take
      }
      taken.push(due);                                   //@ write
    }
  }
  return taken;                                          //@ end
}

function add(heap, x) {
  let i = heap.push(x) - 1;
  for (; i > 0 && heap[(i - 1) >> 1] > x; i = (i - 1) >> 1) heap[i] = heap[(i - 1) >> 1];
  heap[i] = x;
}

function takeTop(heap) {
  const top = heap[0], last = heap.pop();
  let i = 0;
  while (2 * i + 1 < heap.length) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1] < heap[child]) child++;
    if (heap[child] >= last) break;
    heap[i] = heap[child];
    i = child;
  }
  if (heap.length > 0) heap[i] = last;
  return top;
}
` } }],
}
