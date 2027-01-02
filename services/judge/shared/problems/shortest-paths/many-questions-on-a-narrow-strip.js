// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const dice = (r, rows, cols) => [r.int(0, rows - 1), r.int(0, cols - 1), r.int(0, rows - 1), r.int(0, cols - 1)]
const winding = (rows, cols, deep) => range(0, rows).map((r) => range(0, cols).map((c) => (c % 2 === 0 || r === (c % 4 === 1 ? 0 : rows - 1) ? 1 : deep)))
export default {
  level: 'very hard',
  sections: ['matrices', 'offline-methods'],
  call: {
    name: 'wadingTimes',
    takes: {
      mudflat: { type: 'int[][]', label: 'Minutes per square, row by row', min: 1, max: 2000000, least: 1, upTo: 8, most: 5 },
      questions: { type: 'int[][]', label: 'Questions [row, col, row, col]', min: 0, max: 1499, least: 1, upTo: 30000, most: 4 },
    },
    gives: 'long[]',
    valid({ mudflat, questions }) {
      const rows = mudflat.length, cols = mudflat[0].length
      if (!cols || mudflat.some((row) => row.length !== cols)) return 'All rows of the strip need the same number of squares, at least one.'
      if (cols > 1500) return 'The strip has at most 1,500 columns.'
      for (const question of questions) {
        if (question.length !== 4) return 'Each question needs four numbers: row and column of the first square, then of the second.'
        if (question[0] >= rows || question[2] >= rows) return `There is no row ${Math.max(question[0], question[2])}. The last one is ${rows - 1}.`
        if (question[1] >= cols || question[3] >= cols) return `There is no column ${Math.max(question[1], question[3])}. The last one is ${cols - 1}.`
      }
    },
  },
  examples: [
    { in: { mudflat: [[2, 1, 1, 1, 3, 2, 1], [4, 9, 8, 1, 6, 7, 2], [1, 2, 1, 1, 2, 1, 3]], questions: [[0, 1, 2, 1], [1, 0, 2, 5], [0, 5, 2, 5]] }, out: [8, 12, 9], why: 'In the first question the straight way down takes 1 + 9 + 2 = 12. The detour over column 3 has seven squares and takes 1 + 1 + 1 + 1 + 1 + 1 + 2 = 8. In the third one, the way over column 6 takes 2 + 1 + 2 + 3 + 1 = 9.' },
    { in: { mudflat: [[5, 2, 9, 4]], questions: [[0, 3, 0, 1], [0, 2, 0, 2]] }, out: [15, 9], why: 'With a single row there is no choice: 4 + 9 + 2. Who stays on one square still needs its 9 minutes.' },
  ],
  hidden: [
    { name: 'One square', in: { mudflat: [[7]], questions: [[0, 0, 0, 0]] }, breaks: 'Returning 0 because nobody has to move, or 14 because the square is counted at both ends. The square takes 7 minutes.' },
    { name: 'One column', in: { mudflat: [[3], [1], [8], [2]], questions: [[0, 0, 3, 0], [3, 0, 2, 0], [1, 0, 1, 0]] }, breaks: 'Halving columns until none is left. With one column every question ends on the cut.', catches: ['Searches from one square of each cut only'] },
    { name: 'Out of the piece and back', in: { mudflat: [[1, 1, 1, 1, 1, 9], [30, 30, 30, 30, 1, 9], [1, 1, 1, 1, 1, 9]], questions: [[0, 0, 2, 0], [0, 1, 2, 2], [2, 5, 0, 5]] }, breaks: 'Looking for a walk between two squares of the left half in the left half only. The good way goes as far as column 4 and comes back.', catches: ['Asks only the questions that the cut divides'] },
    { name: 'First the wrong way', in: { mudflat: [[1, 1, 1, 50, 1, 1], [1, 50, 1, 50, 1, 50], [1, 50, 50, 50, 1, 50], [1, 1, 1, 1, 1, 1]], questions: [[0, 2, 0, 5], [0, 5, 1, 2], [1, 2, 3, 2]] }, breaks: 'Going only towards the goal. From (0, 2) to (0, 5) you start to the left, and the walk has 14 squares.', catches: ['Never takes a step back to the left'] },
    { name: 'Few squares or few minutes', in: { mudflat: [[1, 1, 1, 1, 1], [40, 9, 40, 40, 1], [1, 1, 1, 1, 1]], questions: [[0, 0, 2, 0], [0, 2, 2, 2], [2, 4, 0, 1]] }, breaks: 'Counting squares in place of minutes. From (0, 2) straight down it is 42, round the right side 7, and over (1, 1) 15.', catches: ['Searches with a plain queue'] },
    { name: 'Both ends on the cut', in: { mudflat: [[2, 3, 1], [4, 90, 1], [2, 5, 1]], questions: [[0, 1, 2, 1], [2, 1, 0, 1], [1, 1, 1, 1]] }, breaks: 'Losing the questions that end in the middle column. Neither half has both of their squares.' },
    { name: 'Eight rows, forty columns', size: 40, make: (r, n) => ({ mudflat: r.list(8, () => r.ints(n, 1, 60)), questions: r.list(120, () => dice(r, 8, n)) }), breaks: 'Being right only when a question crosses a cut soon.', catches: ['Saws the strip only once'] },
    { name: 'Largest size, by chance', size: 1500, make: 'random', breaks: 'A search for each question. Together they look at more than a hundred million squares.', catches: ['every-question'] },
    { name: 'Largest size, one winding way', size: 1500, make: 'worst', breaks: 'The same, with walks that go up and down in every column and see the whole strip.', catches: ['every-question'] },
    { name: 'Largest size, deep mud', size: 1500, make: (r, n) => ({ mudflat: range(0, 8).map(() => Array(n).fill(2000000)), questions: r.list(20 * n, (i) => (i % 2 ? [r.int(0, 7), r.int(0, 9), r.int(0, 7), n - 1 - r.int(0, 9)] : dice(r, 8, n))) }), want: ({ questions }) => questions.map(([a, b, c, d]) => (Math.abs(a - c) + Math.abs(b - d) + 1) * 2000000), breaks: 'Too little room for the sums. A walk from end to end goes over up to 1,507 squares and takes up to 3,014,000,000 minutes. That does not fit into 32 bits.', near: ['every-question'] },
  ],
  random(r, n) {
    if (n) return { mudflat: r.list(8, () => r.ints(n, 1, 2000000)), questions: r.list(20 * n, () => dice(r, 8, n)) }
    const rows = r.int(1, 4), cols = r.int(1, 7), most = r.pick([3, 9, 40])
    return { mudflat: r.list(rows, () => r.ints(cols, 1, most)), questions: r.list(r.int(1, 4), () => dice(r, rows, cols)) }
  },
  worst: (n) => ({ mudflat: winding(8, n, 2000000), questions: range(0, 20 * n).map((i) => (i % 2 ? [i % 8, i % Math.ceil(n / 9), (i >> 3) % 8, n - 1 - ((i * 7) % Math.ceil(n / 9))] : [i % 8, n - 1 - (i % Math.ceil(n / 9)), (i >> 3) % 8, (i * 7) % Math.ceil(n / 9)])) }),
  approaches: [{ code: { js: `
// A small heap of pairs, the smallest first number on top
function add(heap, item) {
  let i = heap.push(item) - 1;
  for (let up; i > 0 && heap[(up = (i - 1) >> 1)][0] > item[0]; i = up) heap[i] = heap[up];
  heap[i] = item;
}
function takeLeast(heap) {
  const top = heap[0], last = heap.pop(), size = heap.length;
  if (!size) return top;
  let i = 0;
  for (let kid; (kid = 2 * i + 1) < size; i = kid) {
    if (kid + 1 < size && heap[kid + 1][0] < heap[kid][0]) kid++;
    if (heap[kid][0] >= last[0]) break;
    heap[i] = heap[kid];
  }
  heap[i] = last;
  return top;
}

function wadingTimes(mudflat, questions) {
  const rows = mudflat.length, cols = mudflat[0].length;
  // Squares numbered column by column, so that a piece is a range of numbers without gaps
  const mud = [];
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) mud.push(mudflat[r][c]);
  const near = mud.map((_, v) => {
    const list = [v - rows, v + rows];
    if (v % rows > 0) list.push(v - 1);
    if (v % rows < rows - 1) list.push(v + 1);
    return list;
  });

  // The times from a gate, inside the piece
  function search(gate, low, high) {
    const best = Array(high - low).fill(Infinity), heap = [[mud[gate], gate]];
    best[gate - low] = mud[gate];
    while (heap.length) {
      const [time, v] = takeLeast(heap);
      if (time > best[v - low]) continue;
      for (const w of near[v]) {
        if (w < low || w >= high || time + mud[w] >= best[w - low]) continue;
        best[w - low] = time + mud[w];
        add(heap, [time + mud[w], w]);
      }
    }
    return best;
  }

  const ends = questions.map(([r1, c1, r2, c2]) => [c1 * rows + r1, c2 * rows + r2]);
  const answer = questions.map(() => Infinity);

  function cut(left, right, asked) {
    if (!asked.length) return;
    const mid = (left + right) >> 1;                 //@ saw
    const low = left * rows, line = mid * rows, high = right * rows;   //@ saw
    for (let gate = line; gate < line + rows; gate++) {
      const best = search(gate, low, high);          //@ wave
      for (const i of asked) {
        const [a, b] = ends[i];
        const time = best[a - low] + best[b - low] - mud[gate];        //@ ask
        answer[i] = Math.min(answer[i], time);       //@ ask
      }
    }
    cut(left, mid, asked.filter((i) => Math.max(...ends[i]) < line));
    cut(mid + 1, right, asked.filter((i) => Math.min(...ends[i]) >= line + rows));
  }

  cut(0, cols, questions.map((_, i) => i));
  return answer;                                     //@ end
}
` } }],
}
