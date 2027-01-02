// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (x, y) => `(${x}, ${y})`.replaceAll('-', '−')
export default {
  level: 'very hard',
  sections: ['search-trees', 'sorting'],
  time: 2000,
  call: {
    name: 'anyTwoMeet',
    takes: { pipes: { type: 'int[][]', label: 'Pipes', min: -10000000, max: 10000000, least: 1, upTo: 60000, wide: 4, most: 4 } },
    gives: 'bool',
    valid({ pipes }) {
      if (pipes.some((s) => s.length !== 4)) return 'Every pipe needs four numbers: x1, y1, x2, y2.'
      if (pipes.some((s) => s[0] === s[2] && s[1] === s[3])) return 'Every pipe needs two different ends.'
    },
  },
  examples: [
    { in: { pipes: [[3, 4, 1, 4], [0, 1, 9, 5], [1, 8, 6, 9], [2, 6, 8, 2]] }, out: true, why: 'The second and the fourth pipe cross. The first one lies between them for a while, but ends before that.' },
    { in: { pipes: [[1, 1, 4, 3], [7, 1, 4, 3], [0, 4, 8, 5]] }, out: true, why: 'The first two meet in (4, 3), where both of them end.' },
    { in: { pipes: [[0, 0, 4, 2], [6, 3, 8, 4], [1, 5, 3, 2], [5, 5, 5, 3]] }, out: false, why: 'The first two lie on the same line, but with a gap. The other two come close and touch nothing.' },
  ],
  hidden: [
    { name: 'A single pipe', in: { pipes: [[3, -2, -5, 4]] }, breaks: 'Asking for neighbours that do not exist. One pipe alone cannot meet another.' },
    { name: 'Far apart, but heading for each other', in: { pipes: [[0, 0, 3, 1], [6, 7, 8, 3]] }, breaks: 'Looking at the lines on which the pipes lie. These lines cross, the pipes end long before.', catches: ['Takes lines instead of pipes'] },
    { name: 'One line, and a gap', in: { pipes: [[9, 6, 6, 4], [0, 0, 3, 2], [1, 5, 2, 8]] }, breaks: 'A test with sides only. For two pipes on one line all four products are 0, whether they overlap or not.', catches: ['Forgets that pipes on one line can have a gap'] },
    { name: 'One line, and no gap', in: { pipes: [[0, 1, 6, 4], [8, 5, 4, 3]] }, breaks: 'Counting real crossings only. The two lie on top of each other from (4, 3) to (6, 4).', catches: ['Counts only real crossings'] },
    { name: 'One ends where the next begins', in: { pipes: [[-4, 1, -1, 3], [5, 2, -1, 3], [-3, 6, 4, 7]] }, breaks: 'Taking a pipe from the line before the next one comes in at the same place. Then the two never see each other.', catches: ['Lets pipes end before others begin', 'Counts only real crossings'] },
    { name: 'Upright pipes', in: { pipes: [[2, 5, 2, 1], [2, 6, 2, 9], [5, 0, 5, 9], [3, 7, 4, 4]] }, breaks: 'Working with slopes, which are a division by 0 here. The two at x = 2 have a gap of one metre.', catches: ['Takes lines instead of pipes', 'Forgets that pipes on one line can have a gap'] },
    { name: 'An upright pipe is hit', in: { pipes: [[3, 8, 3, 0], [1, 1, 2, 7], [3, 4, 8, 6]] }, breaks: 'Sorting by x only. All of the upright pipe lies at one x, and another one begins in the middle of it.', catches: ['Counts only real crossings'] },
    { name: 'One in between that ends', in: { pipes: [[0, 9, 9, 0], [0, 0, 9, 9], [-1, 4, 2, 4], [1, 5, 3, 5]] }, breaks: 'Testing neighbours only when a pipe begins. The two long ones get next to each other when the last short one ends, and cross later.', catches: ['Tests neighbours only when a pipe begins'] },
    { name: 'A zigzag', in: { pipes: [[6, 5, 4, 1], [0, 0, 2, 5], [4, 1, 2, 5]] }, breaks: 'Taking the ends first again. In a chain each pipe begins where the last one ends, so no two are on the line together.', catches: ['Lets pipes end before others begin', 'Counts only real crossings'] },
    { name: 'A hair’s breadth apart', in: { pipes: [[-10000000, -10000000, 10000000, 9999999], [-9999999, -9999999, -5500000, 10000000], [9999999, 9999998, 7, -10000000]] }, breaks: 'Sides in 32 bits. Both other pipes end right next to the long one, and do not touch it.', catches: ['Keeps the sides in 32 bits'] },
    { name: 'Two hundred pipes in their cells', size: 200, make: (r, n) => ({ pipes: r.shuffle(range(0, n).map((i) => { const x = (i % 15) * 100, y = Math.floor(i / 15) * 100, p = [x + r.int(1, 98), y + r.int(1, 98)]; return [...p, x + r.int(1, 98), y + 99] })) }), want: () => false, breaks: 'An order on the line that is not kept well. All pipes stay in cells of their own, so no two meet.', catches: ['Takes lines instead of pipes'] },
    { name: 'Largest size, long and side by side', size: 60000, make: (r, n) => ({ pipes: r.shuffle(range(0, n).map((i) => [-10000000 + r.int(0, 4000), i * 320 - 9900000, 10000000 - r.int(0, 4000), i * 320 - 9800000])) }), want: () => false, breaks: 'Comparing all pairs that lie above each other. Here all 60,000 pipes are on the line at the same time.', catches: ['every-pair', 'sort-by-left-end'] },
    { name: 'Two that touch at the very end', size: 20000, make: (r, n) => ({ pipes: r.shuffle(range(0, n - 3).map((i) => [-10000000 + r.int(0, 4000), i * 900 - 9900000, 9990000 - r.int(0, 4000), i * 900 - 9800000]).concat([[9990500, 100, 9993000, 100], [9991000, -700, 9999000, 20], [9999000, 20, 9992000, 900]])) }), want: () => true, breaks: 'Testing neighbours only at a beginning. The only two that meet lie behind all others, and a short one keeps them apart at first.', catches: ['every-pair: python', 'sort-by-left-end: python', 'Tests neighbours only when a pipe begins'], near: ['every-pair: js, java, cpp', 'sort-by-left-end: js, java, cpp'] },
    { name: 'Largest size, a fan', size: 60000, make: (r, n) => ({ pipes: r.shuffle(range(0, n).map((i) => { const w = (2 * Math.PI * (i + 0.5)) / n, at = (k) => [Math.round(k * Math.cos(w)), Math.round(k * Math.sin(w))]; return [...at(4000000), ...at(9999999)] })) }), want: () => false, breaks: 'Upright and nearly upright pipes, beginnings on a curve, and an order that changes at almost every step. No two pipes touch.', catches: ['every-pair', 'sort-by-left-end: js, python', 'Takes lines instead of pipes'], near: ['sort-by-left-end: java, cpp'] },
    { name: 'Largest size, by chance', size: 60000, make: 'random', want: () => false, breaks: 'Comparing all pairs. Only few pipes are on the line at the same time, and each lies in a cell of its own.', catches: ['every-pair'] },
  ],
  random(r, n) {
    if (n) return { pipes: r.shuffle(range(0, n).map((i) => { const w = Math.ceil(Math.sqrt(n)), c = Math.floor(19000000 / w), x = (i % w) * c - 9500000, y = Math.floor(i / w) * c - 9500000; return [x + r.int(1, c - 2), y + r.int(1, c - 2), x + r.int(1, c - 2), y + c - 1] })) }
    const place = () => [r.int(0, 9), r.int(0, 9)]
    return { pipes: r.list(r.int(2, 4), () => { const a = place(); for (;;) { const b = [a[0] + r.int(-4, 4), a[1] + r.int(-4, 4)]; if (b.every((v) => v >= 0 && v <= 9) && (a[0] !== b[0] || a[1] !== b[1])) return [...a, ...b] } }) }
  },
  worst: (n) => ({ pipes: range(0, n).map((i) => [-1000000 + ((i * 7919) % n), i * 20, 1000000 - ((i * 104729) % n), i * 20 + 5]) }),
  approaches: [{ code: { js: `
function side(s, x, y) {                 // above 0: (x, y) lies to the left of s
  return (s[2] - s[0]) * (y - s[1]) - (s[3] - s[1]) * (x - s[0]);
}

function meet(s, t) {                    // for two pipes that share an x
  const low = Math.max(Math.min(s[1], s[3]), Math.min(t[1], t[3]));
  const high = Math.min(Math.max(s[1], s[3]), Math.max(t[1], t[3]));
  if (low > high) return false;
  const a = side(s, t[0], t[1]), b = side(s, t[2], t[3]);
  const c = side(t, s[0], s[1]), d = side(t, s[2], s[3]);
  return Math.min(a, b) <= 0 && Math.max(a, b) >= 0
    && Math.min(c, d) <= 0 && Math.max(c, d) >= 0;
}

function anyTwoMeet(pipes) {
  const p = pipes.map(([a, b, c, d]) =>
    (a < c || (a === c && b < d) ? [a, b, c, d] : [c, d, a, b]));
  const n = p.length, LEVELS = 17;
  // A skip list: after[i][k] is the next pipe above i that is on level k, or -1
  const after = p.map(() => []);
  after.push(new Array(LEVELS).fill(-1));                  // the chains begin at n

  function below(x, y, me) {             // the last pipe below (x, y), on each level
    const path = new Array(LEVELS);
    let at = n;
    for (let k = LEVELS - 1; k >= 0; k--) {
      let to = after[at][k];
      while (to >= 0 && to !== me && side(p[to], x, y) > 0) {
        at = to;
        to = after[at][k];
      }
      path[k] = at;
    }
    return path;
  }

  const ends = p.flatMap(([a, b, c, d], i) => [[a, b, 0, i], [c, d, 1, i]]);
  ends.sort((s, t) => s[0] - t[0] || s[1] - t[1] || s[2] - t[2]);              //@ sort
  for (const [x, y, last, i] of ends) {
    const path = below(x, y, i), low = path[0];            //@ find
    if (last) {
      const high = after[i][0];
      for (let k = 0; k < after[i].length; k++) {
        after[path[k]][k] = after[i][k];                   //@ take
      }
      if (low < n && high >= 0 && meet(p[low], p[high])) return true;          //@ close
    } else {
      const high = after[low][0];
      const hit = (low < n && meet(p[low], p[i])) || (high >= 0 && meet(p[i], p[high]));  //@ test
      if (hit) return true;
      let k = 0;
      do {
        after[i].push(after[path[k]][k]);                  //@ put
        after[path[k]][k] = i;                             //@ put
        k++;
      } while (k < LEVELS && Math.random() < 0.5);
    }
  }
  return false;                                            //@ none
}
` } }],
}
