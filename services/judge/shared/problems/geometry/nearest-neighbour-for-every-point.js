// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`.replaceAll('-', '−')
const list = (all) => (all.length < 2 ? `${all[0]}` : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`)
const shuffled = (r, points) => ({ owls: r.shuffle(points) })
export default {
  level: 'very hard',
  sections: ['search-trees', 'binary-trees'],
  call: {
    name: 'nearestOwls',
    takes: { owls: { type: 'int[][]', label: 'Places of the owls', min: -10000000, max: 10000000, least: 2, upTo: 50000, wide: 2, most: 7 } },
    gives: 'long[]',
    valid({ owls }) { if (owls.some((p) => p.length !== 2)) return 'Every owl needs exactly two numbers, x and y.' },
  },
  examples: [
    { in: { owls: [[11, 2], [10, 7], [6, 5], [1, 8], [7, 1], [2, 3], [13, 1]] }, out: [5, 20, 17, 26, 17, 20, 5], why: 'For the first owl at (11, 2) the nearest is (13, 1): 2 to the side and 1 down, so 4 + 1 = 5. For (10, 7) it is (6, 5) with 16 + 4 = 20, but (6, 5) has a nearer one itself, (7, 1) with 17.' },
    { in: { owls: [[4, -3], [1, 1], [4, -3]] }, out: [0, 25, 0], why: 'Two owls sit at the same place, so for both it is 0. From (1, 1) to them it is 3 to the side and 4 down: 9 + 16 = 25.' },
  ],
  hidden: [
    { name: 'From corner to corner', in: { owls: [[-10000000, 10000000], [10000000, -10000000]] }, breaks: 'Squares beyond 32 bits. The answer for both is 800,000,000,000,000.', catches: ['Multiplies in 32 bits'] },
    { name: 'Three at one place', in: { owls: [[2, 2], [5, 6], [2, 2], [9, 9], [2, 2]] }, breaks: 'Recognising the owl itself by its place. The others at the same place are left out too, and the answer is no longer 0.', catches: ['Leaves out everyone at the same place'] },
    { name: 'One above the other', in: { owls: [[4, 9], [4, -6], [4, 1], [4, 30], [4, 13], [4, 2]] }, breaks: 'Cuts that are always upright. All owls have the same x, so the first cut has everybody on it.' },
    { name: 'A crowd and a hermit', in: { owls: [[20, 3], [1, 2], [2, 2], [1, 3], [8, 9], [2, 4]] }, breaks: 'One width for everybody. In the crowd the distances are 1, but the hermit has to look much farther over the cut.', catches: ['Uses the smallest distance of all as the width of the strip'] },
    { name: 'Sideways or slanted', in: { owls: [[0, 0], [7, 0], [5, 4], [-20, 1], [30, 2], [-14, 5]] }, breaks: 'Measuring along the streets. From (0, 0) it is 7 to one owl and 9 to the other, but in a straight line the second one is nearer: 41 is below 49.', catches: ['Chooses by the way along the streets'] },
    { name: 'Just across the cut', in: { owls: [[0, 0], [1, 9], [9, 0], [10, 9], [5, 4], [6, 4], [3, -7]] }, breaks: 'Searching only on the own side. The two in the middle are next to each other, but a cut runs between them.', catches: ['Stays on its own side of the cut'] },
    { name: 'Two hundred owls', size: 200, make: 'random', breaks: 'Every shortcut that leaves out too much. With two hundred owls one of them always has its nearest one in an unlucky place.', catches: ['Stays on its own side of the cut', 'Compares a squared gap with a plain distance', 'Looks only at neighbours from left to right', 'Uses the smallest distance of all as the width of the strip', 'Chooses by the way along the streets'] },
    { name: 'Largest size, all over the wood', size: 50000, make: 'random', breaks: 'Looking at all 50,000 owls for each one.', catches: ['each-with-each'] },
    { name: 'Largest size, one above the other', size: 50000, make: (r, n) => ({ owls: r.list(n, () => [1234567, r.int(-10000000, 10000000)]) }), breaks: 'Sorting by x and looking to the left and right until the gap is too large. Here the gap is always 0.', catches: ['each-with-each'] },
    { name: 'Largest size, in straight rows', size: 50000, make: (r, n) => { const k = Math.ceil(Math.sqrt(n)), step = Math.floor(20000000 / k); return shuffled(r, range(0, n).map((i) => [(i % k) * step - 10000000, Math.floor(i / k) * step - 10000000])) }, breaks: 'Equal distances in four directions, and hundreds of owls exactly on each cut.', catches: ['each-with-each'] },
    { name: 'Largest size, dense groups far apart', size: 50000, make: (r, n) => { const spots = range(0, 40).map(() => [r.int(-9900000, 9900000), r.int(-9900000, 9900000)]); return shuffled(r, range(0, n).map((i) => { const [x, y] = spots[i % 40], wide = 30 * 2 ** (i % 12); return [x + r.int(-wide, wide), y + r.int(-wide, wide)] })) }, breaks: 'Dividing the wood into equal squares. A few of them would hold thousands of owls, and most would be empty.', catches: ['each-with-each'] },
  ],
  random(r, n) {
    if (n) return { owls: r.list(n, () => [r.int(-10000000, 10000000), r.int(-10000000, 10000000)]) }
    const k = r.int(2, 7), high = r.pick([3, 9, 12])
    return { owls: r.list(k, () => [r.int(0, high), r.int(0, high)]) }
  },
  worst: (n) => ({ owls: range(0, n).map((i) => [((i * 7919) % 20011) * 999 - 9990000, ((i * 104729) % 19997) * 999 - 9990000]) }),
  approaches: [{ code: { js: `
function nearestOwls(owls) {
  const n = owls.length, best = Array(n).fill(Infinity);
  const order = owls.map((_, i) => i).sort((i, j) => owls[i][0] - owls[j][0]);     //@ sort
  const far = (i, j) => (owls[i][0] - owls[j][0]) ** 2 + (owls[i][1] - owls[j][1]) ** 2;

  function across(mine, other, cut) {    // both sorted from below to above
    let k = 0;
    for (const i of mine) {
      const [x, y] = owls[i];
      if ((x - cut) ** 2 >= best[i]) continue;               //@ reach
      while (k < other.length && owls[other[k]][1] < y) k++;
      for (const step of [1, -1]) {
        for (let t = step > 0 ? k : k - 1; t >= 0 && t < other.length; t += step) {
          if ((owls[other[t]][1] - y) ** 2 >= best[i]) break;
          best[i] = Math.min(best[i], far(i, other[t]));     //@ look
        }
      }
    }
  }

  function solve(part) {                 // gets owls sorted by x, returns them sorted by y
    if (part.length <= 3) {
      for (const i of part) {
        for (const j of part) {
          if (i !== j) best[i] = Math.min(best[i], far(i, j));                     //@ few
        }
      }
    } else {
      const mid = part.length >> 1, cut = owls[part[mid]][0];                      //@ cut
      const left = solve(part.slice(0, mid)), right = solve(part.slice(mid));
      across(left, right, cut);
      across(right, left, cut);
      part = left.concat(right);
    }
    return part.sort((i, j) => owls[i][1] - owls[j][1]);
  }

  solve(order);
  return best;                                               //@ done
}
` } }],
}
