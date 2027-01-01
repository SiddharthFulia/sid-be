// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (i) => String.fromCharCode(65 + (i % 26)) + (i > 25 ? Math.floor(i / 26) : '')
export default {
  level: 'hard',
  sections: ['dp-sequences', 'greedy'],
  call: {
    name: 'mostCourses',
    takes: { courses: { type: 'int[][]', label: 'Days and last day of each course', min: 1, max: 1000000, least: 0, upTo: 10000, most: 7 } },
    gives: 'int',
    valid({ courses }) {
      const odd = courses.findIndex((c) => c.length !== 2), long = courses.findIndex((c) => c[0] > 10000)
      if (odd >= 0) return `Course ${odd} has to be two numbers, days and last day.`
      return long >= 0 ? `Course ${long} takes ${courses[long][0]} days. At most 10,000 are allowed.` : undefined
    },
  },
  examples: [
    { in: { courses: [[3, 9], [5, 6], [6, 12], [2, 8], [4, 10]] }, out: 3, why: 'The courses with 2, 3 and 4 days end on day 2, 5 and 9, all in time. Whoever begins with the 5 days, because their exam is first, gets only two done.' },
    { in: { courses: [[1, 6], [3, 3], [2, 5]] }, out: 3, why: 'All three fit, but only if the longest one goes first: it ends on day 3, the others on day 5 and 6.' },
    { in: { courses: [[7, 5], [2, 2], [2, 3]] }, out: 1, why: 'The first one takes longer than there is time. The other two together would end on day 4, too late for either.' },
  ],
  cases: [
    { name: 'No courses', in: { courses: [] } },
    { name: 'Longer than there is time', in: { courses: [[10000, 9999]] } },
    { name: 'Just in time, each of them', in: { courses: [[4, 9], [2, 2], [3, 5]] } },
    { name: 'All exams on the same day', in: { courses: [[4, 10], [1, 10], [5, 10], [3, 10], [2, 10], [6, 10]] } },
    { name: 'A long one makes room twice', in: { courses: [[6, 6], [7, 8], [2, 9], [3, 10], [4, 11]] } },
    { name: 'The new one is the longest', in: { courses: [[2, 3], [1, 4], [3, 7], [6, 9], [4, 10], [2, 12]] } },
    { name: 'All the same', in: { courses: [[2, 7], [2, 7], [2, 7], [2, 7], [2, 7]] } },
    { name: 'The short one can wait', in: { courses: [[1, 20], [5, 5], [4, 9], [6, 15]] } },
    { name: 'Eleven courses, four go back', in: { courses: [[12, 48], [12, 48], [7, 48], [3, 48], [13, 48], [12, 48], [10, 48], [7, 48], [10, 48], [6, 48], [5, 48]] } },
    { name: 'Large numbers', in: { courses: [[10000, 1000000], [9999, 10000], [2, 10000]] } },
    { name: 'A longer one comes at the end', in: { courses: [[2, 6], [3, 9], [2, 11], [7, 14], [4, 13], [6, 10]] } },
    { name: 'The long one leaves no room for the next', in: { courses: [[2, 2], [5, 6], [3, 7], [2, 8]] } },
    { name: 'Each one is longer than the one before', in: { courses: [[1, 1], [3, 3], [5, 5], [2, 6], [2, 7]] } },
  ],
  large: [1000, 10000],
  random(r, n) {
    if (n) return { courses: r.list(n, () => [r.int(1, 100), r.int(1, Math.min(1000000, 20 * n))]) }
    const long = r.pick([4, 7])
    return { courses: r.list(r.int(0, 7), () => [r.int(1, long), r.int(1, 15)]) }
  },
  worst: (n) => ({ courses: range(0, n).map((i) => [1 + ((i * 7) % 5), 5 + 2 * (n - i)]) }),
  approaches: [{ code: { js: `
function mostCourses(courses) {
  const line = [...courses].sort((a, b) => a[1] - b[1]);  //@ sort
  const taken = [];       // days, the longest on top
  let day = 0;
  for (const [days, last] of line) {
    add(taken, days);                                     //@ take
    day += days;                                          //@ take
    if (day > last) day -= takeLargest(taken);            //@ late back
  }
  return taken.length;                                    //@ end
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
