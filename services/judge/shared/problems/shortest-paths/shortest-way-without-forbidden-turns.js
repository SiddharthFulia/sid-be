// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[0, 1, 3], [1, 2, 2], [2, 3, 4], [3, 5, 1], [2, 4, 2], [4, 2, 3], [1, 4, 9]]
function walks(r, n, doors, count, least, most) {
  const exits = range(0, n).map(() => []), list = []
  for (const [a, b] of doors) exits[a].push(b)
  while (list.length < count) {
    const row = [r.pick(doors)[0]], size = r.int(least, most)
    while (row.length < size && exits[row.at(-1)].length) row.push(r.pick(exits[row.at(-1)]))
    if (row.length > 1) list.push(row)
  }
  return list
}
function layers(n, pick) {
  const doors = []
  for (let a = 0; a < n; a++) for (let b = (Math.floor(a / 5) + 1) * 5; b < Math.min(n, (Math.floor(a / 5) + 2) * 5); b++) doors.push([a, b, pick(a, b)])
  return doors
}
const mixed = (k) => { let x = (k + 1) * 2654435761 % 4294967296; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; return (x ^ (x >>> 13)) >>> 0 }
export default {
  level: 'very hard',
  sections: ['advanced-strings', 'graph-search'],
  call: {
    name: 'quietWalk',
    takes: {
      n: { type: 'int', label: 'Rooms', min: 1, max: 20000 },
      doors: { type: 'int[][]', label: 'Doors [from, to, seconds]', min: 0, max: 1000000, least: 0, upTo: 100000, most: 11 },
      rows: { type: 'int[][]', label: 'Rows that wake the ghost', min: 0, max: 19999, least: 0, upTo: 50000, most: 4 },
      start: { type: 'int', label: 'Start', min: 0, max: 19999 },
      goal: { type: 'int', label: 'Goal', min: 0, max: 19999 },
    },
    gives: 'long',
    valid({ n, doors, rows, start, goal }) {
      const count = Array(n).fill(0), seen = new Set()
      for (const door of doors) {
        if (door.length !== 3) return 'Each door needs three numbers: from, to, seconds.'
        const [a, b, seconds] = door
        if (a >= n || b >= n) return `There is no room ${Math.max(a, b)}. The last one is ${n - 1}.`
        if (a === b) return `A door from room ${a} to itself is not possible.`
        if (seconds < 1) return 'Each door needs at least 1 second.'
        if (seen.has(a * n + b)) return `There are two doors from ${a} to ${b}. One is the most.`
        seen.add(a * n + b)
        if (++count[a] > 5) return `More than 5 doors lead on from room ${a}.`
      }
      let total = 0
      for (const row of rows) {
        if (row.length < 2) return 'Each row for the ghost needs at least two rooms.'
        for (const r of row) if (r >= n) return `There is no room ${r}. The last one is ${n - 1}.`
        total += row.length
      }
      if (total > 100000) return 'All rows together have at most 100,000 rooms.'
      if (start >= n || goal >= n) return `There is no room ${Math.max(start, goal)}. The last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 6, doors: FIRST, rows: [[1, 2, 3], [2, 4, 2, 4], [0, 1, 4]], start: 0, goal: 5 }, out: 15, why: 'The walk 0, 1, 2, 3, 5 would take 10 seconds, but it contains 1, 2, 3. So go a round: 0, 1, 2, 4, 2, 3, 5. Now room 3 comes after 4, 2 and not after 1, 2. That takes 3 + 2 + 2 + 3 + 4 + 1 = 15.' },
    { in: { n: 5, doors: [[3, 1, 2], [1, 4, 3], [4, 0, 2], [3, 4, 12], [4, 2, 1], [2, 0, 9]], rows: [[3, 1, 4, 2], [1, 4]], start: 3, goal: 0 }, out: 14, why: 'The walk 3, 1, 4, 0 follows the first row for three rooms and then leaves it. But it contains the whole second row, 1, 4. What is left is 3, 4, 0 for 12 + 2.' },
    { in: { n: 4, doors: [[0, 2, 4], [2, 1, 4], [1, 3, 1]], rows: [[0, 2, 1]], start: 0, goal: 3 }, out: -1, why: 'There is only one way to room 3, and it wakes the ghost.' },
  ],
  hidden: [
    { name: 'Start is goal', in: { n: 1, doors: [], rows: [], start: 0, goal: 0 }, breaks: 'Returning -1 because there are no doors at all. Nobody has to walk, so it takes 0.' },
    { name: 'The end of a long row', in: { n: 7, doors: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1], [6, 1, 1], [0, 6, 5]], rows: [[0, 1, 2, 3, 4]], start: 0, goal: 5 }, breaks: 'Remembering only the last two or three rooms, or closing the door from 3 to 4 for everybody. Over room 6 it takes 10.', catches: ['Remembers only the room before', 'Closes the last door of each row'] },
    { name: 'Quicker, but on the wrong foot', in: { n: 5, doors: [[0, 1, 1], [1, 2, 1], [0, 2, 6], [2, 3, 1], [3, 4, 1]], rows: [[1, 2, 3, 4]], start: 0, goal: 4 }, breaks: 'Keeping only the quickest time for each room. Room 2 is reached in 2 seconds over room 1, but only the slower way over the long door gets on.', catches: ['Keeps one best time for each room'] },
    { name: 'A second row begins inside the first', in: { n: 6, doors: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [2, 5, 1], [0, 3, 20]], rows: [[0, 1, 2, 5], [1, 2, 3]], start: 0, goal: 4 }, breaks: 'Starting from nothing when a row breaks off. After 0, 1, 2 the first row is left, but 1, 2 is the beginning of the second one. The answer is 21.', catches: ['Starts from nothing when a row breaks off'] },
    { name: 'No round helps', in: { n: 4, doors: [[0, 1, 1], [1, 2, 1], [2, 1, 1], [2, 3, 1]], rows: [[0, 1, 2, 3], [1, 2, 1, 2, 3]], start: 0, goal: 3 }, breaks: 'Going round between 1 and 2 to shake off the first row, or going round for ever. After each round the second row is complete at room 3.', catches: ['Starts from nothing when a row breaks off', 'Remembers only the room before'] },
    { name: 'Three rows, one inside the other', in: { n: 6, doors: [[0, 1, 2], [1, 2, 2], [2, 3, 2], [3, 4, 2], [4, 5, 2], [0, 3, 30]], rows: [[0, 1, 2, 3, 4, 5], [1, 2, 3, 4], [2, 3], [3, 4, 5]], start: 0, goal: 4 }, breaks: 'Looking only at the longest beginning, or only at the next shorter one. In 0, 1, 2, 3 the shortest row is two steps down.', catches: ['Overlooks a row inside another one', 'Counts the goal only with an empty memory'] },
    { name: 'The short row comes first', in: { n: 6, doors: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [3, 5, 1], [0, 2, 30]], rows: [[1, 2, 3], [0, 1, 2, 3, 4]], start: 0, goal: 5 }, breaks: 'Marking a state as loud only if the longest row is complete. The short one is over after room 3. The answer is 32.', catches: ['Overlooks a row inside another one'] },
    { name: 'The goal is inside a row', in: { n: 5, doors: [[0, 1, 3], [1, 2, 3], [2, 3, 3], [0, 4, 9], [4, 2, 9]], rows: [[0, 1, 2, 3]], start: 0, goal: 2 }, breaks: 'Accepting the goal only with an empty memory. Whoever arrives in room 2 over 1 is at the goal, whatever row could go on from there.', catches: ['Counts the goal only with an empty memory'] },
    { name: 'A row that nobody can walk', in: { n: 5, doors: [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 4, 4]], rows: [[0, 2, 3], [1, 2, 4], [3, 3]], start: 0, goal: 4 }, breaks: 'Skipping over a door that does not exist. None of these rows can happen, so the ghost sleeps on.' },
    { name: '60 rooms, many short rows', size: 60, make: (r, n) => { const doors = range(0, n).flatMap((a) => r.shuffle(range(Math.max(0, a - 4), Math.min(n, a + 5)).filter((b) => b !== a)).slice(0, 4).map((b) => [a, b, r.int(1, 30)])); const long = walks(r, n, doors, 2 * n, 4, 6); return { n, doors, rows: [...long, ...long.filter((row, i) => i % 3 === 0 && row.length > 4).map((row) => row.slice(1, 4))], start: 0, goal: n - 1 } }, breaks: 'Being right only when few rows are in the way.', catches: ['Closes the last door of each row'] },
    { name: 'Only the slowest arrival gets on', size: 1000, make: (r, size) => { const n = Math.max(6, size), last = n - 3, half = last >> 1; return { n, doors: [...range(0, last).map((i) => [i, i + 1, 1]), [half, half + 2, 7], ...range(1, last + 1).map((i) => [i, n - 2, 1]), [n - 2, n - 1, 1]], rows: [range(0, last + 1), ...range(1, last).map((i) => [i, n - 2, n - 1])], start: 0, goal: n - 1 } }, want: ({ n }) => n + 4, breaks: 'Keeping the two or five quickest times for each room, or leaving out the long rows. Hundreds of quicker walks reach the last room but one and are stuck.', catches: ['Keeps one best time for each room', 'Closes the last door of each row'] },
    { name: 'Largest size, by chance', size: 20000, make: 'random', breaks: 'Remembering the last 19 rooms of every walk. There are far more such memories than rooms.', catches: ['last-rooms'] },
    { name: 'Largest size, five rooms side by side', size: 20000, make: 'worst', breaks: 'The same, where every step multiplies the number of memories by five.', catches: ['last-rooms'] },
    { name: 'Largest size, half of the doors closed', size: 20000, make: (r, n) => { const x = layers(n, () => r.int(1, 1000)); return { n, doors: x, rows: r.shuffle(x).slice(0, Math.floor(2.5 * n)).map(([a, b]) => [a, b]), start: 0, goal: n - 1 } }, breaks: 'Comparing each step with all 50,000 rows. Every row has two rooms here and closes one door for good.', catches: ['last-rooms'] },
    { name: 'Largest size, one single row', size: 20000, make: (r, n) => ({ n, doors: [[1, 0, 1], [0, 1, 1], ...range(1, n - 1).map((a) => [a, a + 1, 1000000])], rows: [range(0, 5 * n).map((i) => i % 2)], start: 0, goal: n - 1 }), want: ({ n }) => 1 + (n - 2) * 1000000, breaks: 'Shortening the memory step by step whenever the row breaks off. Between the rooms 0 and 1 it can be 100,000 rooms long. The sum also needs more than 32 bits.', catches: ['last-rooms'] },
  ],
  random(r, n) {
    if (n) {
      const doors = range(0, n).flatMap((a) => { const to = new Set(a + 1 < n ? [a + 1] : []); while (to.size < Math.min(5, n - 1)) { const b = r.int(Math.max(0, a - 200), Math.min(n - 1, a + 200)); if (b !== a) to.add(b) } return [...to].map((b) => [a, b, r.int(1, 1000000)]) })
      return { n, doors, rows: walks(r, n, doors, Math.floor(n / 4), 10, 20), start: 0, goal: n - 1 }
    }
    const rooms = r.int(1, 6), all = r.shuffle(range(0, rooms * rooms).map((k) => [Math.floor(k / rooms), k % rooms]).filter(([a, b]) => a !== b)), count = Array(rooms).fill(0)
    // Most of the time there is a cheap way 0, 1, 2 … so that the rows are in the way
    const way = r.chance(0.8) ? range(1, rooms).map((b) => [b - 1, b]) : [], more = all.filter(([a, b]) => !way.length || b !== a + 1)
    const doors = r.shuffle([...way, ...more.slice(0, r.int(0, 11 - way.length))]).filter(([a]) => ++count[a] <= 5).map(([a, b]) => [a, b, b === a + 1 ? r.int(1, 3) : r.int(1, 9)])
    const rows = doors.length ? walks(r, rooms, doors, r.int(0, 3), 2, 5) : []
    if (rows.length && rows[0].length > 3) rows.push(rows[0].slice(1, 3 + r.int(0, 1)))
    return { n: rooms, doors, rows, start: way.length ? 0 : r.int(0, rooms - 1), goal: way.length ? rooms - 1 : r.int(0, rooms - 1) }
  },
  worst(n) {
    const doors = layers(n, (a, b) => 1 + (mixed(a * 7 + b) % 9)), high = Math.max(1, Math.floor(n / 5) - 20)
    const rows = range(0, Math.floor(n / 4)).map((i) => { const first = mixed(i) % high; return range(0, Math.min(20, Math.floor(n / 5))).map((k) => (first + k) * 5 + (mixed(i * 31 + k) % 5)) }).filter((row) => row.length > 1)
    return { n, doors, rows, start: 0, goal: n - 1 }
  },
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

function quietWalk(n, doors, rows, start, goal) {
  const exits = Array.from({ length: n }, () => []), times = exits.map(() => []);
  for (const [a, b, seconds] of doors) exits[a].push(b), times[a].push(seconds);
  // The states 0 to n - 1 are the rooms. Each other one is the beginning of a row
  const room = exits.map((_, r) => r), loud = room.map(() => false);
  const after = exits.map((list) => list.map(() => -1));       // the state behind each door
  for (const row of rows) {
    let state = row[0], i = 1;
    for (; i < row.length; i++) {
      const door = exits[room[state]].indexOf(row[i]);
      if (door < 0) break;                           // nobody can walk this row
      if (after[state][door] < 0) {
        after[state][door] = room.length;            //@ grow
        room.push(row[i]);
        after.push(exits[row[i]].map(() => -1));
        loud.push(false);
      }
      state = after[state][door];
    }
    if (i === row.length) loud[state] = true;
  }

  // From short to long: what remains when a beginning breaks off
  const rest = room.map(() => -1), order = exits.map((_, r) => r);
  for (const state of order) {
    exits[room[state]].forEach((r, door) => {
      const shorter = state < n ? r : after[rest[state]][door], longer = after[state][door];
      if (longer < 0) { after[state][door] = shorter; return; }
      rest[longer] = shorter;                        //@ link
      loud[longer] = loud[longer] || loud[shorter];  //@ link
      order.push(longer);
    });
  }

  const best = room.map(() => Infinity), heap = [[0, start]];
  best[start] = 0;
  while (heap.length) {
    const [time, state] = takeLeast(heap);           //@ take
    if (room[state] === goal) return time;           //@ goal
    if (time > best[state]) continue;
    after[state].forEach((to, door) => {
      const arrival = time + times[room[state]][door];
      if (loud[to] || arrival >= best[to]) return;
      best[to] = arrival;                            //@ on
      add(heap, [arrival, to]);                      //@ on
    });
  }
  return -1;                                         //@ never
}
` } }],
}
