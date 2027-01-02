// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'very hard',
  sections: ['sliding-window', 'offline-methods'],
  call: {
    name: 'fewestRepetitions',
    takes: {
      painters: { type: 'int[]', label: 'Painters', min: 1, max: 30000, least: 1, upTo: 30000, most: 8 },
      rooms: { type: 'int', label: 'Rooms', min: 1, max: 10, most: 4 },
    },
    gives: 'int',
    valid: ({ painters, rooms }) => (rooms > painters.length ? 'There must be a picture for each room.' : undefined),
  },
  examples: [
    { in: { painters: [5, 5, 2, 2, 4, 5, 5, 2], rooms: 3 }, out: 1, why: 'The rooms take 5 5 2, then 2 4 5 and then 5 2. Only the first one has a repetition, of painter 5. To have none at all, four rooms would be needed.' },
    { in: { painters: [4, 4, 4, 4, 4], rooms: 2 }, out: 4, why: 'Three pictures in one room make 3 pairs, two in the other make 1.' },
    { in: { painters: [6, 2, 6, 2], rooms: 1 }, out: 2, why: 'With a single room there is nothing to choose. Both painters come twice.' },
  ],
  hidden: [
    { name: 'One picture', in: { painters: [5], rooms: 1 }, breaks: 'A table that needs two pictures or two rooms.' },
    { name: 'A room for each picture', in: { painters: [2, 2, 2, 2], rooms: 4 }, breaks: 'Walls that stand one place too far, or a room that stays empty.' },
    { name: 'Always the same painter', in: { painters: [8, 8, 8, 8, 8, 8, 8], rooms: 3 }, breaks: 'Counting how often a painter comes again. Three pictures in a room are 3 pairs and not 2.', catches: ['Counts repeats, not pairs'] },
    { name: 'A short peak in the middle', in: { painters: [1, 2, 7, 7, 7, 3, 4, 5], rooms: 3 }, breaks: 'Rooms of equal size. Two walls inside the three sevens take away every repetition.', catches: ['Makes all rooms equally long'] },
    { name: 'Twins at the front', in: { painters: [9, 9, 4, 6, 4, 6, 4, 6], rooms: 2 }, breaks: 'Putting a wall where the first repetition comes. Behind it painters 4 and 6 come three times each.', catches: ['Puts a wall at the first repetition'] },
    { name: 'The first wall is not the best one', in: { painters: [4, 4, 4, 1, 4, 2, 2, 4], rooms: 3 }, breaks: 'Choosing the best single wall and leaving it there for good. With two walls both stand elsewhere.', catches: ['Cuts one room after the other'] },
    { name: 'One wall for many ends', in: { painters: [6, 2, 6, 2, 2, 9], rooms: 2 }, breaks: 'Halving the places for the wall without the one just found. It can be the best one on both sides.', catches: ['Uses each wall for one side only'] },
    { name: '400 pictures', size: 400, make: (r, n) => ({ painters: r.ints(n, 1, 12), rooms: Math.min(7, n) }), breaks: 'A window that is not moved back when the search goes on in the other half.', catches: ['Uses each wall for one side only', 'Cuts one room after the other'] },
    { name: '1,200 pictures, painters in turns', size: 1200, make: (r, n) => ({ painters: Array.from({ length: n }, (_, i) => 1 + ((i >> 5) % 4) * 3 + r.int(0, 3)), rooms: Math.min(10, n) }), breaks: 'Rooms of equal size. The painters come in blocks, and the best walls stand between them.', catches: ['Makes all rooms equally long'] },
    { name: 'Most pictures, 50 painters', size: 30000, make: 'worst', breaks: 'Trying every beginning for every end. In each of 10 rooms that makes 450 million steps.', catches: ['try-every-wall'] },
    { name: 'Most pictures, one painter', size: 30000, make: (r, n) => ({ painters: Array(n).fill(30000), rooms: Math.min(10, n) }), breaks: 'Counting again and again what is in a room. Each room has millions of pairs here.', catches: ['try-every-wall', 'Counts repeats, not pairs'] },
    { name: 'Most pictures, hardly two alike', size: 30000, make: (r, n) => ({ painters: r.ints(n, 1, 30000), rooms: Math.min(10, n) }), breaks: 'Hoping that the search can stop at the first repetition. The rooms are thousands of pictures long here.', catches: ['try-every-wall'] },
    { name: 'The largest answer', size: 30000, make: (r, n) => ({ painters: Array(n).fill(7), rooms: 1 }), breaks: 'A start value for the smallest sum that is too small. 449,985,000 repetitions have to fit below it.', catches: ['Counts repeats, not pairs'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ painters: r.ints(n, 1, r.int(1, 4)), rooms: r.int(1, Math.min(4, n)) }),
  worst: (n) => { let x = 12345; return { painters: Array.from({ length: n }, () => { x = (x * 1103 + 12347) % 1000003; return 1 + (x % 50) }), rooms: Math.min(10, n) } },
  approaches: [{ code: { js: `
function fewestRepetitions(painters, rooms) {
  const n = painters.length;
  const count = new Int32Array(painters.reduce((a, b) => Math.max(a, b), 0) + 1);
  let left = 0, right = n, pairs = 0;
  let before = new Int32Array(n + 1), best = new Int32Array(n + 1);

  const add = (i) => { pairs += count[painters[i]]++; };
  const drop = (i) => { pairs -= --count[painters[i]]; };
  function solve(low, high, first, last) {
    if (low > high) return;
    const mid = (low + high) >> 1;
    while (right < mid) add(right++);
    while (left > first) add(--left);
    while (right > mid) drop(--right);
    while (left < first) drop(left++);
    let least = before[left] + pairs, pick = left;
    while (left < Math.min(last, mid - 1)) {
      drop(left++);
      if (before[left] + pairs < least) {
        least = before[left] + pairs;
        pick = left;
      }
    }
    best[mid] = least;                             //@ found
    solve(low, mid - 1, first, pick);
    solve(mid + 1, high, pick, last);
  }

  for (let i = 0; i < n; i++) {
    add(i);
    best[i + 1] = pairs;                           //@ one
  }
  for (let room = 2; room <= rooms; room++) {
    [before, best] = [best, before];
    solve(room, n, room - 1, n - 1);
  }
  return best[n];                                  //@ end
}
` } }],
}
