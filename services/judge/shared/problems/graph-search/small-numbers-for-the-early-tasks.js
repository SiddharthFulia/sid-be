// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[5, 0], [2, 4], [2, 0], [3, 4], [1, 5]]
export default {
  level: 'hard',
  sections: ['heaps', 'greedy'],
  call: {
    name: 'giveTurns',
    takes: {
      n: { type: 'int', label: 'Tasks', min: 1, max: 100000, most: 8 },
      rules: { type: 'int[][]', label: 'Rules (first, later)', min: 0, max: 99999, least: 0, upTo: 100000, most: 9 },
    },
    gives: 'int[]',
    valid({ n, rules }) {
      if (rules.some((x) => x.length !== 2)) return 'Each rule needs two tasks, such as [3, 0].'
      const far = rules.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no task ${far}. With ${n} of them the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 6, rules: FIRST }, out: [4, 1, 2, 5, 6, 3], why: 'Task 0 waits for 5 and 2, and 5 waits for 1. So three tasks come before it, and turn 4 is the best it can get. Of these three, 1 and 2 go first. Then 3 is done before 4.' },
    { in: { n: 4, rules: [[3, 1]] }, out: [1, 3, 4, 2], why: 'Task 0 waits for nobody. Task 1 needs 3, so 3 has its turn right after 0, although 2 came in earlier than 3.' },
    { in: { n: 4, rules: [[2, 3], [1, 2], [3, 1]] }, out: [], why: '1 waits for 3, 3 for 2, and 2 for 1. None of them can ever begin.' },
  ],
  hidden: [
    { name: 'One task', in: { n: 1, rules: [] }, breaks: 'Counting the turns from 0. The only task has turn 1.' },
    { name: 'A free task in between', in: { n: 3, rules: [[2, 0]] }, breaks: 'Doing the smallest free task first. That is 1, and it pushes task 0 back to turn 3, which could have had turn 2.', catches: ['Does the smallest free task first'] },
    { name: 'Turns, not an order', in: { n: 3, rules: [[1, 2], [2, 0]] }, breaks: 'Returning the order 1, 2, 0 in which the tasks are done. Asked for are the turns: 3 for task 0, 1 for task 1, 2 for task 2.', catches: ['Returns the order of the tasks'] },
    { name: 'A need behind a need', in: { n: 5, rules: [[2, 0], [4, 0], [1, 4]] }, breaks: 'Looking only at what task 0 needs directly, 2 and then 4. Task 1 has to come before 4, so it is in the way in any case and may go before 2.', catches: ['Goes through the direct needs only'] },
    { name: 'No rules', in: { n: 5, rules: [] }, breaks: 'Giving the last turn to the smallest task that nobody waits for. Without rules every task just keeps its place.', catches: ['Gives the last turn to the smallest'] },
    { name: 'A circle in front', in: { n: 4, rules: [[1, 2], [2, 3], [3, 2]] }, breaks: 'Returning a list with holes. 2 and 3 wait for each other, so there is no plan, although 0 and 1 could be done.', catches: ['Overlooks a circle'] },
    { name: 'A task before itself', in: { n: 2, rules: [[1, 1]] }, breaks: 'Skipping a rule that names one task twice. Task 1 would have to be done before it is done.', catches: ['Overlooks a circle'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Doing the smallest free task first. With so many rules nearly every early task is pushed back by others that could have waited.', catches: ['Does the smallest free task first', 'Goes through the direct needs only'], near: ['clear-the-way: cpp'] },
    { name: 'Largest size, a chain to task 0', size: 100000, make: (r, n) => ({ n, rules: r.shuffle(range(1, n)).map((x) => [x, x - 1]) }), want: ({ n }) => range(0, n).map((x) => n - x), breaks: 'Searching for all that has to come before, again for every task. Task 0 waits for all others, directly or not. A function that calls itself goes 100,000 deep.', catches: ['clear-the-way'] },
    { name: 'Largest size, task 0 needs all others', size: 100000, make: (r, n) => ({ n, rules: r.shuffle(range(1, n)).map((x) => [x, 0]) }), want: ({ n }) => range(0, n).map((x) => x || n), breaks: 'Looking through all needs of task 0 for each turn: 100,000 times up to 100,000 tasks.', catches: ['clear-the-way'] },
    { name: 'Largest size, pairs the wrong way round', size: 100000, make: (r, n, half = n >> 1) => ({ n, rules: r.shuffle(range(0, half)).map((x) => [n - 1 - x, x]) }), breaks: 'Doing the smallest free task first. In the first half every task needs one from the far end, and the free ones in the middle would all be done before.', catches: ['Does the smallest free task first', 'Gives the last turn to the smallest'] },
    { name: 'Largest size, no rules', size: 100000, make: (r, n) => ({ n, rules: [] }), breaks: 'Searching a plain list for the largest free task. All 100,000 are free at once, so that is billions of looks.', catches: ['Gives the last turn to the smallest'] },
    { name: 'Largest size, one large circle', size: 100000, make: (r, n, at = r.shuffle(range(0, n))) => ({ n, rules: r.shuffle(at.map((x, i) => [x, at[(i + 1) % n]])) }), want: () => [], breaks: 'Waiting for a task that is free. There is none, so nobody gets a turn.', catches: ['Overlooks a circle'] },
  ],
  random(r, n = r.int(1, 7)) {
    const name = r.shuffle(range(0, n)), rings = n < 9 && r.chance(0.2)
    return { n, rules: range(0, n < 2 ? 0 : n > 8 ? n : r.int(0, n + 1)).map(() => { if (rings) return [r.int(0, n - 1), r.int(0, n - 1)]; const i = r.int(0, n - 2); return [name[i], name[r.int(i + 1, n - 1)]] }) }
  },
  worst: (n) => ({ n, rules: range(1, n).map((x) => [x, x - 1]) }),
  approaches: [{ code: { js: `
// The largest number lies on top
function push(heap, x) {
  let i = heap.push(x) - 1;
  for (let up = (i - 1) >> 1; i > 0 && heap[up] < x; up = (i - 1) >> 1) {
    heap[i] = heap[up];
    i = up;
  }
  heap[i] = x;
}

function pop(heap) {
  const top = heap[0], x = heap.pop();
  if (heap.length === 0) return top;
  let i = 0;
  for (let down = 1; down < heap.length; down = 2 * i + 1) {
    if (down + 1 < heap.length && heap[down + 1] > heap[down]) down++;
    if (heap[down] <= x) break;
    heap[i] = heap[down];
    i = down;
  }
  heap[i] = x;
  return top;
}

function giveTurns(n, rules) {
  const before = Array.from({ length: n }, () => []), waiting = Array(n).fill(0);
  for (const [a, b] of rules) {
    before[b].push(a);
    waiting[a]++;
  }
  const free = [], turns = Array(n).fill(0);
  for (let x = 0; x < n; x++) if (waiting[x] === 0) push(free, x);    //@ begin
  for (let turn = n; turn > 0; turn--) {
    if (free.length === 0) return [];                  //@ circle
    const task = pop(free);                            //@ take
    turns[task] = turn;                                //@ take
    for (const other of before[task]) {
      waiting[other]--;
      if (waiting[other] === 0) push(free, other);     //@ free
    }
  }
  return turns;                                        //@ end
}
` } }],
}
