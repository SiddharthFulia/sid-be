// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['tree-techniques'],
  call: {
    name: 'winningMoves',
    takes: {
      parent: { type: 'int[]', label: 'Point above each point', min: -1, max: 99998, least: 1, upTo: 100000, most: 7 },
      coins: { type: 'int[]', label: 'Coins on each point', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 7 },
      d: { type: 'int', label: 'Most lines in one turn', min: 1, max: 100000, most: 100000 },
    },
    gives: 'int',
    valid({ parent, coins }) {
      if (parent.length !== coins.length) return 'Each point needs a parent and a number of coins.'
      if (parent[0] !== -1 || parent.some((p, v) => v && (p < 0 || p >= v))) return 'Point 0 has the parent -1, and each other point one with a smaller number.'
    },
  },
  examples: [
    { in: { parent: [-1, 0, 0, 1, 1, 3], coins: [1, 0, 2, 1, 0, 1], d: 2 }, out: 2, why: 'Good are the coin from point 3 to the root, and the coin from point 5 to point 3. After the second one two pairs of coins are left, and each turn in a pair can be copied.' },
    { in: { parent: [-1, 0, 1, 2, 3], coins: [0, 0, 0, 1, 1], d: 3 }, out: 2, why: 'The coin on point 4 can join the other one on point 3. Or the coin on point 3 goes to the root, and then the last coin is 4 lines away from it, one more than a turn allows.' },
    { in: { parent: [-1, 0, 1, 2, 2], coins: [0, 3, 0, 1, 1], d: 1 }, out: 3, why: 'With `d` = 1 each coin has just as many turns as it has lines above it. 3 · 1 + 3 + 3 = 9 is odd, so every turn wins. The three coins on point 1 are alike and count once.' },
  ],
  hidden: [
    { name: 'Only a root', in: { parent: [-1], coins: [5], d: 1 }, breaks: 'Moving a coin that has arrived. There is nothing above the root, so there is no first turn.' },
    { name: 'One coin, deeper than d', in: { parent: [-1, 0, 1, 2, 3, 4], coins: [0, 0, 0, 0, 0, 1], d: 2 }, breaks: 'Taking the depth 5 for the worth. Only the remainder by 3 counts, and it asks for a climb of 2 lines.', catches: ['Takes the depth as it is'] },
    { name: 'One turn from the root', in: { parent: [-1, 0, 1], coins: [0, 0, 1], d: 2 }, breaks: 'Dividing by d. Depth 2 would be worth 0 then, although one turn brings this coin home and wins.', catches: ['Divides by d instead of d + 1'] },
    { name: 'A good turn to a higher worth', in: { parent: [-1, 0, 1, 2, 0], coins: [0, 0, 0, 1, 1], d: 2 }, breaks: 'Looking only for turns that make a worth smaller. The coin at depth 3 is worth 0 and can go up to depth 1, worth 1.', catches: ['Only turns to a smaller worth'] },
    { name: 'Too close to the root', in: { parent: [-1, 0, 0, 2, 2], coins: [0, 1, 0, 0, 1], d: 3 }, breaks: 'Forgetting to compare with the depth. The coin on point 1 would need a point that lies above the root.', catches: ['Climbs beyond the root'] },
    { name: 'An even number on one point', in: { parent: [-1, 0, 1, 1], coins: [0, 1, 4, 1], d: 2 }, breaks: 'Taking the worth of a point without asking how many coins lie there. Four coins on one point cancel out.', catches: ['Counts each point once'] },
    { name: 'The sum is divisible', in: { parent: [-1, 0, 1], coins: [0, 1, 1], d: 2 }, breaks: 'Adding up all depths as if the coins were one pile. 1 + 2 = 3 looks lost, but the coin on point 2 can go to point 1.', catches: ['Adds the depths up'] },
    { name: 'Different points at one depth', in: { parent: [-1, 0, 0, 1, 2], coins: [0, 0, 0, 1, 1], d: 2 }, breaks: 'Cancelling only coins on the same point. Two points at the same depth are worth the same, whatever branch they are on.' },
    { name: 'Most points, a full tree', size: 100000, make: (r, n) => ({ parent: [-1, ...Array.from({ length: n - 1 }, (_, i) => i >> 1)], coins: Array(n).fill(1000000000), d: 100000 }), want: () => 0, breaks: 'Playing with each coin. There are 100 trillion, and as their number on each point is even, they all cancel out.', catches: ['play-every-state', 'Counts each point once'] },
    { name: 'Most points, by chance', size: 100000, make: 'random', breaks: 'Mixing up the branches. Coins at thousands of points have a good turn here, and some would have to climb beyond the root.', catches: ['play-every-state', 'Climbs beyond the root', 'Only turns to a smaller worth'] },
    { name: 'One long way, far climbs', size: 100000, make: 'worst', breaks: 'Looking at every point within reach of each coin. That makes more than 3 billion looks.', catches: ['play-every-state', 'worth-from-the-points-above'] },
    { name: 'One long way, short climbs', size: 100000, make: (r, n) => ({ parent: Array.from({ length: n }, (_, v) => v - 1), coins: r.ints(n, 0, 3), d: 4 }), breaks: 'A function that calls itself for the point above. 99,999 open calls are too many in most languages.', catches: ['play-every-state', 'Takes the depth as it is'] },
  ],
  random: (r, n) => {
    const m = n ?? r.int(1, 7), narrow = r.chance(0.5), parent = Array.from({ length: m }, (_, v) => (v ? r.int(!n && narrow ? Math.max(0, v - 2) : 0, v - 1) : -1))
    if (n) return { parent, coins: r.ints(n, 0, 1000000000), d: 6 }
    const coins = Array(m).fill(0)
    for (let left = r.int(1, 4); left; left--) coins[r.int(m > 1 ? 1 : 0, m - 1)]++
    return { parent, coins, d: r.int(1, 4) }
  },
  worst: (n) => ({ parent: Array.from({ length: n }, (_, v) => v - 1), coins: Array.from({ length: n }, (_, v) => (v % 7) + 1), d: n >> 1 }),
  approaches: [{ code: { js: `
function winningMoves(parent, coins, d) {
  const depth = Array(parent.length).fill(0);        //@ begin
  let total = 0, count = 0;                          //@ begin
  for (let v = 0; v < parent.length; v++) {
    depth[v] = v ? depth[parent[v]] + 1 : 0;         //@ depth
    if (coins[v] % 2) total ^= depth[v] % (d + 1);   //@ total
  }
  for (let v = 0; v < parent.length; v++) {
    if (!coins[v]) continue;
    const own = depth[v] % (d + 1), goal = total ^ own;   //@ goal
    const up = (own - goal + d + 1) % (d + 1);       //@ goal
    if (goal <= d && up > 0 && up <= depth[v]) count++;   //@ count
  }
  return count;                                      //@ end
}
` } }],
}
