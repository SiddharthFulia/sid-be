// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
const ends = ([a, b]) => [a, b]
export default {
  level: 'medium',
  call: {
    name: 'lastMinute',
    takes: {
      n: { type: 'int', label: 'Children', min: 1, max: 3000, most: 7 },
      messages: { type: 'int[][]', label: 'Messages (from, to, minutes)', min: 0, max: 2999, least: 0, upTo: 15000, most: 10 },
      first: { type: 'int', label: 'Who knows it first', min: 0, max: 2999 },
    },
    gives: 'int',
    valid({ n, messages, first }) {
      if (messages.some((m) => m.length !== 3)) return 'Each message needs two children and its minutes, such as [0, 3, 5].'
      const far = [first, ...messages.flatMap(ends)].find((x) => x >= n)
      if (far !== undefined) return `There is no child ${far}. With ${n} children the last one is ${n - 1}.`
      if (messages.some(([a, b]) => a === b)) return 'Nobody writes to themselves.'
      if (messages.some((m) => m[2] < 1 || m[2] > 1000)) return 'Each message takes 1 to 1,000 minutes.'
    },
  },
  examples: [
    { in: { n: 6, messages: [[4, 5, 3], [1, 3, 2], [2, 4, 10], [0, 4, 4], [2, 0, 3], [0, 1, 6], [4, 1, 5], [5, 3, 4]], first: 2 }, out: 11, why: 'Child 4 hears it from 0 in minute 7, before the message from 2 is read in minute 10. The last one is 3, who hears it from 1 in minute 9 + 2 = 11.' },
    { in: { n: 3, messages: [[0, 1, 5], [2, 1, 1]], first: 0 }, out: -1, why: 'Child 2 would write to 1, but nobody writes to 2.' },
    { in: { n: 4, messages: [[3, 0, 2], [3, 1, 2], [3, 2, 8], [0, 1, 9]], first: 3 }, out: 8, why: 'All messages go out at the same time, so the minutes are not added up. Child 1 reads another message in minute 11, but it has known the news since minute 2.' },
  ],
  cases: [
    { name: 'One child', in: { n: 1, messages: [], first: 0 } },
    { name: 'Nobody writes', in: { n: 3, messages: [], first: 1 } },
    { name: 'Only the wrong way round', in: { n: 3, messages: [[1, 0, 1], [2, 1, 1]], first: 0 } },
    { name: 'Two who only write to each other', in: { n: 5, messages: [[0, 1, 4], [1, 2, 4], [3, 4, 1], [4, 3, 1]], first: 0 } },
    { name: 'The detour is quicker', in: { n: 4, messages: [[0, 3, 1000], [0, 1, 1], [1, 2, 1], [2, 3, 1]], first: 0 } },
    { name: 'A chain in the worst order', in: { n: 6, messages: [[4, 5, 2], [3, 4, 2], [2, 3, 2], [1, 2, 2], [0, 1, 2]], first: 0 } },
    { name: 'A slow message that nobody needs', in: { n: 4, messages: [[1, 0, 2], [1, 2, 3], [1, 3, 4], [3, 0, 500], [2, 3, 700]], first: 1 } },
    { name: 'Two messages between the same children', in: { n: 3, messages: [[0, 1, 9], [0, 1, 2], [1, 2, 6], [1, 2, 5]], first: 0 } },
  ],
  large: [3000],
  random(r, n = r.int(1, 6)) {
    if (n > 7) {
      const messages = Array.from({ length: n - 1 }, (_, i) => [r.int(Math.max(0, i - 50), i), i + 1, r.int(1, 1000)])
      while (messages.length < 5 * n) { const a = r.int(0, n - 1); messages.push([a, (a + r.int(1, n - 1)) % n, r.int(1, 1000)]) }
      return { n, messages: r.shuffle(messages), first: 0 }
    }
    const messages = [], order = r.shuffle(nodesOf(n)), first = order[0]
    if (r.chance(0.7)) for (let i = 1; i < n; i++) messages.push([order[r.int(0, i - 1)], order[i], r.int(1, 12)])
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b && messages.length < 9 && r.chance(0.25) && !messages.some(([x, y]) => x === a && y === b)) messages.push([a, b, r.int(1, 12)])
    return { n, messages: r.shuffle(messages), first }
  },
  worst: (n) => ({ n, messages: Array.from({ length: 5 * n }, (_, i) => (i < n - 1 ? [n - 2 - i, n - 1 - i, 1] : [(i * 13) % n, ((i * 13) % n + 1 + (i % (n - 1))) % n, 1000])), first: 0 }),
  approaches: [{ code: { js: `
function lastMinute(n, messages, first) {
  const out = Array.from({ length: n }, () => []);
  for (const [a, b, minutes] of messages) out[a].push([b, minutes]);

  const knows = Array(n).fill(false);
  let left = n;
  const waiting = [[0, first]];                  //@ begin
  while (waiting.length > 0) {
    const [minute, child] = takeSmallest(waiting);   //@ take
    if (knows[child]) continue;                  //@ skip
    knows[child] = true;                         //@ know
    left--;                                      //@ know
    if (left === 0) return minute;               //@ all
    for (const [other, minutes] of out[child]) { //@ write
      if (!knows[other]) add(waiting, [minute + minutes, other]);   //@ write send
    }
  }
  return -1;                                     //@ end
}

// A small heap, because JavaScript brings none along.
function add(heap, item) {
  let i = heap.push(item) - 1;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (heap[parent][0] <= heap[i][0]) break;
    [heap[parent], heap[i]] = [heap[i], heap[parent]];
    i = parent;
  }
}

function takeSmallest(heap) {
  const top = heap[0], last = heap.pop();
  if (heap.length === 0) return top;
  heap[0] = last;
  for (let i = 0; ;) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
    if (child >= heap.length || heap[i][0] <= heap[child][0]) return top;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
