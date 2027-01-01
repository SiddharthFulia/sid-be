// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['greedy', 'sliding-window'],
  call: {
    name: 'mostWalls',
    takes: {
      walls: { type: 'int[]', label: 'Heights of the walls', min: 1, max: 1000000000, least: 1, upTo: 50000, most: 7 },
      ropes: { type: 'int[]', label: 'Lengths of the ropes', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 7 },
      pieces: { type: 'int', label: 'Spare pieces', min: 0, max: 50000, most: 7 },
      extra: { type: 'int', label: 'Length of a piece', min: 0, max: 1000000000, most: 1000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { walls: [16, 14, 12, 6, 20], ropes: [15, 10, 9, 13, 4], pieces: 2, extra: 5 }, out: 4, why: 'Rope 9 takes the wall with 6, rope 13 the one with 12. With a piece rope 10 gets to 15 and takes 14, and rope 15 gets to 20 and takes 16. For a fifth wall rope 4 would need a piece too.' },
    { in: { walls: [8, 3, 12, 8], ropes: [7, 3, 7], pieces: 1, extra: 2 }, out: 2, why: 'Rope 3 takes the wall with 3, and one of the others gets to 9 with the piece and takes an 8. There is no second piece.' },
    { in: { walls: [30, 40], ropes: [10, 20, 25], pieces: 3, extra: 4 }, out: 0, why: 'Even the longest rope only gets to 29 with a piece.' },
  ],
  hidden: [
    { name: 'Just long enough', in: { walls: [7], ropes: [7], pieces: 0, extra: 0 }, breaks: 'Asking for a rope that is longer than the wall is high. The same length is enough.' },
    { name: 'A piece that just reaches', in: { walls: [12], ropes: [5], pieces: 1, extra: 7 }, breaks: 'Leaving out the pieces. 5 + 7 is exactly 12.', catches: ['Leaves out the pieces'] },
    { name: 'No pieces at all', in: { walls: [4, 9, 1, 9], ropes: [3, 8, 9, 1], pieces: 0, extra: 50 }, breaks: 'Using a piece that is not there. With pieces all four walls are possible, without them only three.', catches: ['Gives everybody a piece'] },
    { name: 'The longest ropes need no piece', in: { walls: [10, 10, 10], ropes: [6, 11, 12], pieces: 1, extra: 4 }, breaks: 'Giving the piece to the longest rope. That one is long enough, and the one with 6 needs it.', catches: ['Gives the pieces to the longest ropes'] },
    { name: 'The shortest rope is hopeless', in: { walls: [10, 10, 10], ropes: [1, 7, 12], pieces: 1, extra: 4 }, breaks: 'Giving the piece to the shortest rope. It does not reach any wall even then.', catches: ['Gives the pieces to the shortest ropes'] },
    { name: 'One piece at the right place', in: { walls: [9, 5, 20, 14, 2], ropes: [2, 3, 15, 4, 6], pieces: 1, extra: 5 }, breaks: 'Giving a piece away as soon as somebody cannot go on without it. It is missing later.', catches: ['Goes once through all climbers'] },
    { name: 'Three pieces for the high walls', in: { walls: [14, 9, 14, 13, 14], ropes: [7, 13, 9, 6, 4], pieces: 3, extra: 7 }, breaks: 'Using a piece for the lowest wall. Rope 9 reaches that one without help, and then three pieces are enough.', catches: ['Takes the lowest wall with a piece'] },
    { name: 'More climbers than walls', in: { walls: [8], ropes: [1, 2, 3, 4, 5, 6], pieces: 2, extra: 2 }, breaks: 'Beginning with the shortest rope of all. For one wall only the longest rope counts.' },
    { name: 'More walls than climbers', in: { walls: [5, 6, 7, 8, 9, 30], ropes: [4, 4], pieces: 7, extra: 2 }, breaks: 'Searching up to the number of walls. Two climbers cannot climb more than two.' },
    { name: 'A hundred of each', size: 100, make: (r, n) => ({ walls: r.ints(n, 20, 120), ropes: r.ints(n, 0, 100), pieces: n >> 2, extra: 30 }), breaks: 'Pairing by size alone. Who gets a piece decides how many walls are left for the others.', catches: ['Gives the pieces to the longest ropes', 'Goes once through all climbers', 'Takes the lowest wall with a piece'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Looking through all walls for every climber, for each guess.', catches: ['look-through-all', 'Leaves out the pieces'] },
    { name: 'Largest size, a piece for everybody', size: 50000, make: (r, n) => ({ walls: [...r.ints(n - 1, 500000000, 1000000000), 1000000000], ropes: [...r.ints(n - 1, 0, 500000000), 1000000000], pieces: n, extra: 500000000 }), breaks: 'Taking the longest rope again and again from the front of a long list. Almost everybody needs a piece here.', catches: ['look-through-all', 'Leaves out the pieces'] },
    { name: 'Largest size, every wall', size: 50000, make: (r, n) => { const walls = r.ints(n, 300, 1000000000); return { walls, ropes: r.shuffle(walls.map((w, i) => (i % 3 ? w : w - 300))), pieces: n, extra: 300 } }, want: ({ walls }) => walls.length, breaks: 'A queue that is searched from one end to the other. All 50,000 walls are possible, and the last guess has to go through them all.', catches: ['look-through-all'] },
    { name: 'Largest numbers', size: 50000, make: (r, n) => ({ walls: Array(n).fill(1000000000), ropes: range(0, n).map((i) => (i < 5 ? 1000000000 : i < n >> 1 ? 0 : 1)), pieces: n, extra: 1000000000 }), want: ({ walls }) => walls.length, breaks: 'A sum that gets too large. A billion for the rope and a billion for the piece make two billion.', catches: ['look-through-all', 'Leaves out the pieces'] },
  ],
  random(r, n) {
    if (n > 8) return { walls: r.ints(n, 100000000, 1000000000), ropes: r.ints(n, 0, 900000000), pieces: n >> 2, extra: 200000000 }
    const top = r.pick([8, 20])
    return { walls: r.ints(n ?? r.int(1, 7), 1, top), ropes: r.ints(n ?? r.int(1, 7), 0, top - 2), pieces: r.int(0, 3), extra: r.int(0, 7) }
  },
  approaches: [{ code: { js: `
function mostWalls(walls, ropes, pieces, extra) {
  walls = [...walls].sort((a, b) => a - b);              //@ sort
  ropes = [...ropes].sort((a, b) => a - b);              //@ sort
  let lo = 0, hi = Math.min(walls.length, ropes.length);   //@ sort
  while (lo < hi) {
    const m = Math.floor((lo + hi + 1) / 2);             //@ guess
    if (possible(walls, ropes, pieces, extra, m)) lo = m;   //@ up
    else hi = m - 1;                                     //@ down
  }
  return lo;                                             //@ done
}

function possible(walls, ropes, pieces, extra, m) {
  const reach = [];
  let front = 0, w = 0;
  for (let r = ropes.length - m; r < ropes.length; r++) {
    while (w < m && walls[w] <= ropes[r] + extra) {
      reach.push(walls[w++]);                            //@ join
    }
    if (front === reach.length) return false;            //@ none
    if (reach[front] <= ropes[r]) {
      front++;                                           //@ lowest
    } else if (pieces > 0) {
      pieces--;                                          //@ piece
      reach.pop();                                       //@ piece
    } else {
      return false;                                      //@ empty
    }
  }
  return true;
}
` } }],
}
