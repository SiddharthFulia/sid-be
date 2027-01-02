// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'range-queries'],
  call: {
    name: 'canWin',
    takes: {
      down: { type: 'int[]', label: 'Next place downstream', min: -1, max: 99998, least: 1, upTo: 100000, most: 9 },
      logs: { type: 'int[]', label: 'Logs at each place', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 9 },
      limit: { type: 'int', label: 'Most logs in a turn', min: 1, max: 1000000000, most: 9999 },
      steps: { type: 'int[][]', label: 'Steps (place, logs or -1)', min: -1, max: 1000000000, least: 1, upTo: 100000, most: 8 },
    },
    gives: 'bool[]',
    valid({ down, logs, steps }) {
      if (down.length !== logs.length) return 'Each place needs a number of logs.'
      if (down[0] !== -1 || down.some((d, v) => v && (d < 0 || d >= v))) return 'Place 0 flows to -1, every other one to a place with a smaller number.'
      if (steps.some((s) => s.length !== 2 || s[0] < 0 || s[0] >= down.length)) return 'Each step needs a place and a number of logs, or -1 for a question.'
    },
  },
  examples: [
    { in: { down: [-1, 0, 0, 1, 1, 3, 2], logs: [2, 3, 1, 2, 3, 1, 1], limit: 2, steps: [[0, -1], [1, -1], [4, 2], [1, -1], [0, -1]] }, out: [false, true, false, false], why: 'With goal 1 the beginner takes both logs away from place 3, and the 3 logs at place 4 are a full round for two players. With 2 logs at place 4 the other one copies him there. For goal 0 that change makes no difference.' },
    { in: { down: [-1, 0, 1, 2], logs: [0, 9, 1, 8], limit: 3, steps: [[1, -1], [2, -1], [0, -1]] }, out: [true, false, true], why: 'Everything lies in one row. For goal 2 only the 8 logs at place 3 count. Whatever somebody takes there, the other one fills it up to 4.' },
    { in: { down: [-1], logs: [6], limit: 4, steps: [[0, -1], [0, 2], [0, -1]] }, out: [false, false], why: 'No place lies above the goal. The logs are there already, so the one who begins cannot move.' },
  ],
  hidden: [
    { name: 'One question, nothing above', in: { down: [-1, 0, 1], logs: [4, 4, 4], limit: 2, steps: [[2, -1]] }, breaks: 'Counting the logs at the goal itself. They have arrived, and nothing lies above place 2, so the first player cannot move.' },
    { name: 'One arm above the mouth', in: { down: [-1, 0], logs: [7, 5], limit: 4, steps: [[0, -1], [1, -1], [1, 4], [0, -1]] }, breaks: 'Counting with limit instead of limit + 1. Five logs with up to 4 in a turn are lost, whatever the first player takes, and 4 logs are won.', catches: ['Takes the remainder by the limit', 'Leaves out the remainder'] },
    { name: 'A goal in the middle', in: { down: [-1, 0, 1, 2, 3], logs: [0, 1, 2, 3, 4], limit: 9, steps: [[1, -1], [2, 0], [1, -1], [4, 0], [1, -1], [0, -1]] }, breaks: 'Counting the distance from the mouth. For goal 1 the places 2 and 4 matter, for the mouth 1 and 3.', catches: ['Measures the distance to the mouth'] },
    { name: 'Logs two steps above', in: { down: [-1, 0, 1, 2, 2], logs: [8, 0, 5, 0, 0], limit: 5, steps: [[0, -1], [1, -1]] }, breaks: 'Taking all logs above the goal into account. Those at place 2 are an even way from the mouth, and each move with them is answered at once.', catches: ['Joins all places above the goal'] },
    { name: 'Two arms with the same rest', in: { down: [-1, 0, 0, 0], logs: [0, 10, 3, 7], limit: 6, steps: [[0, -1], [3, 8], [0, -1]] }, breaks: 'Adding up what is left at each place. 10 and 3 logs both leave 3 and cancel out, and 7 logs are a full round.', catches: ['Wins as soon as anything is left'] },
    { name: 'A change by one full round', in: { down: [-1, 0, 1, 0], logs: [1, 6, 1, 2], limit: 3, steps: [[0, -1], [1, 10], [0, -1], [3, 6], [0, -1], [3, 5], [0, -1]] }, breaks: 'Comparing the numbers themselves after a change. 6, 10 and 2 all leave 2, only 5 leaves something else.', catches: ['Leaves out the remainder'] },
    { name: 'The same place changed again and again', in: { down: [-1, 0, 1, 1], logs: [0, 0, 3, 3], limit: 2, steps: [[2, 1], [2, 2], [1, -1], [3, 5], [1, -1], [2, 0], [3, 0], [1, -1]] }, breaks: 'Adding a change to what was counted before. The new number takes the place of the old one, and a place can become empty.' },
    { name: 'Largest numbers', size: 5, make: (r, n) => ({ down: [-1, 0, 0, 2, 3, ...upTo(n - 5).map(() => 0)], logs: [1000000000, 1000000000, 999999999, 0, 1000000000, ...upTo(n - 5).map(() => 0)], limit: 1000000000, steps: [[0, -1], [0, 1000000000], [2, 0], [0, -1], [3, -1]] }), want: () => [true, false, true], breaks: 'A limit as large as the heaps, where the remainder takes nothing off. Whoever plays it through has a billion moves at the start.', catches: ['Takes the remainder by the limit', 'play-every-question'] },
    { name: 'A small river by chance', size: 60, make: 'random', breaks: 'Playing through the positions. The logs of a few dozen places can lie in more ways than any memory holds.', catches: ['play-every-question'] },
    { name: 'One long river', size: 100000, make: (r, n) => ({ down: upTo(n).map((v) => v - 1), logs: r.ints(n, 0, 1000000000), limit: 6, steps: r.list(n, (i) => (i % 2 ? [r.int(0, n - 1), r.int(0, 1000000000)] : [r.int(0, Math.max(0, (n >> 3) - 1)), -1])) }), breaks: 'Walking up the water for each question, or changing something at every place downstream for each change. Both ways are up to 100,000 places long.', catches: ['play-every-question', 'walk-up-the-water'] },
    { name: 'All arms at the mouth', size: 100000, make: (r, n) => ({ down: upTo(n).map((v) => (v ? 0 : -1)), logs: r.ints(n, 0, 1000000000), limit: 1, steps: r.list(n, (i) => (i % 2 ? [r.int(1, n - 1), r.int(0, 1000000000)] : [0, -1])) }), breaks: 'Looking at each arm for every question. Here 99,999 of them meet at the mouth, and only one has changed since the last question.', catches: ['play-every-question', 'walk-up-the-water'] },
    { name: 'Most places and steps, by chance', size: 100000, make: 'random', breaks: 'Any way that looks at all places above the goal. Half of the steps are changes, so the answers cannot be prepared either.', catches: ['play-every-question', 'walk-up-the-water'] },
  ],
  random: (r, n) => {
    const many = n ?? r.int(1, 5), limit = n ? r.pick([2, 3, 6]) : r.int(1, 3), most = n ? 1000000000 : 3
    const place = (i) => (n && i % 8 ? r.int(0, Math.min(2, many - 1)) : r.int(0, many - 1))
    return { down: upTo(many).map((v) => (v ? r.int(n ? Math.max(0, v - 50) : 0, v - 1) : -1)), logs: r.ints(many, 0, most), limit, steps: [...r.list((n ?? r.int(1, 5)) - 1, (i) => (i % 2 ? [r.int(0, many - 1), r.int(0, most)] : [place(i), -1])), [place(1), -1]] }
  },
  worst: (n) => ({ down: upTo(n).map((v) => v - 1), logs: upTo(n).map((v) => (v * 31) % 1000), limit: 6, steps: upTo(n).map((i) => (i % 2 ? [n - 1 - (i % Math.min(7, n)), i] : [0, -1])) }),
  approaches: [{ code: { js: `
function canWin(down, logs, limit, steps) {
  const n = down.length, size = new Int32Array(n).fill(1), place = new Int32Array(n);
  const free = new Int32Array(n).fill(1), side = new Uint8Array(n);
  for (let v = n - 1; v > 0; v--) size[down[v]] += size[v];
  for (let v = 1; v < n; v++) {
    place[v] = free[down[v]];                        //@ order
    free[down[v]] += size[v];
    free[v] = place[v] + 1;
    side[v] = 1 - side[down[v]];
  }
  const rows = [new Int32Array(n + 1), new Int32Array(n + 1)], rest = new Int32Array(n);
  function put(v, x) {
    const row = rows[side[v]], flip = rest[v] ^ x;
    rest[v] = x;
    for (let i = place[v] + 1; i <= n; i += i & -i) row[i] ^= flip;
  }
  function joined(row, i) {
    let total = 0;
    for (; i > 0; i -= i & -i) total ^= row[i];
    return total;
  }
  for (let v = 0; v < n; v++) put(v, logs[v] % (limit + 1));   //@ fill
  const answers = [];
  for (const [v, x] of steps) {
    if (x >= 0) {
      put(v, x % (limit + 1));                       //@ change
    } else {
      const row = rows[1 - side[v]], start = place[v];   //@ stretch
      const total = joined(row, start + size[v]) ^ joined(row, start);
      answers.push(total !== 0);                     //@ ask
    }
  }
  return answers;                                    //@ end
}
` } }],
}
