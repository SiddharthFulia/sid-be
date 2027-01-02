// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const sumOf = (list) => list.reduce((a, b) => a + b, 0)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'mostInTheHat',
    takes: {
      coins: { type: 'int[]', label: 'Coins in each minute', min: 0, max: 1000, least: 1, upTo: 300000, most: 9 },
      drill: { type: 'int[]', label: 'Drill running, 1 or 0', min: 0, max: 1, least: 1, upTo: 300000, most: 9 },
      k: { type: 'int', label: 'Minutes with loudspeaker k', min: 1, max: 300000, most: 12 },
    },
    gives: 'int',
    valid: ({ coins, drill }) => (coins.length !== drill.length ? `Coins and drill need the same number of minutes. Now they have ${coins.length} and ${drill.length}.` : undefined),
  },
  examples: [
    { in: { coins: [7, 9, 6, 7, 7, 2, 3], drill: [1, 0, 0, 0, 1, 1, 1], k: 3 }, out: 34, why: 'The quiet minutes bring 9 + 6 + 7 = 22 anyway. The loudspeaker is best in the last three minutes and saves 7 + 2 + 3 = 12 more.' },
    { in: { coins: [5, 8, 1], drill: [0, 0, 0], k: 1 }, out: 14, why: 'The drill never runs, so nothing is lost and nothing can be saved.' },
    { in: { coins: [4, 6], drill: [1, 1], k: 5 }, out: 10, why: 'The loudspeaker lasts longer than he plays. Everything is saved.' },
  ],
  hidden: [
    { name: 'One loud minute', in: { coins: [9], drill: [1], k: 1 }, breaks: 'A loop that needs a second place for the loudspeaker. There is one, and it saves everything.', catches: ['Leaves out the last place'] },
    { name: 'Never a drill', in: { coins: [3, 1, 4, 2], drill: [0, 0, 0, 0], k: 2 }, breaks: 'Adding the best window on top although nothing was lost. The quiet minutes are counted twice then.', catches: ['Counts quiet minutes twice', 'Counts only the window'] },
    { name: 'A drill all the time', in: { coins: [2, 6, 5, 1, 4], drill: [1, 1, 1, 1, 1], k: 2 }, breaks: 'Beginning the total with the coins of a quiet minute. There is none here, and all 11 coins come from the loudspeaker.' },
    { name: 'Rich minutes that are safe', in: { coins: [9, 8, 2, 3, 1], drill: [0, 0, 1, 1, 0], k: 2 }, breaks: 'Putting the loudspeaker where most coins are. 9 and 8 are safe anyway, and 2 + 3 stay lost.', catches: ['Goes where most coins fall'] },
    { name: 'The best ones are far apart', in: { coins: [8, 1, 1, 1, 8], drill: [1, 1, 1, 1, 1], k: 2 }, breaks: 'Switching the loudspeaker on twice. It saves only minutes in a row, so 8 + 1 is the most.', catches: ['Saves the k best minutes'] },
    { name: 'The largest loss stands alone', in: { coins: [6, 2, 0, 5, 4], drill: [1, 0, 1, 1, 1], k: 2 }, breaks: 'Starting at the largest lost minute. 5 and 4 together are more than the 6.', catches: ['Starts at the largest loss'] },
    { name: 'The end counts', in: { coins: [1, 1, 1, 7], drill: [1, 0, 1, 1], k: 2 }, breaks: 'Ending one place too early. The best two minutes are the last two.', catches: ['Leaves out the last place'] },
    { name: 'Longer than he plays', in: { coins: [5, 3, 6], drill: [1, 0, 1], k: 9 }, breaks: 'Waiting until the window is full. It never is, and still the loudspeaker saves every minute.', catches: ['Waits for a full window'] },
    { name: 'Nobody gives anything', in: { coins: [0, 0, 0], drill: [1, 0, 1], k: 1 }, breaks: 'Beginning with a best value that is too large, or dividing by the total. The answer is 0.' },
    { name: 'Largest size, by chance', size: 300000, make: 'random', breaks: 'Adding up 150,000 minutes again for each of the 150,001 places.', catches: ['each-place-anew'] },
    { name: 'Largest size, the drill never stops', size: 300000, make: (r, n) => ({ coins: Array(n).fill(1000), drill: Array(n).fill(1), k: n >> 1 }), want: ({ k }) => 1000 * k, breaks: 'Beginning each place from nothing, although all of them save the same.', catches: ['each-place-anew'] },
    { name: 'Largest size, it lasts all day', size: 300000, make: (r, n) => ({ coins: r.ints(n, 0, 1000), drill: r.list(n, () => r.int(0, 1)), k: 300000 }), want: ({ coins }) => sumOf(coins), breaks: 'Leaving out the only place there is. Everything is saved here.', catches: ['Leaves out the last place'] },
  ],
  random: (r, n = r.int(1, 9)) => (n > 10 ? { coins: r.ints(n, 0, 1000), drill: r.list(n, () => r.int(0, 1)), k: n >> 1 } : { coins: r.ints(n, 0, r.pick([3, 9])), drill: r.list(n, () => (r.chance(0.6) ? 1 : 0)), k: r.int(1, n + 1) }),
  worst: (n) => ({ coins: range(0, n).map((i) => (i * 7919) % 1001), drill: range(0, n).map((i) => (i % 3 ? 1 : 0)), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function mostInTheHat(coins, drill, k) {
  let safe = 0, saved = 0, best = 0;                 //@ begin
  for (let i = 0; i < coins.length; i++) {
    if (drill[i] === 1) saved += coins[i];           //@ loud
    else safe += coins[i];                           //@ quiet
    if (i >= k && drill[i - k] === 1) saved -= coins[i - k];  //@ leave
    best = Math.max(best, saved);                    //@ best
  }
  return safe + best;                                //@ end
}
` } }],
}
