// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'fillsExactly',
    takes: {
      episodes: { type: 'int[]', label: 'Episodes in minutes', min: 1, max: 1000, least: 1, upTo: 200, most: 5 },
      ride: { type: 'int', label: 'Ride in minutes', min: 1, max: 10000, most: 8 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { episodes: [5, 2, 3, 7], ride: 8 }, out: true, why: '5 + 3 = 8. If you begin with the longest one, 1 minute is left that nothing fills.' },
    { in: { episodes: [2, 3], ride: 6 }, out: false, why: 'Together they take only 5 minutes, and no episode is heard twice.' },
    { in: { episodes: [4, 6, 2], ride: 7 }, out: false, why: 'All three are even, so every sum is even too.' },
  ],
  cases: [
    { name: 'One episode that fits', in: { episodes: [6], ride: 6 } },
    { name: 'One episode, but half as long', in: { episodes: [3], ride: 6 } },
    { name: 'All of them are needed', in: { episodes: [1, 2, 4], ride: 7 } },
    { name: 'All are too long', in: { episodes: [8, 9], ride: 5 } },
    { name: 'Only two middle ones fit', in: { episodes: [7, 4, 2, 4], ride: 8 } },
    { name: 'The longest leaves a gap', in: { episodes: [6, 4, 5], ride: 9 } },
    { name: 'Two ways to the sum in between', in: { episodes: [2, 3, 5, 4], ride: 9 } },
    { name: 'First and last', in: { episodes: [2, 6, 6, 3], ride: 5 } },
    { name: 'Enough in total, but nothing fits', in: { episodes: [5, 5, 5], ride: 8 } },
    { name: 'The shortest would be needed twice', in: { episodes: [2, 5, 7], ride: 4 } },
    { name: 'A ride of one minute', in: { episodes: [1000, 1], ride: 1 } },
  ],
  large: [22, 200],
  random: (r, n) => {
    if (!n) return { episodes: upTo(r.int(1, 5)).map(() => r.int(1, 8)), ride: r.int(1, 8) }
    const step = r.pick([1, 3, 7])
    return { episodes: upTo(n).map(() => step * r.int(1, 100)), ride: n * 50 - r.int(0, 6) }
  },
  worst: (n) => ({ episodes: upTo(n).map((i) => 3 * (1 + ((i * 7) % 60))), ride: n * 50 }),
  approaches: [{ code: { js: `
function fillsExactly(episodes, ride) {
  const can = new Array(ride + 1).fill(false);
  can[0] = true;                                         //@ begin
  for (const length of episodes) {                       //@ episode
    for (let total = ride; total >= length; total--) {   //@ look
      if (can[total - length]) can[total] = true;        //@ look mark
    }
    if (can[ride]) return true;                          //@ full
  }
  return false;                                          //@ never
}
` } }],
}
