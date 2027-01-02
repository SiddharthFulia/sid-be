// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [4, 0, -1, 2, 2, -1, 3]
function searched(r, n, found, reach) {
  const order = r.shuffle(range(0, n)), before = Array(n).fill(-1)
  for (let i = 1; i < found; i++) before[order[i]] = order[i - r.int(1, Math.min(i, reach))]
  return { before, start: order[0], order }
}
export default {
  level: 'easy',
  sections: ['linked-lists'],
  call: {
    name: 'wayToRoom',
    takes: {
      before: { type: 'int[]', label: 'Came from', min: -1, max: 299999, least: 1, upTo: 300000, most: 8 },
      start: { type: 'int', label: 'Start', min: 0, max: 299999, most: 7 },
      goal: { type: 'int', label: 'Goal', min: 0, max: 299999, most: 7 },
    },
    gives: 'int[]',
    valid({ before, start, goal }) {
      const n = before.length, fine = Array(n).fill(false)
      if (start >= n || goal >= n) return `There is no room ${Math.max(start, goal)}. With ${n} entries the last one is ${n - 1}.`
      if (before[start] !== -1) return 'The robot began in the room `start`, so its entry has to be -1.'
      fine[start] = true
      for (let v = 0; v < n; v++) {
        if (before[v] >= n) return `There is no room ${before[v]}. With ${n} entries the last one is ${n - 1}.`
        const seen = []
        let u = v
        while (before[u] >= 0 && !fine[u] && seen.length <= n) { seen.push(u); u = before[u] }
        if (seen.length && !fine[u]) return `The entry of room ${v} does not lead back to the room ${start}.`
        for (const x of seen) fine[x] = true
      }
    },
  },
  examples: [
    { in: { before: FIRST, start: 2, goal: 1 }, out: [2, 4, 0, 1], why: 'The robot came into room 1 from room 0, into 0 from 4, and into 4 from 2, where it began. Driven forwards that is 2, 4, 0, 1.' },
    { in: { before: FIRST, start: 2, goal: 5 }, out: [], why: 'Room 5 has the entry -1 and is not the start. The robot never found it.' },
    { in: { before: [2, 2, -1], start: 2, goal: 2 }, out: [2], why: 'The visitor stands beside the charger. Here -1 means that the way begins, so the answer is one room and not an empty list.' },
  ],
  hidden: [
    { name: 'A single room', in: { before: [-1], start: 0, goal: 0 }, breaks: 'Taking every -1 for a room that was not found. Here it belongs to the start, and the way is [0].', catches: ['Gives nothing when the robot is there already'] },
    { name: 'A room nobody found', in: { before: [-1, 0, -1], start: 0, goal: 2 }, breaks: 'Returning the goal although no way leads there. Its entry is -1, and it is not the start.', catches: ['Hands out a room that was never found'] },
    { name: 'Right through room 0', in: { before: [2, 0, -1], start: 2, goal: 1 }, breaks: 'Asking whether the entry is larger than 0. Room 0 lies on this way, between 2 and 1.', catches: ['Takes room 0 for the end'] },
    { name: 'Next door', in: { before: [1, -1], start: 1, goal: 0 }, breaks: 'Forgetting one of the two ends, or naming the goal first. The way is [1, 0].', catches: ['Names the goal first', 'Leaves out the room of the charger'] },
    { name: 'Two doors at the start', in: { before: [-1, 0, 0, 2], start: 0, goal: 3 }, breaks: 'Driving on from the start into the first room that was found from it. Room 1 is a dead end, and the goal lies behind room 2.', catches: ['Goes forwards into the first room it finds'] },
    { name: 'The search went on', in: { before: [3, 0, 1, -1, 2], start: 3, goal: 0 }, breaks: 'Following the notes to the room that was found last. The visitor stands much nearer.', catches: ['Names the goal first'] },
    { name: 'Largest size, by chance', size: 300000, make: 'random', breaks: 'Going forwards without a plan. Most rooms have several others behind them, and only one way leads to the goal.', catches: ['Goes forwards into the first room it finds', 'Names the goal first'] },
    { name: 'Largest size, one long row', size: 300000, make: 'worst', want: ({ before }) => before.map((_, v) => v), breaks: 'Putting each room in front of the list. All that is there has to move, up to 299,999 entries each time.', catches: ['in-front: python, js, cpp'], near: ['in-front: java'] },
    { name: 'Largest size, a row in any order', size: 300000, make: (r, n) => { const { before, start, order } = searched(r, n, n, 1); return { before, start, goal: order[n - 1] } }, breaks: 'Calling a function inside itself for each room. 300,000 calls in one another are too many in most languages.', catches: ['in-front: python, js, cpp'], near: ['in-front: java'] },
    { name: 'Largest size, nobody came so far', size: 300000, make: (r, n) => { const { before, start, order } = searched(r, n, n >> 1, 2); return { before, start, goal: order[n - 1] } }, want: () => [], breaks: 'Searching half of the museum for a room without any note. One look at its entry is enough.', catches: ['Hands out a room that was never found'] },
  ],
  random(r, n) {
    if (n) { const { before, start, order } = searched(r, n, Math.max(2, n - 5), n); return { before, start, goal: order[Math.max(1, n - 6)] } }
    const size = r.int(1, 8), found = r.int(1, size), { before, start, order } = searched(r, size, found, 2)
    return { before, start, goal: r.chance(0.7) ? order[found - 1] : r.int(0, size - 1) }
  },
  worst: (n) => ({ before: range(-1, n - 1), start: 0, goal: n - 1 }),
  approaches: [{ code: { js: `
function wayToRoom(before, start, goal) {
  if (goal !== start && before[goal] === -1) return [];        //@ none
  const way = [goal];                                //@ goal
  while (way[way.length - 1] !== start) {
    way.push(before[way[way.length - 1]]);           //@ back
  }
  way.reverse();                                     //@ turn
  return way;                                        //@ turn
}
` } }],
}
