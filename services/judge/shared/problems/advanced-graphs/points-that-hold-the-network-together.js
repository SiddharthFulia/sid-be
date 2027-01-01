// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['graph-search'],
  call: {
    name: 'indispensableRooms',
    takes: {
      n: { type: 'int', label: 'Rooms', min: 1, max: 10000, most: 9 },
      doors: { type: 'int[][]', label: 'Doors (between, and)', min: 0, max: 9999, least: 0, upTo: 12000, most: 12 },
    },
    gives: 'int[]',
    valid({ n, doors }) {
      if (doors.some((d) => d.length !== 2)) return 'Each door needs two rooms, such as [0, 3].'
      if (doors.some(([a, b]) => a === b)) return 'A door has to join two different rooms.'
      const far = doors.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no room ${far}. With ${n} ${n === 1 ? 'room' : 'rooms'} the last one is ${n - 1}.`
      if (new Set(doors.map(([a, b]) => Math.min(a, b) * 65536 + Math.max(a, b))).size < doors.length) return 'Between two rooms there may be only one door.'
    },
  },
  same: 'any order',
  examples: [
    { in: { n: 8, doors: [[3, 5], [0, 3], [0, 6], [5, 0], [6, 2], [4, 1], [2, 7], [7, 0], [2, 4]] }, out: [0, 2, 4], why: 'Without 0, rooms 3 and 5 are cut off from the others. Without 2, it is 4 and 1. Without 4, room 1 is alone.' },
    { in: { n: 5, doors: [[1, 4], [4, 0], [0, 2], [2, 3], [3, 1]] }, out: [], why: 'All rooms lie on one circle. Whichever is closed, the others are still joined by the rest of the circle.' },
    { in: { n: 5, doors: [[2, 0], [2, 4], [1, 2], [0, 4]] }, out: [2], why: 'Room 1 can only be reached over 2. Room 3 has no door, but it was not connected before either.' },
  ],
  hidden: [
    { name: 'One room', in: { n: 1, doors: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'Two rooms', in: { n: 2, doors: [[1, 0]] }, breaks: 'Code that has no rule of its own for the start.', catches: ['Has no rule of its own for the start'] },
    { name: 'A row of rooms', in: { n: 5, doors: [[3, 1], [1, 0], [0, 4], [4, 2]] }, breaks: 'Code that takes all rooms with three doors or more.', catches: ['Takes all rooms with three doors or more'] },
    { name: 'One hall in the middle', in: { n: 6, doors: [[5, 0], [5, 1], [5, 2], [5, 3], [5, 4]] }, breaks: 'Code that has no rule of its own for the start.', catches: ['Has no rule of its own for the start'] },
    { name: 'The start is one of several branches', in: { n: 5, doors: [[0, 1], [0, 2], [1, 3], [3, 0], [2, 4], [4, 0]] }, breaks: 'Code that takes only the ends of doors that have no detour.', catches: ['Takes only the ends of doors that have no detour'] },
    { name: 'The start has many doors into one circle', in: { n: 5, doors: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [2, 3], [3, 4]] }, breaks: 'Code that takes all rooms with three doors or more, or that has no rule of its own for the start.', catches: ['Takes all rooms with three doors or more', 'Has no rule of its own for the start'] },
    { name: 'Two circles that touch in one room', in: { n: 6, doors: [[0, 1], [1, 3], [3, 0], [3, 2], [2, 5], [5, 3], [4, 5], [2, 4]] }, breaks: 'Code that asks for a low that is larger than the number, or that takes only the ends of doors that have no detour.', catches: ['Takes all rooms with three doors or more', 'Takes only the ends of doors that have no detour', 'Has no rule of its own for the start', 'Asks for a low that is larger than the number'] },
    { name: 'Two museums', in: { n: 8, doors: [[0, 2], [2, 4], [4, 0], [4, 6], [1, 3], [3, 5], [5, 7], [7, 3]] }, breaks: 'Code that asks for a low that is larger than the number, or that has no rule of its own for the start.', catches: ['Has no rule of its own for the start', 'Asks for a low that is larger than the number'] },
    { name: 'Two halves with one door between them', in: { n: 6, doors: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3]] }, breaks: 'Code that asks for a low that is larger than the number, or that has no rule of its own for the start.', catches: ['Has no rule of its own for the start', 'Asks for a low that is larger than the number'] },
    { name: 'Two parts without a door between them', in: { n: 6, doors: [[0, 1], [1, 2], [3, 4], [4, 5]] }, breaks: 'A walk that only begins in room 0 and never sees the other part of the museum.', catches: ['Takes all rooms with three doors or more', 'Has no rule of its own for the start'] },
    { name: 'Random, size 10,000', size: 10000, make: 'random', breaks: 'Ways that are right but too slow. “Close each room and look around” runs out of time here.', catches: ['close-each-room', 'Takes all rooms with three doors or more', 'Has no rule of its own for the start', 'Asks for a low that is larger than the number'] },
    { name: 'Hardest, size 10,000', size: 10000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Close each room and look around” runs out of time here in JavaScript and Python.', catches: ['close-each-room: js, python', 'Takes all rooms with three doors or more', 'Has no rule of its own for the start', 'Asks for a low that is larger than the number'], near: ['close-each-room: java, cpp'] },
  ],
  random(r, n) {
    if (n) {
      // Circles of all sizes that touch in one room or are joined by a door
      const mix = r.shuffle(upTo(n)), doors = new Map(), add = (i, j) => { if (i !== j) doors.set(Math.min(i, j) * n + Math.max(i, j), [mix[i], mix[j]]) }
      for (let i = 1; i < n;) {
        const k = Math.min(n - i, r.int(1, 30)), from = r.int(Math.max(0, i - 200), i - 1)
        if (!r.chance(0.02)) add(from, i)
        for (let j = 1; j < k; j++) add(i + j - 1, i + j)
        if (k > 1 && r.chance(0.7)) add(i + k - 1, r.chance(0.5) ? from : i)
        i += k
      }
      for (let tries = 0; tries < 9 * n && doors.size < Math.floor(1.2 * n); tries++) { const a = r.int(0, n - 1); add(a, Math.max(0, a - r.int(2, 12))) }
      return { n, doors: r.shuffle([...doors.values()]).slice(0, 12000) }
    }
    const size = r.int(2, 9), pairs = []
    for (let a = 0; a < size; a++) for (let b = a + 1; b < size; b++) pairs.push(r.chance(0.5) ? [a, b] : [b, a])
    return { n: size, doors: r.shuffle(pairs).slice(0, r.int(1, Math.min(12, size + 2))) }
  },
  worst(n) {
    const doors = upTo(n - 1).map((i) => [i, i + 1]), from = n - Math.ceil(n / 4)
    if (n - 1 - from > 1) doors.push([n - 1, from])
    return { n, doors }
  },
  approaches: [{ code: { js: `
function indispensableRooms(n, doors) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b] of doors) {
    near[a].push(b);
    near[b].push(a);
  }

  const number = Array(n).fill(0), low = Array(n).fill(0);   //@ begin
  const turn = Array(n).fill(0);   // which door of a room is next
  const answer = new Set();
  let count = 0;
  for (let start = 0; start < n; start++) {
    const path = number[start] ? [] : [start];
    let branches = 0;
    while (path.length > 0) {
      const at = path.at(-1), before = path.at(-2) ?? -1;
      if (number[at] === 0) number[at] = low[at] = ++count;   //@ enter
      if (turn[at] < near[at].length) {
        const other = near[at][turn[at]++];
        if (number[other] === 0) {
          path.push(other);
        } else if (other !== before) {         //@ back
          low[at] = Math.min(low[at], number[other]);   //@ back
        }
        continue;
      }

      path.pop();
      if (before < 0) continue;
      low[before] = Math.min(low[before], low[at]);   //@ hand
      if (before === start) branches++;        //@ count
      else if (low[at] >= number[before]) answer.add(before);   //@ found test
    }
    if (branches > 1) answer.add(start);       //@ start
  }
  return [...answer];                          //@ end
}
` } }],
}
