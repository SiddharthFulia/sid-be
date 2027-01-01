// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`
export default {
  level: 'hard',
  sections: ['sorting'],
  call: {
    name: 'closestStars',
    takes: { stars: { type: 'int[][]', label: 'Places of the stars', min: -30000000, max: 30000000, least: 2, upTo: 50000, wide: 2, most: 8 } },
    gives: 'long',
    valid: ({ stars }) => (stars.some((p) => p.length !== 2) ? 'Every place needs exactly two numbers, x and y.' : undefined),
  },
  examples: [
    { in: { stars: [[6, 9], [1, 1], [7, 4], [11, 7], [3, 8], [0, 6], [10, 1], [5, 3]] }, out: 5, why: '(7, 4) and (5, 3) are 2 apart in x and 1 in y. Between them in x there is another star, (6, 9), but it is far above.' },
    { in: { stars: [[2, 2], [8, 6], [2, 7], [8, 2]] }, out: 16, why: '(8, 6) and (8, 2) stand one above the other, 4 apart.' },
    { in: { stars: [[3, 3], [7, 1], [3, 3]] }, out: 0, why: 'The first and the last entry are at the same place.' },
  ],
  cases: [
    { name: 'A third one between them, upside down', in: { stars: [[0, 1], [6, 6], [10, 8], [4, 9]] } },
    { name: 'A third one between them in y', in: { stars: [[5, 0], [6, 2], [9, 1], [0, 9]] } },
    { name: 'Two others between them in y', in: { stars: [[6, 6], [7, 0], [4, 2], [10, 1], [7, 3], [0, 9]] } },
    { name: 'All one above the other', in: { stars: [[4, 9], [4, 0], [4, 6], [4, 2], [4, 13]] } },
    { name: 'All side by side', in: { stars: [[12, 5], [0, 5], [7, 5], [3, 5]] } },
    { name: 'A square grid', in: { stars: [[0, 0], [3, 3], [6, 0], [0, 6], [6, 6], [3, 0], [0, 3], [6, 3]] } },
    { name: 'The same place far apart in the list', in: { stars: [[8, 2], [1, 7], [4, 4], [12, 9], [8, 2]] } },
    { name: 'All at one place', in: { stars: [[5, 5], [5, 5], [5, 5]] } },
    { name: 'Opposite ends of the picture', in: { stars: [[-30000000, -30000000], [30000000, 30000000]] } },
    { name: 'Close in x, far in y', in: { stars: [[4, 0], [5, 9], [6, 1], [7, 8], [1, 4], [11, 4]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    if (n) return { stars: r.list(n, () => [r.int(-30000000, 30000000), r.int(-30000000, 30000000)]) }
    const stars = r.list(r.int(2, 8), () => [r.int(0, 12), r.int(0, 9)])
    // Some lists get a double on purpose, most others lose theirs
    if (r.chance(0.25)) return { stars: r.shuffle([...stars.slice(-7), [...stars[0]]]) }
    return { stars: r.chance(0.15) ? stars : stars.filter((p, i) => stars.findIndex((q) => q[0] === p[0] && q[1] === p[1]) === i).concat([[r.int(13, 16), r.int(0, 9)]]).slice(-8) }
  },
  worst(n) {
    const h = Math.min(n, 3000)
    return { stars: range(0, n).map((i) => (i < h ? [0, ((i * 611) % h) * 19000 - 28500000] : [100000 + i * 590, ((i * 7919) % 50021) * 1000 - 25000000])) }
  },
  approaches: [{ code: { js: `
function closestStars(stars) {
  const byX = [...stars].sort((a, b) => a[0] - b[0]);   //@ sort
  let best = Infinity;

  function solve(lo, hi) {                   // gives back the stars sorted by y
    if (hi - lo === 1) return [byX[lo]];
    const mid = (lo + hi) >> 1;              //@ cut
    const cut = byX[mid][0], left = solve(lo, mid), right = solve(mid, hi);
    const both = [], strip = [];
    let i = 0, j = 0;
    while (i < left.length || j < right.length) {
      const fromLeft = j === right.length || (i < left.length && left[i][1] <= right[j][1]);
      both.push(fromLeft ? left[i++] : right[j++]);
    }
    for (const [x, y] of both) {
      if ((x - cut) ** 2 >= best) continue;  //@ strip
      for (let k = strip.length - 1; k >= 0; k--) {
        const dx = x - strip[k][0], dy = y - strip[k][1];
        if (dy * dy >= best) break;          //@ stop
        best = Math.min(best, dx * dx + dy * dy);   //@ measure
      }
      strip.push([x, y]);
    }
    return both;
  }

  solve(0, byX.length);
  return best;                               //@ end
}
` } }],
}
