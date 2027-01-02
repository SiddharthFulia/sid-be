// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
function row(r, n, ring) {
  const line = n - ring, order = [...r.shuffle(upTo(line)), ...r.shuffle(upTo(ring).map((i) => line + i))], arrows = Array(n)
  order.forEach((room, i) => { arrows[room] = i < line ? order[Math.max(0, i - 1)] : order[i === line ? n - 1 : i - 1] })
  return { arrows, door: order[0] }
}
function branches(r, n, rings) {
  const order = r.shuffle(upTo(n)), arrows = Array(n)
  order.forEach((room, i) => { arrows[room] = order[i ? r.int(0, i - 1) : r.int(0, n - 1)] })
  for (let k = 0; k < rings; k++) {
    const i = 1 + 2 * k + (n > 20 ? n >> 7 : r.int(0, Math.max(0, n - 3 - 2 * k)))
    if (i + 1 < n) { arrows[order[i]] = order[i + 1]; arrows[order[i + 1]] = order[i] }
  }
  return { arrows, door: order[0] }
}
export default {
  level: 'easy',
  sections: ['tree-techniques', 'graph-search'],
  call: {
    name: 'firstLostRoom',
    takes: {
      arrows: { type: 'int[]', label: 'Arrow in room 0, 1, …', min: 0, max: 99999, least: 1, upTo: 100000, most: 10 },
      door: { type: 'int', label: 'Room with the door', min: 0, max: 99999 },
    },
    gives: 'int',
    valid({ arrows, door }) {
      const last = arrows.length - 1
      for (const to of arrows) if (to > last) return `An arrow leads to room ${to}, but the last room is ${last}.`
      if (door > last) return `The door is in room ${door}, but the last room is ${last}.`
    },
  },
  examples: [
    { in: { arrows: [5, 2, 3, 1, 6, 3, 8, 6, 7], door: 3 }, out: 4, why: 'From 0, 1, 2 and 5 you get to room 3. From 4 the arrows lead to 6, 8, 7 and back to 6, round and round. Rooms 6, 7 and 8 are lost too, but 4 is the smallest.' },
    { in: { arrows: [1, 2, 0], door: 2 }, out: -1, why: 'From 0 you go over 1 to room 2 and out. That the arrow there leads back to 0 does not matter.' },
    { in: { arrows: [1, 1, 0], door: 0 }, out: 1, why: 'The arrow in room 1 points at the room itself. From 2 you get to the door at once.' },
  ],
  hidden: [
    { name: 'Only one room', in: { arrows: [0], door: 0 }, breaks: 'Calling a room lost because its arrow points at itself. This one has the door.', catches: ['Calls any arrow to its own room a mistake'] },
    { name: 'The last arrow points at itself', in: { arrows: [2, 0, 3, 1, 4], door: 1 }, breaks: 'Stopping one room too early. Only room 4 is lost.', catches: ['Trusts any room that was seen before'] },
    { name: 'Two arrows at each other', in: { arrows: [4, 2, 1, 4, 3], door: 4 }, breaks: 'Looking only for arrows that point at their own room. Rooms 1 and 2 send you to and fro.', catches: ['Looks only for arrows to the own room'] },
    { name: 'The way into a ring', in: { arrows: [3, 5, 2, 4, 1, 4, 2], door: 2 }, breaks: 'Returning a room of the ring. Room 0 is not in it, but from there you fall into it.', catches: ['Returns the room where the ring closes', 'Returns only rooms that lie in a ring'] },
    { name: 'The arrow at the door leads to a ring', in: { arrows: [2, 3, 4, 1, 1], door: 4 }, breaks: 'Taking everything that hangs together for good. Rooms 1 and 3 hang on the rest only by the arrow in the room with the door.', catches: ['Joins the rooms and forgets the direction'] },
    { name: 'All in one big ring', in: { arrows: [3, 5, 4, 1, 0, 2], door: 2 }, breaks: 'Following the arrow at the door as well. Then it looks like one ring without an end, but everybody gets out.', catches: ['Goes on past the door'] },
    { name: 'All lead straight to the door', in: { arrows: [3, 3, 3, 1, 3], door: 3 }, breaks: 'Believing that the door is always in room 0.', catches: ['Takes room 0 for the door'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => row(r, n, 0), want: () => -1, breaks: 'Walking anew from each room. That makes five billion steps. And a walk that calls itself goes 100,000 calls deep.', catches: ['walk-from-every-room'] },
    { name: 'Largest size, a row and a ring', size: 100000, make: (r, n) => row(r, n, Math.floor(n / 5)), breaks: 'Giving up only after as many steps as there are rooms, and that again and again.', catches: ['walk-from-every-room', 'Trusts any room that was seen before'] },
    { name: 'Largest size, ways into small rings', size: 100000, make: (r, n) => branches(r, n, 3), breaks: 'Returning a room of a ring. Most lost rooms lie on a way that leads into one.', catches: ['Returns the room where the ring closes', 'Returns only rooms that lie in a ring'] },
    { name: 'Largest size, all arrive', size: 100000, make: (r, n) => branches(r, n, 0), want: () => -1, breaks: 'Following the arrow at the door. It leads back to some other room.', catches: ['Goes on past the door', 'Takes room 0 for the door'] },
  ],
  random(r, n) {
    const size = n ?? r.int(1, 8)
    if (size > 3 && r.chance(0.5)) return branches(r, size, r.int(0, 1))
    return { arrows: r.list(size, () => r.int(0, size - 1)), door: r.int(0, size - 1) }
  },
  worst: (n) => ({ arrows: upTo(n).map((i) => Math.max(0, i - 1)), door: 0 }),
  approaches: [{ code: { js: `
function firstLostRoom(arrows, door) {
  const n = arrows.length, into = Array.from({ length: n }, () => []);
  arrows.forEach((to, room) => into[to].push(room));

  const out = Array(n).fill(false);
  out[door] = true;
  const queue = [door];                        //@ door
  for (let i = 0; i < queue.length; i++) {
    const room = queue[i];                     //@ take
    for (const other of into[room]) {
      if (!out[other]) {
        out[other] = true;                     //@ found
        queue.push(other);
      }
    }
  }
  for (let room = 0; room < n; room++) {
    if (!out[room]) return room;               //@ lost
  }
  return -1;                                   //@ end
}
` } }],
}
