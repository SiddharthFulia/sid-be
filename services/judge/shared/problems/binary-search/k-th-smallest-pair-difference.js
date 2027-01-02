// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const pairsOf = (n) => (n * (n - 1)) / 2
export default {
  level: 'hard',
  sections: ['two-pointers', 'sorting'],
  call: {
    name: 'kthGap',
    takes: {
      strengths: { type: 'int[]', label: 'Strengths of the players', min: 0, max: 1000000, least: 2, upTo: 100000, most: 7 },
      k: { type: 'long', label: 'Which game, k', min: 1, max: 4999950000, most: 21 },
    },
    gives: 'int',
    valid: ({ strengths, k }) => k > pairsOf(strengths.length) ? `Which game, k: ${strengths.length} players make ${pairsOf(strengths.length) === 1 ? 'only 1 game' : `only ${pairsOf(strengths.length)} games`}.` : undefined,
  },
  examples: [
    { in: { strengths: [14, 3, 8, 20, 10, 9], k: 8 }, out: 6, why: 'In rising order the differences begin with 1, 1, 2, 4, 5, 5, 6, 6 and 6. The eighth is 6.' },
    { in: { strengths: [5, 1, 5, 5], k: 3 }, out: 0, why: 'The three players of strength 5 play three games among each other, all with difference 0.' },
    { in: { strengths: [30, 70], k: 1 }, out: 40, why: 'Two players make a single game.' },
  ],
  hidden: [
    { name: 'All equally strong', in: { strengths: [7, 7, 7, 7], k: 6 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The closest game', in: { strengths: [40, 10, 25, 32], k: 1 }, breaks: 'Code that counts the games with a smaller difference only.', catches: ['Counts the games with a smaller difference only'] },
    { name: 'The most uneven game', in: { strengths: [40, 10, 25, 32], k: 6 }, breaks: 'Code that looks only at neighbours in the sorted list.', catches: ['Looks only at neighbours in the sorted list'] },
    { name: 'Two groups far apart', in: { strengths: [1, 2, 3, 51, 52, 53], k: 7 }, breaks: 'Code that counts games with the same difference only once.', catches: ['Counts games with the same difference only once', 'Counts the games with a smaller difference only'] },
    { name: 'The last one inside the groups', in: { strengths: [1, 2, 3, 51, 52, 53], k: 6 }, breaks: 'Code that stops at the first guess with exactly k games.', catches: ['Looks only at neighbours in the sorted list', 'Counts games with the same difference only once', 'Stops at the first guess with exactly k games', 'Counts the games with a smaller difference only'] },
    { name: 'Even steps', in: { strengths: [2, 4, 6, 8, 10], k: 5 }, breaks: 'Code that counts games with the same difference only once, or that looks only at neighbours in the sorted list.', catches: ['Looks only at neighbours in the sorted list', 'Counts games with the same difference only once', 'Counts the games with a smaller difference only'] },
    { name: 'Differences with gaps between them', in: { strengths: [0, 1, 10, 100], k: 4 }, breaks: 'Code that stops at the first guess with exactly k games, or that counts the games with a smaller difference only.', catches: ['Stops at the first guess with exactly k games', 'Counts the games with a smaller difference only'] },
    { name: 'Numbers with one, two and three digits', in: { strengths: [100, 9, 10, 95], k: 2 }, breaks: 'Code that stops at the first guess with exactly k games, or that counts the games with a smaller difference only.', catches: ['Stops at the first guess with exactly k games', 'Counts the games with a smaller difference only'] },
    { name: 'Weakest and strongest', in: { strengths: [1000000, 0, 999999], k: 3 }, breaks: 'Code that looks only at neighbours in the sorted list.', catches: ['Looks only at neighbours in the sorted list'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Write down all differences and sort them” runs out of time here.', catches: ['all-differences', 'Looks only at neighbours in the sorted list', 'Counts the games with a smaller difference only'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Write down all differences and sort them” runs out of time here.', catches: ['all-differences', 'Looks only at neighbours in the sorted list', 'Counts the games with a smaller difference only'] },
    { name: 'Largest size, the last game', size: 100000, make: (r, n) => ({ strengths: r.ints(n, 0, 1000000), k: (n * (n - 1)) / 2 }), breaks: 'A count of pairs in 32-bit numbers. There are almost 5 billion pairs, and here the last one is asked for.', catches: ['closest-games-first', 'all-differences'] },
  ],
  random(r, n) {
    if (!n) { const size = r.int(2, 6); return { strengths: r.ints(size, 0, r.pick([5, 12, 30])), k: r.int(1, pairsOf(size)) } }
    return { strengths: r.ints(n, 0, 1000000), k: r.int(1, n > 2000 ? 5 * n : pairsOf(n)) }
  },
  worst: (n) => ({ strengths: range(0, n).map((i) => (i * 7919) % 1000003 % 1000001), k: Math.min(pairsOf(n), 4 * n) }),
  approaches: [{ code: { js: `
function kthGap(strengths, k) {
  const players = [...strengths].sort((a, b) => a - b);   //@ begin
  let lo = -1, hi = players.at(-1) - players[0];   //@ begin
  while (hi - lo > 1) {
    const gap = Math.floor((lo + hi) / 2);
    if (countGames(players, gap) >= k) hi = gap;   //@ enough
    else lo = gap;                            //@ few
  }
  return hi;                                  //@ done
}

function countGames(players, gap) {
  let count = 0, left = 0;
  for (let right = 0; right < players.length; right++) {
    while (players[right] - players[left] > gap) {
      left++;                                 //@ drop
    }
    count += right - left;                    //@ add
  }
  return count;
}
` } }],
}
