// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const FIRST = '1,4,3,1,4,5,1,0,0,5,5,2'
const map = (n, games, more = {}) => ({ nodes: upTo(n), edges: games, ...(String(games) === FIRST ? { pos: [[1.75, 1.2], [0.9, 0.6], [3.5, 0.6], [0, 0.6], [1.75, 0], [2.6, 0.6]] } : {}), ...more })
const nextOf = (n, games) => { const next = upTo(n).map(() => []); for (const [a, b] of games) next[a].push(b); return next }
export default {
  level: 'medium',
  call: {
    name: 'certainPlaces',
    takes: {
      n: { type: 'int', label: 'Players', min: 1, max: 2000, most: 6 },
      games: { type: 'int[][]', label: 'Bouts (winner, loser)', min: 0, max: 1999, least: 0, upTo: 10000, most: 9 },
    },
    gives: 'int',
    valid({ n, games }) {
      if (games.some((g) => g.length !== 2)) return 'Each bout needs a winner and a loser, such as [0, 3].'
      const no = games.flat().find((x) => x >= n)
      if (no !== undefined) return `There is no player ${no}. With ${n} players the last one is ${n - 1}.`
      if (games.some(([a, b]) => a === b)) return 'A bout needs two different players.'
      const next = nextOf(n, games), open = Array(n).fill(0)
      for (const [, b] of games) open[b]++
      const free = upTo(n).filter((i) => !open[i])
      for (const p of free) for (const q of next[p]) if (--open[q] === 0) free.push(q)
      if (free.length < n) return 'These results contradict each other: following the winners, you go round in a circle.'
    },
  },
  examples: [
    { in: { n: 6, games: [[1, 4], [3, 1], [4, 5], [1, 0], [0, 5], [5, 2]] }, out: 4, why: 'The ranking is 3, 1, then 0 and 4 in some order, then 5 and 2. Only 0 and 4 could change places.' },
    { in: { n: 4, games: [[0, 1], [2, 3]] }, out: 0, why: 'Nobody knows how the first two compare with the other two. Every player could have several places.' },
    { in: { n: 3, games: [[2, 1], [1, 0], [2, 0]] }, out: 3, why: 'There is only one ranking: 2, 1, 0. The third bout tells nothing new.' },
  ],
  cases: [
    { name: 'One player', in: { n: 1, games: [] } },
    { name: 'No bouts', in: { n: 3, games: [] } },
    { name: 'A chain, told in the wrong order', in: { n: 5, games: [[1, 4], [4, 2], [0, 3], [3, 1]] } },
    { name: 'One player has never wrestled', in: { n: 4, games: [[0, 1], [1, 2]] } },
    { name: 'Only the best one is certain', in: { n: 4, games: [[2, 0], [2, 1], [2, 3], [0, 1]] } },
    { name: 'Only the last one is certain', in: { n: 5, games: [[0, 4], [1, 4], [2, 3], [3, 4]] } },
    { name: 'The same bout three times', in: { n: 3, games: [[1, 0], [1, 0], [1, 0], [0, 2]] } },
    { name: 'A side branch in the middle', in: { n: 5, games: [[0, 1], [1, 2], [2, 3], [0, 4]] } },
    { name: 'Two pairs behind each other', in: { n: 6, games: [[0, 2], [1, 2], [2, 3], [3, 4], [3, 5]] } },
    { name: 'A shortcut past the middle', in: { n: 5, games: [[4, 3], [3, 2], [2, 1], [1, 0], [4, 1], [3, 0]] } },
  ],
  large: [100, 2000],
  random(r, n = r.int(2, 6)) {
    const big = n > 8, rank = r.shuffle(upTo(n)), games = []
    if (big) { for (let i = 1; i < n; i++) if (r.chance(0.8)) games.push([i - 1, i]); while (games.length < 4 * n) { const a = r.int(0, n - 2), b = r.int(a + 1, Math.min(n - 1, a + 6)); games.push([a, b]) } } else for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (games.length < 9 && r.chance(b === a + 1 ? 0.75 : 0.3)) games.push([a, b])
    return { n, games: r.shuffle(games).map(([a, b]) => [rank[a], rank[b]]) }
  },
  worst(n) {
    const chain = upTo(n - 1).filter((i) => i % 7 !== 3).map((i) => [i, i + 1])
    return { n, games: [...chain, ...upTo(5 * n - chain.length).map((i) => [i % (n - 9), (i % (n - 9)) + 2 + (i % 5)])] }
  },
  approaches: [{ code: { js: `
function certainPlaces(n, games) {
  const weaker = strikeOff(n, games);
  const stronger = strikeOff(n, games.map(([winner, loser]) => [loser, winner]));
  let certain = 0;
  for (let p = 0; p < n; p++) if (weaker[p] + stronger[p] === n - 1) certain++;   //@ end
  return certain;                                 //@ end
}

function strikeOff(n, pairs) {
  const after = Array.from({ length: n }, () => []), above = Array(n).fill(0);
  for (const [first, second] of pairs) {
    after[first].push(second);
    above[second]++;
  }

  const sure = Array(n).fill(-n), waiting = [];
  for (let p = 0; p < n; p++) if (above[p] === 0) waiting.push(p);   //@ start
  for (let taken = 0; taken < waiting.length; taken++) {
    const p = waiting[taken];                     //@ strike
    const left = n - taken - 1;                   //@ strike
    if (taken === waiting.length - 1) sure[p] = left;   //@ alone
    for (const other of after[p]) {
      if (--above[other] === 0) waiting.push(other);
    }
  }
  return sure;
}
` } }],
}
