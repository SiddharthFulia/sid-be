// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const rooms = (n) => Array.from({ length: n }, (_, i) => i)
const spots = (n, doors) => (String(doors) === '1,2,7,0,1,4,3,1,-3,1,4,2,0,3,6,4,2,1,5,3,1,3,4,5' ? { pos: [[0, 1.05], [1.4, 1.15], [3.1, 0.8], [0.95, 0.1], [2.3, 0], [0, 0]] } : {})
const map = (n, doors, more = {}) => ({ nodes: rooms(n), edges: doors, ...spots(n, doors), ...more })
const lineUp = (n, doors) => {
  const next = rooms(n).map(() => []), open = Array(n).fill(0)
  for (const [a, b] of doors) { next[a].push(b); open[b]++ }
  const line = rooms(n).filter((x) => !open[x])
  for (const x of line) for (const y of next[x]) if (--open[y] === 0) line.push(y)
  return line
}
export default {
  level: 'medium',
  call: {
    name: 'bestTimes',
    takes: {
      n: { type: 'int', label: 'Rooms', min: 1, max: 10000, most: 8 },
      doors: { type: 'int[][]', label: 'Doors (from, to, seconds)', min: -60, max: 9999, least: 0, upTo: 20000, most: 11 },
      start: { type: 'int', label: 'Start', min: 0, max: 9999 },
    },
    gives: 'int[]',
    valid({ n, doors, start }) {
      for (const door of doors) {
        if (door.length !== 3) return 'Each door needs two rooms and its seconds, such as [0, 3, -5].'
        const [a, b, s] = door, far = [a, b].find((x) => x < 0 || x >= n)
        if (far !== undefined) return `There is no room ${far}. With ${n} rooms the last one is ${n - 1}.`
        if (Math.abs(s) > 60) return 'A door takes at most 60 seconds or gives at most 60 back.'
      }
      if (start >= n) return `There is no room ${start} to start in.`
      if (lineUp(n, doors).length < n) return 'These doors lead round in a circle. In this castle you never come back.'
    },
  },
  examples: [
    { in: { n: 6, doors: [[1, 2, 7], [0, 1, 4], [3, 1, -3], [1, 4, 2], [0, 3, 6], [4, 2, 1], [5, 3, 1], [3, 4, 5]], start: 0 }, out: [0, 3, 6, 6, 5, 1000000], why: 'The door from 0 to 1 takes 4 seconds. Over room 3 it is 6 seconds first, but then 3 come back, so only 3. No door leads into 5.' },
    { in: { n: 4, doors: [[2, 1, -4], [1, 0, 3], [2, 0, 1]], start: 2 }, out: [-1, -4, 0, 1000000], why: 'The clock may show less than 0. Room 0 is better reached over 1: -4 + 3 = -1.' },
    { in: { n: 3, doors: [[0, 1, 5], [1, 2, 8]], start: 1 }, out: [1000000, 0, 8], why: 'The door between 0 and 1 leads into the start, not out of it.' },
  ],
  cases: [
    { name: 'One room', in: { n: 1, doors: [], start: 0 } },
    { name: 'No door leaves the start', in: { n: 3, doors: [[0, 1, 2], [1, 2, -2]], start: 2 } },
    { name: 'The bonus comes at the end', in: { n: 5, doors: [[0, 1, 1], [1, 2, 1], [0, 3, 40], [3, 4, 20], [4, 1, -60]], start: 0 } },
    { name: 'Room numbers against the direction', in: { n: 5, doors: [[1, 0, 2], [2, 1, 2], [3, 2, 2], [4, 3, 2], [4, 2, 5], [3, 1, 3]], start: 4 } },
    { name: 'A bonus where nobody gets', in: { n: 6, doors: [[0, 1, 5], [2, 1, -9], [3, 2, -9], [1, 4, 1], [3, 5, 2], [5, 4, -8]], start: 0 } },
    { name: 'Many rooms before the start', in: { n: 7, doors: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 4], [4, 5, -2], [3, 5, 3], [2, 6, 1], [5, 6, 1]], start: 3 } },
    { name: 'Two doors between the same rooms', in: { n: 3, doors: [[0, 2, 6], [0, 2, 3], [2, 1, -1], [2, 1, 1]], start: 0 } },
    { name: 'Everything gives time back', in: { n: 5, doors: [[0, 1, -60], [1, 2, -60], [0, 2, -60], [2, 3, -60], [3, 4, -60], [1, 4, -60]], start: 0 } },
  ],
  large: [300, 10000],
  random(r, n = r.int(2, 8)) {
    const order = r.shuffle(rooms(n)), doors = [], big = n > 8
    if (big) while (doors.length < 2 * n) { const i = r.int(0, n - 2); doors.push([order[i], order[Math.min(n - 1, i + r.int(1, 90))], r.int(-60, 60)]) }
    else for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (doors.length < 11 && r.chance(0.5)) doors.push([order[i], order[j], r.int(-6, 9)])
    return { n, doors: r.shuffle(doors), start: order[big ? 0 : r.int(0, Math.min(2, n - 1))] }
  },
  worst(n) {
    const doors = [], long = Math.min(n, 480)
    for (let i = n - 1; i >= long; i--) doors.push([i % long, i, 1 + (i % 9)])
    for (let i = long - 1; i > 0; i--) doors.push([i - 1, i, -1])
    for (let i = 0; doors.length < 2 * n; i++) doors.push([0, 1 + (i % (n - 1)), 60])
    return { n, doors, start: 0 }
  },
  approaches: [{ code: { js: `
function bestTimes(n, doors, start) {
  const NO_WAY = 1000000;
  const behind = Array.from({ length: n }, () => []);
  const stillOpen = Array(n).fill(0);                //@ count
  for (const [a, b, s] of doors) {
    behind[a].push([b, s]);
    stillOpen[b]++;                                  //@ count
  }

  const line = [];
  for (let x = 0; x < n; x++) if (stillOpen[x] === 0) line.push(x);   //@ free
  for (const room of line) {                         //@ line
    for (const [other] of behind[room]) {            //@ line
      stillOpen[other]--;                            //@ line
      if (stillOpen[other] === 0) line.push(other);  //@ line next
    }
  }

  const time = Array(n).fill(NO_WAY);
  time[start] = 0;                                   //@ begin
  for (const room of line) {
    if (time[room] === NO_WAY) continue;             //@ skip
    for (const [other, s] of behind[room]) {         //@ pass
      time[other] = Math.min(time[other], time[room] + s);            //@ offer
    }
  }
  return time;                                       //@ end
}
` } }],
}
