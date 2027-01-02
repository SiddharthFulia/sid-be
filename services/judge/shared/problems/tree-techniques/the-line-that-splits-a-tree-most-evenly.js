// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const grown = (r, n, up, berry) => ({ above: range(0, n).map((i) => (i ? up(i) : -1)), berries: range(0, n).map(berry) })
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'fairestCut',
    takes: {
      above: { type: 'int[]', label: 'Hangs on knot', min: -1, max: 99998, least: 2, upTo: 100000, most: 8 },
      berries: { type: 'int[]', label: 'Berries at each knot', min: 0, max: 10000, least: 2, upTo: 100000, most: 8 },
    },
    gives: 'int',
    valid({ above, berries }) {
      if (above[0] !== -1) return 'Knot 0 is in your hand, so its entry is -1.'
      const odd = above.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `Knot ${odd} has to hang on one with a smaller number, 0 to ${odd - 1}.`
      return berries.length !== above.length ? `There are ${above.length} knots, so ${above.length} numbers of berries are needed.` : undefined
    },
  },
  examples: [
    { in: { above: [-1, 0, 0, 1, 1, 2, 4], berries: [1, 2, 6, 5, 3, 4, 7] }, out: 6, why: 'There are 28 berries. The cut above knot 1 gives 17 and 11, the one above 2 gives 10 and 18, and the one above 4 also 10 and 18. Cuts further down are worse. The best one leaves a difference of 6.' },
    { in: { above: [-1, 0, 1], berries: [9, 0, 2] }, out: 7, why: 'Whether you cut above 1 or above 2, two berries fall down and nine stay.' },
  ],
  hidden: [
    { name: 'Only one cut', in: { above: [-1, 0], berries: [3, 8] }, breaks: 'Forgetting that a difference is never negative. Here 8 berries fall and 3 stay.', catches: ['Lets the difference be negative'] },
    { name: 'Everything at one knot', in: { above: [-1, 0, 0], berries: [0, 9, 0] }, breaks: 'Giving up because nothing can be shared. The smallest difference is 9, all berries.' },
    { name: 'No berries at all', in: { above: [-1, 0, 1, 1], berries: [0, 0, 0, 0] }, breaks: 'Taking 0 for “nothing found yet”. Here it is the answer.' },
    { name: 'More below', in: { above: [-1, 0, 1, 2], berries: [5, 1, 1, 4] }, breaks: 'Counting only the berries at the knot below the cut. All that hangs on it falls as well.', catches: ['Counts only the knot right below the cut'] },
    { name: 'Deeper than one step', in: { above: [-1, 0, 1, 2, 3], berries: [5, 1, 1, 1, 2] }, breaks: 'Adding up in the order of the numbers. Then a knot hands on its sum before the knots below have given theirs.', catches: ['Adds up from the first knot to the last'] },
    { name: 'The fair cut is at the end', in: { above: [-1, 0, 1, 0, 3], berries: [1, 1, 1, 1, 4] }, breaks: 'Cutting only right at your hand. The stalk above knot 4 gives 4 and 4.', catches: ['Cuts only right below the hand'] },
    { name: 'Five hundred by chance', size: 500, make: (r, n) => grown(r, n, (i) => r.int(Math.max(0, i - 6), i - 1), () => r.int(0, 50)), breaks: 'Every one of these slips once more.', catches: ['Counts only the knot right below the cut', 'Adds up from the first knot to the last', 'Cuts only right below the hand'] },
    { name: 'Largest size, one below the other', size: 100000, make: (r, n) => grown(r, n, (i) => i - 1, () => r.int(0, 10000)), breaks: 'Counting the lower part anew for each of the 99,999 cuts. Or a function that calls itself from knot to knot.', catches: ['count-after-each-cut'] },
    { name: 'Largest size, a bush at the bottom', size: 100000, make: (r, n) => grown(r, n, (i) => Math.min(i - 1, n >> 1), () => r.int(0, 10000)), breaks: 'Going through 50,000 knots again for each cut in the long stalk above them.', catches: ['count-after-each-cut'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => grown(r, n, (i) => r.int(0, i - 1), () => 10000), breaks: 'A sum that misses some of the knots further down, in a bunch with a billion berries.', catches: ['count-after-each-cut', 'Counts only the knot right below the cut'] },
  ],
  random(r, n = r.int(2, 8)) {
    const near = r.chance(0.5), most = r.pick([3, 9, 20])
    return grown(r, n, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1), () => r.int(0, most))
  },
  worst: (n) => ({ above: range(-1, n - 1), berries: range(0, n).map((i) => i % 7) }),
  approaches: [{ code: { js: `
function fairestCut(above, berries) {
  let total = 0;
  for (const b of berries) total += b;
  const below = [...berries];
  let best = total;                               //@ begin
  for (let i = above.length - 1; i > 0; i--) {
    best = Math.min(best, Math.abs(total - 2 * below[i])); //@ compare
    below[above[i]] += below[i];                  //@ hand
  }
  return best;                                    //@ end
}
` } }],
}
