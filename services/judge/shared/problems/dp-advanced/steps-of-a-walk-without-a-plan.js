// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const behind = (doors, starts) => { const seen = doors.map((_, r) => starts.includes(r)), next = [...starts], back = doors.map(() => []); doors.forEach((list, r) => list.forEach((to) => back[to].push(r))); while (next.length) for (const r of back[next.pop()]) if (!seen[r]) { seen[r] = true; next.push(r) } return seen }
const lostOf = (doors) => { const out = behind(doors, [doors.length - 1]); return behind(doors, range(0, doors.length).filter((r) => !out[r])) }
const solved = (doors) => {
  const n = doors.length, lost = lostOf(doors), open = range(0, n).filter((r) => !lost[r]), chance = doors.map(() => Array(n).fill(0)), passed = doors.map((_, r) => (r < n - 1 ? 1 : 0)), average = Array(n).fill(-1)
  for (const r of open) for (const to of doors[r]) chance[r][to] += 1 / doors[r].length
  open.slice(0, -1).forEach((r, at) => {
    const later = open.slice(at + 1), leave = later.reduce((t, j) => t + chance[r][j], 0)
    passed[r] /= leave
    for (const j of later) chance[r][j] /= leave
    for (const i of later) { const into = chance[i][r]; if (into) { passed[i] += into * passed[r]; for (const j of later) chance[i][j] += into * chance[r][j] } }
  })
  for (const at of range(0, open.length).reverse()) average[open[at]] = open.slice(at + 1).reduce((t, j) => t + chance[open[at]][j] * average[j], passed[open[at]])
  return average
}
const lollipop = (n) => { const m = Math.max(2, Math.floor((2 * n) / 3)); return range(0, n).map((r) => (r === n - 1 ? [] : r < m ? [...range(0, m).filter((x) => x !== r), ...(r === m - 1 ? [m] : [])] : [r - 1, r + 1])) }
export default {
  level: 'very hard',
  sections: ['graph-search', 'number-theory'],
  call: {
    name: 'averageDoors',
    takes: { doors: { type: 'int[][]', label: 'Where the doors lead, per room', min: 0, max: 199, least: 1, upTo: 200, most: 6 } },
    gives: 'double[]',
    valid({ doors }) {
      const n = doors.length, far = doors.flat().find((to) => to >= n)
      if (far !== undefined) return `There is no room ${far}. With ${n} ${n === 1 ? 'room' : 'rooms'} the last one is ${n - 1}.`
      if (doors[n - 1].length) return 'The last room is the exit, so its list has to be empty.'
      if (doors.some((list) => list.length > 200)) return 'A room has 200 doors at most.'
      if (solved(doors).some((x) => x > 1e7)) return 'From some room he would go through more than 10,000,000 doors on average.'
    },
  },
  examples: [
    { in: { doors: [[1, 2], [0, 3], [1], []] }, out: [5, 3.5, 4.5, 0], why: 'From room 2 he always goes to room 1, so it takes one door more: 4.5 and 3.5. From room 0 it is 1 door plus the middle of 3.5 and 4.5, which makes 5.' },
    { in: { doors: [[1, 2], [3], [2], []] }, out: [-1, 1, -1, 0], why: 'The only door of room 2 leads back into it. From room 0 he can have luck and take the other door, but he can also end up in room 2 for ever. So there is no average for either of them.' },
    { in: { doors: [[0, 0, 1], []] }, out: [3, 0], why: 'Two of three doors lead back. He gets out with a third of his tries, and that takes 3 tries on average.' },
    { in: { doors: [[2], [0, 2], []] }, out: [1, 1.5, 0], why: 'From room 1 he needs 1 door or 2, each in half of the cases.' },
  ],
  hidden: [
    { name: 'Nothing but the exit', in: { doors: [[]] }, breaks: 'Dividing by the number of doors. The only room has none, and he is there already.' },
    { name: 'Nobody gets out', in: { doors: [[1], [0, 1], []] }, breaks: 'Going round for ever between two rooms. The numbers would grow without end, so this has to be seen beforehand.' },
    { name: 'A room without doors on the way', in: { doors: [[1, 4], [2, 0], [], [0], []] }, breaks: 'Taking every room without doors for the exit. Here he is stuck in room 2.', catches: ['Believes that one way out is enough', 'Counts the doors of the shortest way'] },
    { name: 'The same room behind three doors', in: { doors: [[1, 1, 1, 3], [0, 0, 2], [3], []] }, breaks: 'Keeping the rooms behind the doors as a set. Three doors to room 1 make it three times as likely.', catches: ['Counts two doors to the same room as one'] },
    { name: 'A trap far from the start', in: { doors: [[1], [2], [0, 3, 6], [4, 6], [5], [4], []] }, breaks: 'Looking only one door ahead. From room 0 the trap is four doors away, and he can still fall into it.', catches: ['Believes that one way out is enough'] },
    { name: 'Back to the start, ten rooms', in: { doors: [[1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [8, 0], [9, 0], []] }, breaks: 'Ending the count too early. With only ten rooms he already needs 1,022 doors on average.', catches: ['Follows the visitor for 1,000 doors only', 'Asks again while a room is still open'] },
    { name: 'A corridor of fourteen rooms', in: { doors: [[1], ...range(1, 13).map((r) => [r - 1, r + 1]), []] }, breaks: 'Believing that he gets forward. He goes back as often as on, and needs 169 doors for 13 rooms.', catches: ['Counts the doors of the shortest way', 'Follows the visitor for 1,000 doors only', 'Asks again while a room is still open'] },
    { name: 'Back to the start, twenty-two rooms', size: 22, make: (r, n) => { const k = Math.min(22, n); return { doors: range(0, k).map((i) => (i === k - 1 ? [] : [i + 1, 0])) } }, want: ({ doors }) => doors.map((_, i) => 2 ** doors.length - 2 ** (i + 1)), breaks: 'Following the visitor door by door. With only 22 rooms he needs more than 4 million doors on average.', catches: ['let-the-numbers-settle', 'Follows the visitor for 1,000 doors only'] },
    { name: 'A large hall and a long corridor', size: 200, make: (r, n) => ({ doors: lollipop(n) }), breaks: 'Repeating a rule until nothing moves any more. 133 rooms are all joined, and the corridor to the exit begins in one of them.', catches: ['let-the-numbers-settle', 'Follows the visitor for 1,000 doors only', 'Counts the doors of the shortest way'] },
    { name: 'The longest corridor', size: 200, make: (r, n) => ({ doors: range(0, n).map((i) => (i === n - 1 ? [] : i ? [i - 1, i + 1] : [1])) }), want: ({ doors }) => doors.map((_, i) => (doors.length - 1) ** 2 - i * i), breaks: 'The same in a narrow place. A million rounds over 200 rooms are too many for a slow language.', catches: ['let-the-numbers-settle: python', 'Follows the visitor for 1,000 doors only'], near: ['let-the-numbers-settle: js, java, cpp'] },
    { name: 'A door to every room, everywhere', size: 200, make: (r, n) => ({ doors: range(0, n).map((i) => (i === n - 1 ? [] : range(0, n))) }), want: ({ doors }) => doors.map((_, i) => (i < doors.length - 1 ? doors.length : 0)), breaks: 'A table that is full from the start. Every closed room has to be passed on to all others.', catches: ['Counts the doors of the shortest way'], near: ['let-the-numbers-settle'] },
    { name: 'Most rooms, by chance', size: 200, make: 'random', breaks: 'Rooms that are closed in any order, with many doors that lead back to them.', catches: ['Counts the doors of the shortest way', 'Asks again while a room is still open'] },
    { name: 'Most rooms, and one dead end', size: 200, make: (r, n) => { const stuck = n - 2, half = n >> 1; return { doors: range(0, n).map((i) => (i >= stuck ? [] : i < half ? [r.int(0, half - 1), r.int(0, half - 1), (i + 1) % half, ...(i % 7 ? [] : [n - 1])] : [r.int(0, n - 1), i + 1, r.int(0, half - 1)])) } }, breaks: 'A single room without doors. Half of the others lead there in the end, one way or another, and the other half never does.', catches: ['Believes that one way out is enough'] },
  ],
  random: (r, n) => {
    const k = n || r.int(1, 6), free = range(0, k).map((i) => (i === k - 1 ? [] : r.list(r.int(n || r.chance(0.9) ? 1 : 0, n ? 4 : 3), () => r.int(0, k - 1))))
    if (k > 1 && (n || r.chance(0.8))) free[r.int(0, k - 2)].push(k - 1)
    return { doors: free }
  },
  worst: (n) => { const k = Math.min(200, n); return { doors: range(0, k).map((i) => (i === k - 1 ? [] : range(0, k))) } },
  approaches: [{ code: { js: `
function averageDoors(doors) {
  const n = doors.length, back = doors.map(() => []);
  doors.forEach((list, r) => list.forEach((to) => back[to].push(r)));
  function behind(starts) {
    const seen = new Array(n).fill(false), waiting = starts.slice();
    for (const r of starts) seen[r] = true;
    while (waiting.length) {
      for (const r of back[waiting.pop()]) {
        if (!seen[r]) {
          seen[r] = true;
          waiting.push(r);
        }
      }
    }
    return seen;
  }
  const getsOut = behind([n - 1]), all = [...doors.keys()];
  const lost = behind(all.filter((r) => !getsOut[r]));   //@ lost
  const rooms = all.filter((r) => r < n - 1 && !lost[r]);
  const chance = doors.map(() => new Array(n).fill(0)), passed = new Array(n).fill(1);
  for (const r of rooms) {
    for (const to of doors[r]) chance[r][to] += 1 / doors[r].length;   //@ table
  }
  for (const r of rooms) {
    let leave = 0;
    for (let j = r + 1; j < n; j++) leave += chance[r][j];
    for (let j = r + 1; j < n; j++) chance[r][j] /= leave;
    passed[r] /= leave;                        //@ leave
    for (const i of rooms) {
      const into = chance[i][r];
      if (i <= r || into === 0) continue;
      for (let j = r + 1; j < n; j++) chance[i][j] += into * chance[r][j];   //@ pass
      passed[i] += into * passed[r];
    }
  }
  const average = new Array(n).fill(-1);
  average[n - 1] = 0;
  for (const r of rooms.reverse()) {
    average[r] = passed[r];                    //@ back
    for (let j = r + 1; j < n; j++) average[r] += chance[r][j] * average[j];
  }
  return average;                              //@ end
}
` } }],
}
