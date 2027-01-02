// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b = null) => (b === null ? range(0, a) : Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i))
function shuffled(r, n, places) {
  const reels = range(n), mixed = r.shuffle(places)
  places.forEach((p, i) => { reels[p] = mixed[i] })
  return { reels }
}
function swapped(n, a, b) {
  const reels = range(n)
  if (a !== b) [reels[a], reels[b]] = [reels[b], reels[a]]
  return { reels }
}
const highest = (n) => 2 ** Math.floor(Math.log2(Math.max(1, n - 1)))
export default {
  level: 'medium',
  sections: ['sorting', 'graph-search'],
  call: {
    name: 'bestComb',
    takes: { reels: { type: 'int[]', label: 'Reels', length: [1, 200000], min: 0, max: 199999, most: 8 } },
    gives: 'int',
    valid: ({ reels }) => {
      const seen = new Set(reels)
      return seen.size === reels.length && reels.every((x) => x < reels.length) ? undefined : `Reels: each number from 0 to ${reels.length - 1} comes exactly once.`
    },
  },
  examples: [
    { in: { reels: [0, 1, 2, 7, 4, 3, 6, 5] }, out: 1, why: 'Reels 7, 3 and 5 stand wrong. With comb 1 the robot swaps 3 and 5. Then it needs reel 1 as a helper for 7 and 3, because 7 AND 3 is 3 and not 1.' },
    { in: { reels: [0, 1, 2, 3, 4, 7, 6, 5] }, out: 5, why: '7 AND 5 = 5, so with this comb a single swap is enough.' },
    { in: { reels: [1, 0, 2] }, out: 0, why: 'Reel 0 has no notches at all. Only a comb without teeth can move it.' },
  ],
  hidden: [
    { name: 'A single reel', in: { reels: [0] }, breaks: 'Returning the number the AND began with. Nothing stands wrong, so nothing was ever added to it.', catches: ['Returns the start value for a sorted row'] },
    { name: 'Six reels in order', in: { reels: [0, 1, 2, 3, 4, 5] }, breaks: 'The same for a longer row. The task asks for 0 here, not for the largest comb there is.', catches: ['Returns the start value for a sorted row'] },
    { name: 'The helper is in its place', in: { reels: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14, 12, 11, 13] }, breaks: 'Using only reels that stand wrong. 14, 11 and 13 share nothing but the 8, and reel 8 has to leave its place for a while.', catches: ['Takes the largest AND of two wrong reels'] },
    { name: 'The helper stands wrong itself', in: { reels: [0, 1, 2, 3, 7, 4, 5, 6] }, breaks: 'Looking for the helper among the right ones only. Reel 4 is one of the four that have to move.', catches: ['Takes the largest AND of two wrong reels'] },
    { name: 'Reel 0 has to move', in: { reels: [6, 1, 2, 3, 4, 5, 0] }, breaks: 'Leaving out the zero because it has no notches. It stands wrong, and only the comb 0 can take it.', catches: ['Leaves out reel 0'] },
    { name: 'Wrong in place 0 as well', in: { reels: [3, 1, 0, 2] }, breaks: 'Leaving out the zero twice, as a reel and as a place. Then only reel 2 is left, and the answer seems to be 2.', catches: ['Leaves out reel 0'] },
    { name: 'The last two', in: { reels: [0, 1, 2, 3, 4, 6, 5] }, breaks: 'Taking the AND of all reels. Those that stand right need not be moved and have no say.', catches: ['Takes the AND of all reels'] },
    { name: 'Right ones in between', in: { reels: [0, 1, 2, 7, 4, 5, 3, 6] }, breaks: 'Stopping at the first reel that is right again. Behind it stand two more wrong ones.', catches: ['Stops at the next right reel', 'Begins with the number of reels'] },
    { name: 'A pair and a ring of three', in: { reels: [0, 5, 2, 7, 4, 9, 6, 3, 8, 1] }, breaks: 'Looking only at reels that have changed places with each other. 3 and 7 have, but 1, 5 and 9 go round in a ring, and they have to move too.', catches: ['Takes the largest AND of two wrong reels', 'Stops at the next right reel'] },
    { name: 'Three hundred reels', size: 300, make: (r, n) => shuffled(r, n, range(n).filter((x) => (x & 6) === 6)), breaks: 'Finding only one common notch. The wrong reels share two of them, worth 4 and 2, and they stand all over the row.', catches: ['Takes the largest AND of two wrong reels', 'Stops at the next right reel', 'Takes the AND of all reels'] },
    { name: 'Largest size, the upper part mixed', size: 200000, make: (r, n) => shuffled(r, n, range(highest(n), n)), breaks: 'Trying one comb after the other. About 69,000 of them are larger than the right one, and each needs a look at billions of pairs.', catches: ['try-every-comb', 'Takes the AND of all reels', 'Takes the largest AND of two wrong reels'] },
    { name: 'Largest size, only two are wrong', size: 200000, make: (r, n) => swapped(n, highest(n) - 1, (highest(n) >> 1) - 1), breaks: 'Going on from the nearest wrong reel. The two stand 65,536 places apart, and everything between them is right.', catches: ['try-every-comb', 'Stops at the next right reel', 'Begins with the number of reels'] },
    { name: 'Largest size, all mixed', size: 200000, make: (r, n) => shuffled(r, n, range(n)), breaks: 'Anything that looks at pairs. Here the answer is 0, so every single comb above it fails.', catches: ['try-every-comb', 'Takes the largest AND of two wrong reels'] },
  ],
  random: (r, n = r.int(1, 8)) => shuffled(r, n, range(n).filter(() => r.int(0, 2) > 0)),
  worst: (n) => ({ reels: range(n).reverse() }),
  approaches: [{ code: { js: `
function bestComb(reels) {
  let common = -1;                               //@ begin
  for (let place = 0; place < reels.length; place++) {
    if (reels[place] !== place) {
      common &= reels[place];                    //@ take
    }
  }
  return Math.max(common, 0);                    //@ end
}
` } }],
}
