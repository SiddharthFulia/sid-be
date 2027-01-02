// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`.replaceAll('-', '−')
function spread(r, n, w, h = w) {
  const seen = new Set(), out = []
  while (out.length < n) { const x = r.int(-w, w), y = r.int(-h, h), k = x * 4001 + y; if (!seen.has(k)) { seen.add(k); out.push([x, y]) } }
  return out
}
export default {
  level: 'medium',
  sections: ['hashing'],
  call: {
    name: 'countFrames',
    takes: { holes: { type: 'int[][]', label: 'Holes in the wall', min: -1000, max: 1000, least: 1, upTo: 1000, wide: 2, most: 7 } },
    gives: 'int',
    valid({ holes }) {
      if (holes.some((h) => h.length !== 2)) return 'Every hole needs exactly two numbers, x and y.'
      if (new Set(holes.map(([x, y]) => x * 4001 + y)).size < holes.length) return 'The same hole is given twice.'
    },
  },
  examples: [
    { in: { holes: [[4, 3], [0, 2], [7, 1], [3, 0], [1, 5]] }, out: 2, why: 'One frame has the corners (0, 2), (3, 0), (7, 1) and (4, 3). The other one has (0, 2), (3, 0), (4, 3) and (1, 5). Both have a bar from (0, 2) to (3, 0). The way from (0, 2) to (4, 3) is a bar of the first one and a diagonal of the second.' },
    { in: { holes: [[1, 1], [7, 4], [3, 2], [5, 3]] }, out: 0, why: 'The two outer holes have the same middle as the two inner ones. But all four are on one line.' },
    { in: { holes: [[0, 0], [1, 3], [2, 1], [3, 4], [4, 2], [5, 5]] }, out: 5, why: 'Two slanted rows with three holes each. Take two neighbours from each row, which can be done in 2 · 2 = 4 ways, or the two ends of both rows.' },
  ],
  hidden: [
    { name: 'One hole', in: { holes: [[5, -5]] }, breaks: 'Code that expects at least one pair.' },
    { name: 'Nearly in a row', in: { holes: [[1000, 167], [-999, -166], [994, 166], [-993, -165]] }, breaks: 'Comparing slopes as decimal numbers with few places. Those of the two diagonals differ only in the seventh place, and still it is a frame.' },
    { name: 'Four in a level row', in: { holes: [[9, 2], [0, 2], [1, 2], [8, 2]] }, breaks: 'Comparing middles or sides only. Both fit here, and still it is no frame.', catches: ['Counts four holes in a row'] },
    { name: 'Five above each other', in: { holes: [[3, 8], [3, -4], [3, 2], [3, -1], [3, 5]] }, breaks: 'The same for an upright row, where a slope cannot be calculated.', catches: ['Counts four holes in a row'] },
    { name: 'A square on its tip', in: { holes: [[0, -3], [3, 1], [-1, 4], [-4, 0]] }, breaks: 'Looking for level and upright sides only.', catches: ['Only counts upright rectangles', 'Counts each frame for both pairs of sides'] },
    { name: 'Nearly the same middle', in: { holes: [[0, 0], [1, 0], [3, 2], [1, 3]] }, breaks: 'Rounding. The middles are (1.5, 1) and (1, 1.5), and without the halves both become (1, 1).', catches: ['Rounds the middles to whole numbers'] },
    { name: 'Two sides parallel, two not', in: { holes: [[0, 0], [8, 0], [6, 3], [2, 3]] }, breaks: 'Checking only one pair of sides.' },
    { name: 'The corners in a strange order', in: { holes: [[6, 7], [0, 0], [5, 2], [1, 5]] }, breaks: 'Taking the way from the first hole to the second as it comes. One side is then noted upwards and the other one downwards.', catches: ['Takes there and back for two ways'] },
    { name: 'Far apart', in: { holes: [[0, 700], [0, 800], [1, 300], [0, 200]] }, breaks: 'A key such as 1,000 · x + y. The sums (0, 1500) and (1, 500) both become 1,500.', catches: ['Mixes up two middles in one number'] },
    { name: 'On both sides of 0', in: { holes: [[-3, 400], [2, 300], [-1, -600], [1, 300]] }, breaks: 'The same key with negative sums. (−1, 700) and (0, −300) both become −300.', catches: ['Mixes up two middles in one number'] },
    { name: 'The corners of the wall', in: { holes: [[-1000, -1000], [1000, 1000], [-1000, 1000], [1000, -1000], [0, 0]] }, breaks: 'A table that is too small for the largest sums. The hole in the centre belongs to no frame.' },
    { name: 'Sixty holes close together', size: 60, make: (r, n) => ({ holes: spread(r, n, Math.max(5, Math.ceil(Math.sqrt(n) * 0.7))) }), breaks: 'Many frames that share corners, sides and middles, and many holes in a row.', catches: ['Counts four holes in a row', 'Only counts upright rectangles', 'Only counts frames with right angles'] },
    { name: 'Largest size, all over the wall', size: 1000, make: (r, n) => ({ holes: spread(r, n, 1000) }), breaks: 'Trying all sets of three. Nearly every pair has a middle of its own here.', catches: ['three-corners'] },
    { name: 'Largest size, a full board', size: 1000, make: (r, n) => { const w = Math.max(2, Math.round(Math.sqrt(n * 1.6))); return { holes: r.shuffle(range(0, n).map((i) => [(i % w) - 20, Math.floor(i / w) * 3 - 30])) } }, breaks: 'Listing the frames instead of counting them. There are more than 50 million.', catches: ['three-corners', 'Counts four holes in a row'] },
    { name: 'Largest size, a single row', size: 1000, make: (r, n) => ({ holes: r.shuffle(range(0, n).map((i) => [i - 500, 2 * i - 999])) }), breaks: 'Forgetting rows where it costs most. Many millions of pairs fit, and none of them is a frame.', catches: ['three-corners', 'Counts four holes in a row'] },
  ],
  random(r, n) {
    if (n) return { holes: spread(r, n, Math.max(6, Math.min(1000, n))) }
    return { holes: spread(r, r.int(3, 7), 3, 2) }
  },
  worst: (n) => ({ holes: range(0, n).map((i) => [((i * 733) % 2001) - 1000, ((i * i * 7 + i) % 2001) - 1000]) }),
  approaches: [{ code: { js: `
function countFrames(holes) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  holes = [...holes].sort((a, b) => a[0] - b[0] || a[1] - b[1]);                   //@ sort
  const middles = new Map();
  for (let i = 0; i < holes.length; i++) {
    const [x, y] = holes[i];
    for (let j = i + 1; j < holes.length; j++) {
      const [u, v] = holes[j], g = gcd(u - x, v - y), sum = (x + u) * 10000 + y + v;
      if (!middles.has(sum)) middles.set(sum, []);
      middles.get(sum).push(((u - x) / g) * 10000 + (v - y) / g);                  //@ note
    }
  }
  let found = 0;
  for (const ways of middles.values()) {
    if (ways.length < 2) continue;
    const seen = new Map();
    ways.forEach((way, i) => {
      const same = seen.get(way) ?? 0;
      found += i - same;                 // partners with another direction
      seen.set(way, same + 1);                               //@ group
    });
  }
  return found;                                              //@ done
}
` } }],
}
