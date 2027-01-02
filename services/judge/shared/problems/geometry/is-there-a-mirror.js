// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`
export default {
  level: 'medium',
  sections: ['hashing'],
  call: {
    name: 'hasFold',
    takes: { drops: { type: 'int[][]', label: 'Places of the drops', min: -10000000, max: 10000000, least: 1, upTo: 100000, wide: 2, most: 8 } },
    gives: 'bool',
    valid: ({ drops }) => (drops.some((p) => p.length !== 2) ? 'Every drop needs exactly two numbers, x and y.' : undefined),
  },
  examples: [
    { in: { drops: [[3, 3], [1, 3], [7, 1], [8, 3], [6, 3], [7, 1], [2, 1]] }, out: true, why: 'Fold at x = 4.5. Then (1, 3) lands on (8, 3), (3, 3) on (6, 3) and (2, 1) on (7, 1). Two drops lie at (7, 1), which changes nothing.' },
    { in: { drops: [[3, 2], [6, 0], [0, 0], [3, 5]] }, out: true, why: 'The fold at x = 3 runs through two of the drops. They stay where they are.' },
    { in: { drops: [[1, 2], [5, 4], [3, 1]] }, out: false, why: 'The outermost drops have the same way to x = 3, but one lies at height 2 and the other at height 4.' },
    { in: { drops: [[2, 0], [9, 0], [4, 0], [8, 0]] }, out: false, why: 'The ends fit if the fold lies at x = 5.5. But then (4, 0) would need a drop at (7, 0).' },
  ],
  hidden: [
    { name: 'A single drop', in: { drops: [[3, -7]] }, breaks: 'Asking for a second drop as partner. The fold may run right through this one, and then it lands on itself.', catches: ['Wants another drop as partner'] },
    { name: 'Two neighbours', in: { drops: [[2, 5], [3, 5]] }, breaks: 'Rounding the middle to a whole number. The only fold is at 2.5, half way between the two.', catches: ['Rounds the middle to a whole number'] },
    { name: 'Everything left of zero', in: { drops: [[-9, 1], [-4, 1], [-6, 3], [-7, 3]] }, breaks: 'Starting the largest x at 0. All drops lie below 0, so the search for the rightmost one never finds it.', catches: ['Starts the largest x at 0'] },
    { name: 'A column left of zero', in: { drops: [[-5, 1], [-5, 4], [-5, 2]] }, breaks: 'Starting the largest x at 0 once more, and asking for partners. All three lie on the fold at -5.', catches: ['Starts the largest x at 0', 'Wants another drop as partner'] },
    { name: 'One place, three times', in: { drops: [[1, 2], [1, 2], [7, 2], [1, 2]] }, breaks: 'Taking the average of all x for the fold. Three drops at one place pull it to the left, although they count as one.', catches: ['Takes the average of all x'] },
    { name: 'Right places, other heights', in: { drops: [[0, 1], [8, 2]] }, breaks: 'Comparing only how far the drops lie to the side. Folded at 4, each one lands beside the other, not on it.', catches: ['Looks only at x and not at the height'] },
    { name: 'Turned by half a circle', in: { drops: [[0, 0], [2, 3], [4, 3], [6, 6]] }, breaks: 'Code that is content with an equal number of drops on both sides. This cloud can be turned onto itself, but not folded.', catches: ['Looks only at x and not at the height'] },
    { name: 'One in the middle is missing', in: { drops: [[0, 4], [9, 4], [3, 4], [5, 4]] }, breaks: 'Checking only the two outermost drops of a height. They fit, but the partner of 3 would be 6.', catches: ['Checks only the outermost drops'] },
    { name: 'A gap in the second row', in: { drops: [[0, 1], [6, 1], [1, 3], [2, 3], [5, 3]] }, breaks: 'Comparing the heights by their first and last drop. Both sums are 6, but the partner of (2, 3) would be (4, 3).', catches: ['Checks only the outermost drops'] },
    { name: 'Numbers that read alike', in: { drops: [[3, 7], [1, 17], [13, 17]] }, breaks: 'Gluing x and y together as a text without a sign between them. Then (11, 7), where (3, 7) should land, reads 117 like (1, 17).', catches: ['Glues x and y together without a gap'] },
    { name: 'And alike once more', in: { drops: [[4, 2], [1, 12], [14, 12], [7, 3], [8, 3]] }, breaks: 'The same gluing. (4, 2) lands at (11, 2), where nothing is, but the text 112 is known from (1, 12).', catches: ['Glues x and y together without a gap'] },
    { name: 'Two places with one key', in: { drops: [[-10000000, 0], [10000000, 0], [2, 10000000], [-1, -10000000], [1, -10000000], [-1, 0], [1, 0], [-1, 9999969], [1, 9999969], [-216, -4967082], [216, -4967082]] }, breaks: 'A key made of x and y that is too tight. (2, 10000000) has no partner, but with a factor of 10,000,000 or 20,000,000, or in 32 bits, another place has the partner’s key.', catches: ['Multiplies x by the largest y for its key'] },
    { name: 'Largest size, all at one height', size: 100000, make: (r, n) => ({ drops: range(0, n).map((i) => [i, 7]) }), want: () => true, breaks: 'Trying a fold for each partner of the first drop. Only the last of the 100,000 folds fits, and each wrong one is checked for a long time.', catches: ['every-fold'] },
    { name: 'Largest size, one drop too many', size: 100000, make: (r, n) => ({ drops: r.shuffle(range(0, n - 2).map((i) => [(i % 2 ? -1 : 1) * 4 * (1 + (i >> 1)), (i >> 1) % 25]).concat([[0, 3], [521, 2]])) }), want: () => false, breaks: 'Stopping after some drops have found their partner. Only (521, 2) has none, but glued together (-521, 2) reads like (-52, 12).', catches: ['Glues x and y together without a gap'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Searching the whole list for the partner of each drop. That would be 10 billion looks.' },
  ],
  random(r, n) {
    const m = n ?? r.int(1, 8), wide = n ? 4000000 : 12, high = n ? 10000000 : 3, total = r.int(n ? 0 : 5, wide), shift = !n && r.chance(0.3) ? -20 : 0
    const drops = []
    while (drops.length < m) {
      const x = r.int(n ? -wide : 0, wide), y = r.int(n ? -high : 1, high)
      if (drops.length + 1 < m && r.chance(n ? 1 : 0.85)) drops.push([x, y], [total - x, y])
      else drops.push(n || r.chance(0.5) ? [total - drops[0]?.[0] || x, drops[0]?.[1] ?? y] : [x, y])
    }
    if (!n && m > 2 && r.chance(0.2)) drops[m - 1] = drops[0]
    if (!n && r.chance(0.15)) drops[0] = [drops[0][0], r.int(1, 4)]
    return { drops: r.shuffle(drops).map(([x, y]) => [x + shift, y]) }
  },
  worst: (n) => ({ drops: range(0, n).map((i) => [i, 7]) }),
  approaches: [{ code: { js: `
function hasFold(drops) {
  const there = new Set();
  let left = drops[0][0], right = left;                //@ begin
  for (const [x, y] of drops) {
    there.add(x * 20000001 + y);                       //@ note
    left = Math.min(left, x);                          //@ note
    right = Math.max(right, x);                        //@ note
  }
  const total = left + right;                          //@ fold
  for (const [x, y] of drops) {
    if (!there.has((total - x) * 20000001 + y)) {      //@ look
      return false;                                    //@ missing
    }
  }
  return true;                                         //@ end
}
` } }],
}
