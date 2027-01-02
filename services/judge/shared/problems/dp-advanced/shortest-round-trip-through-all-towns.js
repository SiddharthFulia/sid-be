// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const both = (...half) => {
  const n = half.length + 1
  return upTo(n).map((a) => upTo(n).map((b) => (a === b ? 0 : half[Math.min(a, b)][Math.abs(a - b) - 1])))
}
export default {
  level: 'hard',
  sections: ['shortest-paths', 'backtracking'],
  call: {
    name: 'shortestTrip',
    takes: { minutes: { type: 'int[][]', label: 'Minutes from town to town', min: 0, max: 1000, least: 2, upTo: 13, most: 5 } },
    gives: 'int',
    valid: ({ minutes }) => (minutes.some((row) => row.length !== minutes.length) ? 'Minutes: there have to be as many columns as rows, one for each town.'
      : minutes.some((row, a) => row[a] !== 0) ? 'Minutes: from a town to itself it has to be 0.'
        : minutes.some((row, a) => row.some((m, b) => m !== minutes[b][a])) ? 'Minutes: each way has to take as long as the way back.' : undefined),
  },
  examples: [
    { in: { minutes: both([7, 4, 10], [6, 9], [8]) }, out: 28, why: 'From A to B, D, C and home: 7 + 9 + 8 + 4 = 28. The other two rounds take 29 and 31 minutes.' },
    { in: { minutes: both([5, 9], [3]) }, out: 17, why: 'With three towns there is only one round, in one direction or the other: 5 + 3 + 9.' },
    { in: { minutes: both([1, 1, 20], [20, 20], [20]) }, out: 42, why: 'B and C are close to A, but between any other two towns it takes 20 minutes. A may not be visited in between, so 1 + 20 + 20 + 1.' },
  ],
  hidden: [
    { name: 'Two towns, there and back', in: { minutes: both([6]) }, breaks: 'Code that forgets the way home: that would be 6.' },
    { name: 'All roads are equally long', in: { minutes: both([5, 5, 5], [5, 5], [5]) }, breaks: 'Code that drives one road too few: a round through four towns takes four roads.' },
    { name: 'The last way home is expensive', in: { minutes: both([1, 2, 9], [1, 2], [1]) }, breaks: 'Code that adds the way home only after the choice.', catches: ['Always drives to the nearest town that is open', 'Adds the way home only after the choice'] },
    { name: 'Five towns in a circle', in: { minutes: both([2, 9, 9, 3], [2, 9, 9], [2, 9], [2]) }, breaks: 'Code that counts on a cheap way home: four roads of this round take 2 minutes, the last one takes 3.' },
    { name: 'Two groups far apart', in: { minutes: both([1, 30, 31, 2], [32, 33, 3], [1, 34], [35]) }, breaks: 'Code that always drives to the nearest town that is open.', catches: ['Always drives to the nearest town that is open', 'Drives through towns that were visited before'] },
    { name: 'A detour would be shorter', in: { minutes: both([2, 50, 3], [2, 60], [40]) }, breaks: 'Code that drives through towns that were visited before.', catches: ['Drives through towns that were visited before'] },
    { name: 'Some roads take no time', in: { minutes: both([0, 4, 7], [3, 0], [0]) }, breaks: 'Code that drives through towns that were visited before.', catches: ['Drives through towns that were visited before'] },
    { name: 'The dearest road of all', in: { minutes: both([1000, 1], [2]) }, breaks: 'Code that drives through towns that were visited before.', catches: ['Drives through towns that were visited before'] },
    { name: 'One town far away', in: { minutes: both([3, 4, 20, 5], [2, 21, 6], [19, 3], [22]) }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Town by town is not enough', in: { minutes: both([6, 1, 8, 3], [7, 2, 9], [9, 8], [1]) }, breaks: 'Code that puts each town in where it costs least at that moment.', catches: ['Puts each town in where it costs least at that moment'] },
    { name: 'Random, size 13', size: 13, make: 'random', breaks: 'Ways that are right but too slow. “Try every order of the towns” runs out of time here.', catches: ['every-order', 'Always drives to the nearest town that is open', 'Adds the way home only after the choice', 'Drives through towns that were visited before', 'Puts each town in where it costs least at that moment'] },
    { name: 'Hardest, size 13', size: 13, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every order of the towns” runs out of time here.', catches: ['every-order', 'Puts each town in where it costs least at that moment'] },
  ],
  random: (r, n) => {
    const size = n ?? r.pick([3, 4, 4, 5, 5]), most = n ? 100 : r.pick([9, 20])
    return { minutes: both(...upTo(size - 1).map((a) => r.ints(size - 1 - a, 1, most))) }
  },
  worst: (n) => ({ minutes: both(...upTo(n - 1).map((a) => upTo(n - 1 - a).map((k) => 10 + ((a * 31 + (a + k + 1) * 47 + a * k * 13) % 90)))) }),
  approaches: [{ code: { js: `
function shortestTrip(minutes) {
  const n = minutes.length, full = (1 << n) - 1;
  const best = Array.from({ length: full + 1 }, () => new Array(n).fill(Infinity));
  best[1][0] = 0;                                //@ begin
  for (let visited = 1; visited < full; visited += 2) {
    for (let last = 0; last < n; last++) {
      const way = best[visited][last];
      if (way === Infinity) continue;
      for (let town = 1; town < n; town++) {
        if (visited >> town & 1) continue;
        const next = visited | 1 << town;        //@ go
        best[next][town] = Math.min(best[next][town], way + minutes[last][town]);   //@ keep
      }
    }
  }
  let least = Infinity;
  for (let last = 1; last < n; last++) {
    least = Math.min(least, best[full][last] + minutes[last][0]);   //@ home
  }
  return least;
}
` } }],
}
