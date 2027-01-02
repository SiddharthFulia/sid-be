// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'toursLeft',
    takes: {
      rooms: { type: 'int[]', label: 'Minutes for each room', min: 1, max: 100, least: 1, upTo: 50, most: 6 },
      time: { type: 'int', label: 'Length of a tour', min: 1, max: 2500, most: 9 },
    },
    gives: 'long[]',
  },
  examples: [
    { in: { rooms: [2, 3, 5, 2], time: 7 }, out: [1, 2, 1, 1], why: 'Call the rooms A, B, C and D. The tours of 7 minutes are AC, CD and ABD. Without A only CD is left, without B there are AC and CD, without C only ABD, and without D only AC.' },
    { in: { rooms: [4, 4, 4], time: 4 }, out: [2, 2, 2], why: 'Each room is a tour of its own. If one is closed, the other two are left.' },
    { in: { rooms: [6, 1], time: 7 }, out: [0, 0], why: 'The only tour needs both rooms, so neither may be closed.' },
  ],
  hidden: [
    { name: 'Only one room', in: { rooms: [3], time: 3 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'The shortest tour', in: { rooms: [1, 1, 2], time: 1 }, breaks: 'Code that closes all rooms of the same length at once.', catches: ['Closes all rooms of the same length at once'] },
    { name: 'All rooms together are too short', in: { rooms: [2, 1, 3], time: 9 }, breaks: 'Code that takes away the entry of the full row, where the room is still in.', catches: ['Takes away the entry of the full row, where the room is still in', 'Walks from left to right, so a tour can visit a room twice'] },
    { name: 'A room that fits into no tour', in: { rooms: [2, 9, 4, 3], time: 6 }, breaks: 'Code that walks from left to right, so a tour can visit a room twice.', catches: ['Takes away the entry of the full row, where the room is still in', 'Walks from left to right, so a tour can visit a room twice'] },
    { name: 'The same length six times', in: { rooms: [1, 1, 1, 1, 1, 1], time: 3 }, breaks: 'Code that closes all rooms of the same length at once.', catches: ['Takes away the entry of the full row, where the room is still in', 'Closes all rooms of the same length at once', 'Walks from left to right, so a tour can visit a room twice'] },
    { name: 'A room twice as long as another', in: { rooms: [2, 4, 1, 3], time: 6 }, breaks: 'Code that takes away the entry of the full row, where the room is still in.', catches: ['Takes away the entry of the full row, where the room is still in', 'Walks from left to right, so a tour can visit a room twice'] },
    { name: 'One room is in every tour', in: { rooms: [5, 1, 2, 1], time: 7 }, breaks: 'Code that walks from left to right, so a tour can visit a room twice.', catches: ['Takes away the entry of the full row, where the room is still in', 'Walks from left to right, so a tour can visit a room twice'] },
    { name: 'A short room and a long tour', in: { rooms: [1, 2, 3, 4, 5], time: 9 }, breaks: 'Code that takes away the entry of the full row, where the room is still in.', catches: ['Takes away the entry of the full row, where the room is still in', 'Walks from left to right, so a tour can visit a room twice'] },
    { name: 'Two short and two long rooms', in: { rooms: [2, 2, 3, 3], time: 5 }, breaks: 'Code that closes all rooms of the same length at once.', catches: ['Closes all rooms of the same length at once'] },
    { name: 'Random, size 50', size: 50, make: 'random', breaks: 'Ways that are right but too slow. “Try every selection of rooms” runs out of time here.', catches: ['every-selection', 'Takes away the entry of the full row, where the room is still in', 'Closes all rooms of the same length at once', 'Walks from left to right, so a tour can visit a room twice', 'Counts with 32 bits'] },
    { name: 'Hardest, size 50', size: 50, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every selection of rooms” runs out of time here.', catches: ['every-selection', 'Takes away the entry of the full row, where the room is still in', 'Walks from left to right, so a tour can visit a room twice', 'Counts with 32 bits'] },
  ],
  random: (r, n) => {
    if (n) { const rooms = r.ints(n, 1, 100); return { rooms, time: Math.floor(rooms.reduce((s, x) => s + x, 0) / 2) || 1 } }
    return { rooms: r.ints(r.int(1, 6), 1, r.pick([3, 5, 7])), time: r.int(1, 9) }
  },
  worst: (n) => ({ rooms: upTo(n).map((i) => 100 - ((i * 7) % 50)), time: n * 50 }),
  approaches: [{ code: { js: `
function toursLeft(rooms, time) {
  const ways = new Array(time + 1).fill(0);
  ways[0] = 1;                                       //@ begin
  for (const x of rooms) {
    for (let s = time; s >= x; s--) ways[s] += ways[s - x];   //@ put
  }
  const left = [];
  for (const x of rooms) {
    const without = ways.slice();                    //@ copy
    for (let s = x; s <= time; s++) without[s] -= without[s - x];   //@ take
    left.push(without[time]);                        //@ note
  }
  return left;                                       //@ end
}
` } }],
}
