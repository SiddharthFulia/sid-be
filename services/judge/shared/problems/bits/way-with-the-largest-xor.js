// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const TOP = 1000000000
const maze = (r, n, m, number) => r.shuffle([...range(1, n).map((i) => [r.int(0, i - 1), i, number()]), ...range(0, m - n + 1).map(() => [r.int(0, n - 1), r.int(0, n - 1), number()])])
export default {
  level: 'very hard',
  sections: ['graph-search', 'tree-techniques'],
  call: {
    name: 'bestCard',
    takes: {
      rooms: { type: 'int', label: 'Rooms', min: 1, max: 50000 },
      corridors: { type: 'int[][]', label: 'Corridors: room, room, number', min: 0, max: TOP, least: 1, upTo: 100000, most: 8 },
    },
    gives: 'int',
    valid: ({ rooms, corridors }) => {
      if (rooms > 6 && rooms < 20 && corridors.length <= 8) return 'The picture has room for six rooms.'
      for (const c of corridors) {
        if (c.length !== 3) return 'A corridor has three numbers: two rooms and its own number.'
        if (c[0] >= rooms || c[1] >= rooms) return `The rooms go from 0 to ${rooms - 1}.`
      }
    },
  },
  examples: [
    { in: { rooms: 6, corridors: [[0, 1, 4], [1, 5, 13], [0, 2, 7], [2, 3, 1], [3, 0, 10], [1, 4, 2], [4, 5, 5]] }, out: 15, why: 'Go round by 2 and 3 first, which leaves 12 in room 0. Then by 1 and 4 to room 5: 8, 10, 15. All four digits are ones, so nothing larger is possible.' },
    { in: { rooms: 4, corridors: [[0, 1, 5], [2, 3, 6], [2, 3, 1]] }, out: -1, why: 'Room 3 can only be reached from room 2, and no corridor leads there from room 0 or 1.' },
    { in: { rooms: 4, corridors: [[0, 3, 2], [0, 3, 5], [1, 2, 4], [1, 2, 8]] }, out: 5, why: 'One corridor leaves 2, the other one 5. To use both, you would have to come back: 2, then 7 in room 0, and 5 or 2 again at the exit.' },
  ],
  hidden: [
    { name: 'Start and exit are one', in: { rooms: 1, corridors: [[0, 0, 5]] }, breaks: 'Leaving at once with 0, because the exit is right here. The corridor leads back into the same room and puts 5 on the card.' },
    { name: 'The exit is cut off', in: { rooms: 3, corridors: [[0, 1, 7], [0, 1, 2]] }, breaks: 'Returning the largest number on the card although no way leads to room 2.', catches: ['Does not notice that the exit is cut off'] },
    { name: 'A circle on the other side', in: { rooms: 4, corridors: [[0, 3, 0], [1, 2, 6], [1, 2, 8]] }, breaks: 'Using all circles of the labyrinth. Rooms 1 and 2 have one, but nobody who starts in room 0 gets there. So 0 is the best.', catches: ['Counts circles that nobody can reach'] },
    { name: 'Three corridors side by side', in: { rooms: 2, corridors: [[0, 1, 1], [0, 1, 9], [0, 1, 3]] }, breaks: 'Skipping each corridor that leads to the room you came from. Here you go by the first, back by the second and on by the third.', catches: ['Overlooks a second corridor between two rooms', 'Goes round one circle at most'] },
    { name: 'A circle far from the way', in: { rooms: 6, corridors: [[0, 5, 3], [0, 1, 9], [1, 2, 6], [2, 3, 1], [3, 4, 2], [4, 2, 11]] }, breaks: 'Leaving out circles that do not touch the way to the exit. The corridors to this one are used twice and cancel out.', catches: ['Leaves out circles that do not touch the way'] },
    { name: 'Each alone makes it worse', in: { rooms: 2, corridors: [[0, 1, 18], [0, 0, 24], [1, 1, 17]] }, breaks: 'Trying the circles one after the other. Joined to 18, each of them gives less, but both together give 27.', catches: ['Goes round one circle at most', 'Tries each circle once, the largest first', 'Chooses the circles without the way'] },
    { name: 'The good circle lies behind the exit', in: { rooms: 4, corridors: [[0, 3, 6], [3, 1, 2], [1, 2, 4], [2, 2, 9]] }, breaks: 'Stopping at the exit. You may pass it, go on to room 2 and through the corridor there, and then come back.', catches: ['Leaves out circles that do not touch the way'] },
    { name: 'More than any corridor', in: { rooms: 2, corridors: [[0, 1, 1000000000], [0, 0, 73741823]] }, breaks: 'Believing that the answer cannot be above 1,000,000,000. These two have no digit in common and make 1,073,741,823.' },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Remembering every number the card can show in every room. With 30 places there are a billion for each.', catches: ['every-card'] },
    { name: 'Largest size, one long line', size: 50000, make: (r, n) => ({ rooms: n, corridors: [...range(1, n).map((i) => [i - 1, i, r.int(0, TOP)]), ...range(0, n).map((i) => [n - 1 - (i % 7), i, r.int(0, TOP)])] }), breaks: 'A walk in depth with a function that calls itself. Here it would go 50,000 rooms deep.', catches: ['every-card'] },
    { name: 'Largest size, only thirty matter', size: 50000, make: (r, n) => {
      const own = range(0, n).map(() => r.int(0, TOP)), corridors = maze(r, n, 2 * n, () => 0).map(([a, b]) => [a, b, own[a] ^ own[b]])
      return { rooms: n, corridors: corridors.map(([a, b, x]) => [a, b, x > TOP ? 0 : x]).concat(range(0, 30).map((k) => [n - 1 - k, n - 1 - k, 2 ** k])).slice(30) }
    }, breaks: 'Keeping circles that are made of others. Nearly all of 50,000 circles add nothing new, and comparing each with all kept ones would take far too long.', catches: ['every-card'] },
    { name: 'Largest size, two numbers only', size: 50000, make: (r, n) => ({ rooms: n, corridors: maze(r, n, 2 * n, () => r.pick([0, 699050])) }), want: () => 699050, breaks: 'Going to each room only once. Most rooms can be reached with both numbers on the card.' },
    { name: 'Largest size, two by two', size: 50000, make: (r, n) => ({ rooms: n, corridors: range(0, 2 * (n - 1)).map((i) => [0, 1 + (i % (n - 1)), r.int(0, TOP)]) }), breaks: 'Overlooking the second corridor to a room. All circles are made of two corridors with the same ends.', catches: ['every-card', 'Overlooks a second corridor between two rooms'] },
    { name: 'Largest size, an island', size: 50000, make: (r, n) => { const half = Math.floor(n / 2), near = maze(r, half, n, () => r.int(0, 1000)), swap = (x) => (x === half - 1 ? n - 1 : x), far = maze(r, n - half, n, () => r.int(0, TOP)).map(([a, b, x]) => [a + half - 1, b + half - 1, x]); return { rooms: n, corridors: [...near.map(([a, b, x]) => [swap(a), swap(b), x]), ...far] } }, breaks: 'Joining circles of a part without any connection to the start. Here all large numbers lie on that island.', catches: ['every-card', 'Counts circles that nobody can reach'] },
    { name: 'Largest size, no way out', size: 50000, make: (r, n) => ({ rooms: n, corridors: [...maze(r, n - 1, 2 * n - 1, () => r.int(0, TOP)), [n - 1, n - 1, TOP]] }), want: () => -1, breaks: 'Forgetting to ask whether the exit was ever entered, after all that work with the circles.', catches: ['every-card', 'Does not notice that the exit is cut off'] },
  ],
  random: (r, n) => {
    if (n) return { rooms: n, corridors: maze(r, n, 2 * n, () => r.int(0, TOP)) }
    // Few corridors with the same ends, so that their numbers find room in the picture
    const rooms = r.int(2, 6), top = r.pick([3, 7]), pairs = r.shuffle(range(0, rooms).flatMap((a) => range(0, a).map((b) => [b, a])))
    const tree = r.chance(0.8) ? range(1, rooms).map((i) => [r.int(0, i - 1), i]) : [], more = pairs.filter(([a, b]) => !tree.some(([p, q]) => p === a && q === b)).slice(0, r.int(1, 7 - tree.length))
    const odd = r.chance(0.3) ? [[r.int(0, rooms - 1)]].map(([a]) => [a, a]) : r.chance(0.3) ? [pairs[0]] : []
    return { rooms, corridors: r.shuffle([...tree, ...more, ...odd].map(([a, b]) => [a, b, r.int(0, top)])) }
  },
  approaches: [{ code: { js: `
function bestCard(rooms, corridors) {
  const above = Array.from({ length: rooms }, (_, i) => i);   //@ begin
  const size = new Array(rooms).fill(1), step = new Array(rooms).fill(0);
  const climb = (room) => {
    let card = 0;
    while (above[room] !== room) {
      card ^= step[room];
      room = above[room];
    }
    return [room, card];
  };
  const circles = [];
  for (const [a, b, number] of corridors) {
    let [[top, x], [other, y]] = [climb(a), climb(b)];
    const circle = x ^ number ^ y;             //@ climb
    if (top === other) {
      if (circle > 0) circles.push([a, circle]);   //@ circle
      continue;
    }
    if (size[top] < size[other]) [top, other] = [other, top];
    above[other] = top;                        //@ join
    step[other] = circle;                      //@ join
    size[top] += size[other];
  }
  const [[top, x], [other, y]] = [climb(0), climb(rooms - 1)];
  if (top !== other) return -1;                //@ cut
  const base = [];
  for (let [room, circle] of circles) {
    if (climb(room)[0] !== top) continue;
    for (const kept of base) circle = Math.min(circle, circle ^ kept);
    if (circle > 0) base.push(circle);
  }
  let best = x ^ y;                            //@ way
  for (const circle of base.sort((a, b) => b - a)) {
    best = Math.max(best, best ^ circle);      //@ better
  }
  return best;                                 //@ end
}
` } }],
}
