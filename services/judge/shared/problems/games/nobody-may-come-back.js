// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const different = (passages) => { const seen = new Set(); return passages.filter(([a, b]) => !seen.has(`${a} ${b}`) && seen.add(`${a} ${b}`)) }
export default {
  level: 'very hard',
  sections: ['advanced-graphs'],
  call: {
    name: 'starts',
    takes: {
      west: { type: 'int', label: 'Rooms in the west wing', min: 1, max: 700 },
      east: { type: 'int', label: 'Rooms in the east wing', min: 1, max: 700 },
      passages: { type: 'int[][]', label: 'Passages (west, east)', min: 0, max: 1399, least: 0, upTo: 7000, most: 9 },
    },
    gives: 'int[]',
    valid: ({ west, east, passages }) => (passages.some((p) => p.length !== 2 || p[0] >= west || p[1] < west || p[1] >= west + east) ? 'Each passage leads from a room of the west wing to one of the east wing.' : different(passages).length < passages.length ? 'Each passage stands in the list only once.' : undefined),
  },
  examples: [
    { in: { west: 3, east: 2, passages: [[0, 3], [1, 3], [1, 4], [2, 4]] }, out: [3, 4], why: 'From 3 he leads to 0, and there the way ends. In the same way he goes from 4 to 2. But from 0 he has to go to 3, and the other one goes on to 1. Then he must take 4, and the other one takes 2.' },
    { in: { west: 3, east: 3, passages: [[0, 3], [1, 3], [2, 3], [2, 4], [2, 5]] }, out: [2, 3], why: 'Rooms 2 and 3 both have a dead end next to them. From each dead end he is led into room 2 or 3, and the other one leads him into the next dead end.' },
    { in: { west: 3, east: 3, passages: [[0, 3], [0, 4], [1, 3], [1, 4], [2, 5]] }, out: [0, 1, 2, 3, 4, 5], why: 'All rooms can be put into pairs: 0 and 3, 1 and 4, 2 and 5. The first watchman always leads to the partner of the room they are in.' },
  ],
  hidden: [
    { name: 'No passage at all', in: { west: 2, east: 1, passages: [] }, breaks: 'A start without a way out. The first watchman is stuck at once, so the list is empty.' },
    { name: 'A single way through all rooms', in: { west: 4, east: 3, passages: [[0, 4], [1, 4], [1, 5], [2, 5], [2, 6], [3, 6]] }, breaks: 'Choosing pairs once and calling all rooms in them good. Each of the four west rooms can be the one that is left over.', catches: ['Trusts one choice of pairs', 'Takes each room with a passage'] },
    { name: 'A hall with three doors', in: { west: 1, east: 4, passages: [[0, 1], [0, 3], [0, 4]] }, breaks: 'A wing with a single room, and a room without any passage. Only the hall is a good start.', catches: ['Walks only from the west wing'] },
    { name: 'Rooms left over in the east', in: { west: 2, east: 4, passages: [[0, 2], [0, 3], [1, 3], [1, 4], [1, 5]] }, breaks: 'Looking for free rooms in one wing only. Here two rooms of the east wing have no partner, and they can change with the others.', catches: ['Walks only from the west wing'] },
    { name: 'Partners have to change', in: { west: 3, east: 3, passages: [[0, 3], [0, 4], [1, 3], [2, 4], [2, 5]] }, breaks: 'Giving each room the first free partner. Room 0 would take 3, and then room 1 has none although all six rooms can be paired.', catches: ['Never changes a partner'] },
    { name: 'Two parts of a castle', in: { west: 4, east: 3, passages: [[0, 4], [1, 4], [2, 5], [2, 6], [3, 5]] }, breaks: 'One answer for the whole castle. In one part all rooms are good, in the other only room 4.', catches: ['Never changes a partner'] },
    { name: 'A tail at a ring', in: { west: 4, east: 3, passages: [[0, 4], [0, 5], [1, 4], [1, 5], [1, 6], [2, 6], [3, 6]] }, breaks: 'Marking the rooms in between as bad too. On the walk from a free room only every second room becomes free.', catches: ['Marks the partners as well'] },
    { name: 'A chain of squares', size: 260, make: (r, n) => { const k = Math.max(1, Math.round(n / 5)), west = 2 * k + 1; return { west, east: 2 * k, passages: upTo(k).flatMap((i) => [[2 * i, west + 2 * i], [2 * i, west + 2 * i + 1], [2 * i + 1, west + 2 * i], [2 * i + 1, west + 2 * i + 1], [2 * i + 2, west + 2 * i + 1]]) } }, breaks: 'Trying all ways. In each square there are two ways round, so their number doubles fifty times.', catches: ['try-all-ways', 'Trusts one choice of pairs'] },
    { name: 'A large castle, by chance', size: 2000, make: 'random', breaks: 'Trying all ways. With more than five passages for each room there is no end of them.', catches: ['try-all-ways', 'Never changes a partner'] },
    { name: 'Few rooms in great demand', size: 7000, make: 'worst', breaks: 'Looking for the pairs again for each room. 600 rooms search in vain for a partner each time, and every search goes through the whole middle of the castle.', catches: ['try-all-ways', 'leave-out-each-room'] },
  ],
  random: (r, n) => {
    const west = n ? Math.min(700, Math.ceil(n / 5)) : r.int(1, 4), east = n ? west : r.int(1, 4)
    return { west, east, passages: different(r.list(n || r.int(0, 9), () => [r.int(0, west - 1), west + r.int(0, east - 1)])) }
  },
  worst: (n) => {
    const west = Math.max(2, Math.floor(n / 10)), core = Math.max(1, Math.floor(west / 7)), deep = Math.max(1, Math.min(core, Math.floor((n - west + core) / core)))
    return { west, east: west, passages: upTo(west).flatMap((a) => (a < core ? upTo(deep).map((j) => [a, 2 * west - 1 - ((a + j) % core)]) : [[a, 2 * west - 1 - (a % core)]])) }
  },
  approaches: [{ code: { js: `
function findMates(links, west) {
  const mate = new Int32Array(links.length).fill(-1);
  for (let start = 0; start < west; start++) {
    const came = new Int32Array(links.length).fill(-1), queue = [start];
    let end = -1;
    for (let i = 0; i < queue.length && end < 0; i++) {
      for (const b of links[queue[i]]) {
        if (came[b] >= 0) continue;
        came[b] = queue[i];
        if (mate[b] < 0) { end = b; break; }
        queue.push(mate[b]);
      }
    }
    while (end >= 0) {   // change partners on the way back
      const a = came[end], before = mate[a];
      mate[a] = end;
      mate[end] = a;
      end = before;
    }
  }
  return mate;
}

function starts(west, east, passages) {
  const links = Array.from({ length: west + east }, () => []);
  for (const [a, b] of passages) {
    links[a].push(b);
    links[b].push(a);
  }
  const mate = findMates(links, west);               //@ pairs
  const queue = [], bad = new Array(west + east).fill(false), out = [];
  mate.forEach((partner, room) => {
    if (partner < 0) { bad[room] = true; queue.push(room); }   //@ free
  });
  for (let i = 0; i < queue.length; i++) {
    const v = queue[i];                              //@ take
    for (const b of links[v]) {
      if (bad[mate[b]]) continue;
      bad[mate[b]] = true;                           //@ mark
      queue.push(mate[b]);
    }
  }
  bad.forEach((mark, room) => { if (!mark) out.push(room); });
  return out;                                        //@ end
}
` } }],
}
