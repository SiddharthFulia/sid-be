// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
function tour(passages) {
  const n = passages.length + 1, links = range(0, n).map(() => []), badge = Array(n).fill(-1), from = Array(n).fill(-1), order = [0]
  for (const [a, b, code] of passages) { links[a]?.push([b, code]); links[b]?.push([a, code]) }
  badge[0] = 0
  for (const v of order) for (const [w, code] of links[v]) if (badge[w] < 0) { badge[w] = badge[v] ^ code; from[w] = v; order.push(w) }
  return { n, links, badge, from, order }
}
export default {
  level: 'medium',
  sections: ['bits', 'hashing'],
  call: {
    name: 'pairsThatShow',
    takes: {
      passages: { type: 'int[][]', label: 'Passages: room, room, code', min: 0, max: 1048575, least: 1, upTo: 99999, most: 7 },
      x: { type: 'int', label: 'The badge should show', min: 0, max: 1048575 },
    },
    gives: 'long',
    valid({ passages }) {
      const n = passages.length + 1
      if (passages.some((p) => p.length !== 3)) return 'Each passage needs three numbers: two rooms and its code.'
      if (passages.some(([a, b]) => a >= n || b >= n)) return `With ${many(n - 1, 'passage')} there are only the rooms 0 to ${n - 1}.`
      if (tour(passages).order.length < n) return 'Somewhere the passages form a circle, or a room cannot be reached. There has to be exactly one way between any two rooms.'
      return undefined
    },
  },
  examples: [
    { in: { passages: [[1, 3, 6], [0, 1, 5], [4, 0, 3], [2, 1, 3], [5, 4, 6], [4, 6, 5]], x: 6 }, out: 6, why: '6 is 110. Between 1 and 3 and between 4 and 5 one passage is enough. From 0 to 2 it is 101 XOR 011 = 110. The other three pairs are 0 and 6, 1 and 4, 3 and 5.' },
    { in: { passages: [[0, 1, 2], [1, 2, 2], [2, 3, 0]], x: 0 }, out: 3, why: 'The badge is dark between 0 and 2, because the same lamp goes on and off again. The passage between 2 and 3 switches nothing, so 2 and 3 fit, and 0 and 3 as well.' },
    { in: { passages: [[1, 0, 4]], x: 3 }, out: 0, why: 'There is only one pair, and for it the badge shows 4.' },
  ],
  hidden: [
    { name: 'Two rooms', in: { passages: [[0, 1, 5]], x: 5 }, breaks: 'Counting the pair from both of its ends. There are only two rooms, so the answer can be 1 at most.', catches: ['Counts every pair from both ends'] },
    { name: 'The dark badge', in: { passages: [[2, 0, 1], [1, 2, 3]], x: 0 }, breaks: 'Pairing a room with itself. Somebody who stays has a dark badge, but that is no pair of rooms, and the answer is 0.', catches: ['Pairs a room with itself when x is 0'] },
    { name: 'On and off again', in: { passages: [[0, 1, 9], [1, 2, 9]], x: 0 }, breaks: 'Adding the codes instead of switching. 9 and 9 make 18 when added, but the same lamps go on and off again.', catches: ['Adds the codes up'] },
    { name: 'No passage alone fits', in: { passages: [[1, 0, 2], [1, 2, 4], [1, 3, 7]], x: 6 }, breaks: 'Comparing `x` with the codes of single passages. No code is 6, but from 0 over 1 to 2 the lamps of 2 and of 4 are on together.' },
    { name: 'The way never comes near room 0', in: { passages: [[0, 1, 8], [1, 2, 16], [2, 3, 1], [2, 4, 2]], x: 3 }, breaks: 'Counting only ways that lead away from room 0. The only pair is 3 and 4, and its way turns back in room 2.', catches: ['Counts only the ways away from room 0', 'Counts only the ways that begin in room 0'] },
    { name: 'The far room stands first', in: { passages: [[3, 2, 1], [2, 1, 2], [1, 0, 4]], x: 7 }, breaks: 'Reading a passage only from its first room to its second. From room 0 nothing is in reach then.', catches: ['Takes each passage in one direction only'] },
    { name: 'All 20 lamps', in: { passages: [[0, 1, 1048575], [1, 2, 1048574], [2, 3, 1]], x: 1048575 }, breaks: 'A table that is one place too short for the largest code, or 1048575 that is taken for an edge nobody reaches.' },
    { name: 'A middle size, few different codes', size: 1500, make: (r, n) => ({ passages: range(1, n).map((i) => [r.int(Math.max(0, i - 4), i - 1), i, r.int(0, 7)]), x: 5 }), breaks: 'Mistakes that need many equal notes. About 190 rooms share each of the eight patterns.', catches: ['Counts only the ways away from room 0', 'Adds the codes up'] },
    { name: 'Largest size, nothing is switched', size: 100000, make: (r, n) => ({ passages: range(1, n).map((i) => [i, i - 1, 0]), x: 0 }), want: ({ passages: { length: n } }) => (n * (n + 1)) / 2, breaks: 'A count that is kept in 32 bits. All 4,999,950,000 pairs fit here. And a recursion would go 100,000 rooms deep.', catches: ['walk-from-every-room', 'Pairs a room with itself when x is 0'] },
    { name: 'Largest size, one hall with many doors', size: 100000, make: (r, n) => ({ passages: range(1, n).map((i) => [0, i, i % 2 ? 1 : 3]), x: 2 }), want: ({ passages: { length: n } }) => (n >> 1) * (n - (n >> 1)), breaks: 'Comparing all rooms that hang on the same room with each other. Room 0 has 99,999 neighbours.', catches: ['walk-from-every-room', 'Counts only the ways that begin in room 0'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Any way that needs more than one look for each room, now with codes of all sizes.', catches: ['walk-from-every-room'] },
  ],
  random(r, n = r.int(2, 8)) {
    const small = n <= 8, most = small ? 7 : 1048575, near = r.chance(0.5), names = r.shuffle(range(0, n))
    return { passages: r.shuffle(range(1, n).map((i) => { const ends = [names[r.int(near ? Math.max(0, i - 2) : 0, i - 1)], names[i]]; return [...(r.chance(0.5) ? ends : ends.reverse()), r.int(0, most)] })), x: r.int(0, most) }
  },
  worst: (n) => ({ passages: range(0, n).map((i) => [i, i + 1, i % 64]), x: 9 }),
  approaches: [{ code: { js: `
function pairsThatShow(passages, x) {
  const links = Array.from({ length: passages.length + 1 }, () => []);
  for (const [a, b, code] of passages) {
    links[a].push([b, code]);
    links[b].push([a, code]);
  }
  const badge = links.map(() => -1), rooms = [0];
  badge[0] = 0;                                      //@ begin
  for (const room of rooms) {
    for (const [other, code] of links[room]) {
      if (badge[other] >= 0) continue;
      badge[other] = badge[room] ^ code;             //@ note
      rooms.push(other);
    }
  }
  const seen = new Map();
  let pairs = 0;
  for (const room of rooms) {
    pairs += seen.get(badge[room] ^ x) ?? 0;         //@ look
    seen.set(badge[room], (seen.get(badge[room]) ?? 0) + 1);   //@ put
  }
  return pairs;                                      //@ end
}
` } }],
}
