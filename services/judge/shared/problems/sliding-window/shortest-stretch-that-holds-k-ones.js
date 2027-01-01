// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'shortestPicture',
    takes: {
      trees: { type: 'int[]', label: 'Trees, 1 in blossom, 0 bare', min: 0, max: 1, least: 1, upTo: 200000, most: 10 },
      k: { type: 'int', label: 'Trees in blossom k', min: 1, max: 200000, most: 10 },
    },
    gives: 'int',
  },
  examples: [
    { in: { trees: [0, 1, 0, 0, 1, 0, 1, 1, 0, 1], k: 3 }, out: 4, why: 'The stretch 1, 0, 1, 1 in the middle has three trees in blossom and one bare tree. Three in a row do not exist.' },
    { in: { trees: [1, 0, 0, 1, 0], k: 3 }, out: 0, why: 'Only two trees are in blossom.' },
    { in: { trees: [0, 0, 1, 0, 0], k: 1 }, out: 1, why: 'The one tree in blossom is enough, the bare ones beside it are not needed.' },
  ],
  hidden: [
    { name: 'One tree in blossom', in: { trees: [1], k: 1 }, breaks: 'Taking the difference of two places for the number of trees. From a tree to itself the difference is 0, but the stretch has one tree.', catches: ['Forgets to count both ends'] },
    { name: 'Nothing in blossom', in: { trees: [0, 0, 0, 0, 0], k: 2 }, breaks: 'Returning a start value such as the length of the row. Without any blossom the answer is 0.', catches: ['Returns the whole row when there are too few'] },
    { name: 'One too few', in: { trees: [1, 1, 0, 1], k: 4 }, breaks: 'Reading behind the end of the list of places. Three trees are in blossom, four are wanted.', catches: ['Returns the whole row when there are too few'] },
    { name: 'Exactly enough', in: { trees: [0, 1, 1, 0, 1, 0], k: 3 }, breaks: 'A loop that waits for one more tree in blossom. There is one stretch, from the first of the three to the last.', catches: ['Looks one tree too far', 'Keeps bare trees at the left edge'] },
    { name: 'The last ones stand closest', in: { trees: [1, 0, 0, 1, 0, 1, 1], k: 2 }, breaks: 'Stopping at the first stretch with enough trees. It has four, the two at the end stand side by side.', catches: ['Takes the first k'] },
    { name: 'Bare trees in front', in: { trees: [0, 0, 0, 1, 1], k: 2 }, breaks: 'A window that only gives something back when it holds too many. The three bare trees would stay in the picture.', catches: ['Keeps bare trees at the left edge'] },
    { name: 'Never side by side', in: { trees: [1, 0, 1, 0, 1, 0, 1], k: 2 }, breaks: 'Looking for a run of trees in blossom. There is none of two, but 1, 0, 1 holds two.', catches: ['Looks for k side by side'] },
    { name: 'All in blossom', in: { trees: [1, 1, 1, 1, 1, 1], k: 6 }, breaks: 'A loop that never runs when k is the number of trees. The stretch is the whole row.', catches: ['Looks one tree too far', 'Forgets to count both ends'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Walking on from every tree in blossom until the k-th one comes. For the starts in the first half that is about 100,000 trees each.', catches: ['from-every-blossom', 'Takes the first k', 'Keeps bare trees at the left edge'] },
    { name: 'Largest size, one too few', size: 200000, make: (r, n, half = n >> 1) => ({ trees: Array.from({ length: n }, (_, i) => (i < half * 2 ? i % 2 : 0)), k: half + 1 }), want: () => 0, breaks: 'Walking to the end of the row from every start, each time for nothing. 100,000 are in blossom, 100,001 are wanted.', catches: ['from-every-blossom', 'Returns the whole row when there are too few'] },
    { name: 'Largest size, a wide gap', size: 200000, make: (r, n, q = n >> 2) => ({ trees: Array.from({ length: n }, (_, i) => (i < q || i >= n - q ? 1 : 0)), k: q + 1 }), want: ({ trees, k }) => trees.length - k + 2, breaks: 'Looking for trees side by side. The k-th one always stands on the other side of 100,000 bare trees.', catches: ['from-every-blossom', 'Looks for k side by side'] },
    { name: 'Largest size, k for every tree', size: 200000, make: (r, n) => ({ trees: Array(n).fill(1), k: n }), want: ({ k }) => k, breaks: 'Walking to the end of the row from every tree, and a window that gives trees back too early. All 200,000 are needed.', catches: ['from-every-blossom', 'Looks one tree too far'] },
  ],
  random: (r, n = r.int(1, 10)) => (n > 10 ? { trees: r.list(n, () => r.int(0, 1)), k: Math.max(1, n >> 2) } : { trees: r.list(n, () => (r.chance(0.55) ? 1 : 0)), k: r.int(1, 4) }),
  worst: (n) => ({ trees: Array.from({ length: n }, (_, i) => (i % 3 ? 1 : 0)), k: Math.max(1, n >> 2) }),
  approaches: [{ code: { js: `
function shortestPicture(trees, k) {
  const places = [];                                 //@ list
  trees.forEach((tree, i) => { if (tree === 1) places.push(i); });  //@ list
  if (places.length < k) return 0;                   //@ list few
  let best = trees.length;                           //@ list
  for (let i = 0; i + k <= places.length; i++) {
    best = Math.min(best, places[i + k - 1] - places[i] + 1);  //@ pair
  }
  return best;                                       //@ end
}
` } }],
}
