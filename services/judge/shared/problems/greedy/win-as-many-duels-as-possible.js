// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const all = (list) => list.map((_, i) => i)
const winsOf = (mine, theirs) => all(mine).filter((i) => mine[i] > theirs[i])
const upwards = (list) => [...list].sort((a, b) => a - b)
const mostWins = (mine, theirs) => { const other = upwards(theirs); return upwards(mine).reduce((k, m) => (m > other[k] ? k + 1 : k), 0) }
export default {
  level: 'medium',
  sections: ['two-pointers'],
  call: {
    name: 'bestLineup',
    takes: {
      mine: { type: 'int[]', label: 'My players', min: 1, max: 100000, least: 1, upTo: 10000, most: 7 },
      theirs: { type: 'int[]', label: 'Their line-up', min: 1, max: 100000, least: 1, upTo: 10000, most: 7 },
    },
    gives: 'int[]',
    valid({ mine, theirs }) {
      if (mine.length !== theirs.length) return `There are ${mine.length} players on one side and ${theirs.length} on the other. Both teams need the same number.`
    },
  },
  examples: [
    { in: { mine: [2, 4, 5, 1, 8], theirs: [9, 4, 3, 7, 6] }, out: [1, 5, 4, 8, 2], why: 'Duels 1, 2 and 3 are won. The 9 cannot be beaten, so the 1 plays there. Strongest against strongest would win none.' },
    { in: { mine: [3, 5, 7], theirs: [5, 7, 3] }, out: [7, 3, 5], why: 'Both teams are equally strong, and still two duels are won. Setting equals against equals would give three draws.' },
    { in: { mine: [6, 4, 2], theirs: [9, 5, 3] }, out: [2, 6, 4], why: 'Give up the first duel with the weakest player, and win the other two.' },
  ],
  cases: [
    { name: 'One duel, won', in: { mine: [5], theirs: [4] } },
    { name: 'One duel, a draw', in: { mine: [4], theirs: [4] } },
    { name: 'No chance', in: { mine: [1, 2, 3], theirs: [7, 8, 9] } },
    { name: 'All can be won', in: { mine: [9, 7, 8], theirs: [3, 6, 5] } },
    { name: 'All equally strong', in: { mine: [5, 5, 5], theirs: [5, 5, 5] } },
    { name: 'One strong player', in: { mine: [1, 9, 1, 1], theirs: [2, 3, 8, 4] } },
    { name: 'Two strong ones on the other side', in: { mine: [6, 3, 5, 4], theirs: [2, 9, 3, 9] } },
    { name: 'Many equal numbers', in: { mine: [3, 3, 4, 4, 2], theirs: [3, 4, 3, 2, 3] } },
    { name: 'The largest and the smallest strength', in: { mine: [100000, 1], theirs: [99999, 100000] } },
  ],
  same(got, want, { mine, theirs }) {
    return Array.isArray(got) && got.length === mine.length && upwards(got).join() === upwards(mine).join() && winsOf(got, theirs).length === mostWins(mine, theirs)
  },
  large: [1000, 10000],
  random(r, n = r.int(3, 6)) {
    const high = n > 6 ? 100000 : 9
    return { mine: r.ints(n, 1, high), theirs: r.ints(n, 1, high) }
  },
  worst: (n) => ({ mine: Array.from({ length: n }, (_, i) => 1 + ((i * 7919) % n)), theirs: Array.from({ length: n }, (_, i) => 1 + ((i * 104729) % n)) }),
  approaches: [{ code: { js: `
function bestLineup(mine, theirs) {
  const own = [...mine].sort((a, b) => a - b);               //@ sort
  const order = theirs.map((_, d) => d).sort((a, b) => theirs[b] - theirs[a]);       //@ sort
  const lineup = new Array(theirs.length);
  let weak = 0, strong = own.length - 1;
  for (const d of order) {
    if (own[strong] > theirs[d]) {                           //@ ask
      lineup[d] = own[strong];                               //@ win
      strong--;                                              //@ win
    } else {
      lineup[d] = own[weak];                                 //@ lose
      weak++;                                                //@ lose
    }
  }
  return lineup;                                             //@ end
}
` } }],
}
