// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const ranksOf = (lists) => lists.map((row) => { const rank = Array(row.length); row.forEach((x, i) => { rank[x] = i }); return rank })
function coupleIn(place, apprentices, workshops) {
  const wish = ranksOf(apprentices), rank = ranksOf(workshops), owner = Array(place.length)
  place.forEach((w, a) => { owner[w] = a })
  for (const a of upTo(place.length)) for (const w of upTo(place.length)) if (wish[a][w] < wish[a][place[a]] && rank[w][a] < rank[w][owner[w]]) return [a, w]
  return null
}
export default {
  level: 'medium',
  call: {
    name: 'stablePairs',
    takes: {
      apprentices: { type: 'int[][]', label: 'Wishes of the apprentices', min: 0, max: 199, least: 1, upTo: 200, most: 5 },
      workshops: { type: 'int[][]', label: 'Wishes of the workshops', min: 0, max: 199, least: 1, upTo: 200, most: 5 },
    },
    gives: 'int[]',
    valid({ apprentices, workshops }) {
      const n = apprentices.length, full = (row) => row.length === n && new Set(row).size === n && row.every((x) => x < n)
      if (workshops.length !== n) return `There have to be as many workshops as apprentices, not ${workshops.length} and ${n}.`
      const a = apprentices.findIndex((row) => !full(row)), w = workshops.findIndex((row) => !full(row))
      if (a >= 0) return `Apprentice ${a} has to list each workshop from 0 to ${n - 1} once.`
      if (w >= 0) return `Workshop ${w} has to list each apprentice from 0 to ${n - 1} once.`
    },
  },
  same: (got, want, { apprentices, workshops }) => Array.isArray(got) && got.length === want.length && new Set(got).size === want.length && got.every((w) => Number.isInteger(w) && w >= 0 && w < want.length) && !coupleIn(got, apprentices, workshops),
  examples: [
    { in: { apprentices: [[3, 1, 2, 0], [1, 3, 2, 0], [1, 0, 3, 2], [3, 2, 0, 1]], workshops: [[2, 0, 1, 3], [2, 1, 3, 0], [3, 1, 0, 2], [2, 1, 0, 3]] }, out: [0, 3, 1, 2], why: 'Apprentice 0 only gets the last choice. But workshops 3, 1 and 2 all have somebody they like better, so nobody breaks up a pair.' },
    { in: { apprentices: [[0, 1], [1, 0]], workshops: [[1, 0], [0, 1]] }, out: [0, 1], why: 'Both apprentices have their favourite, so they want no change. [1, 0] is right as well: there both workshops have theirs.' },
    { in: { apprentices: [[2, 0, 1], [2, 0, 1], [2, 0, 1]], workshops: [[1, 2, 0], [1, 2, 0], [1, 2, 0]] }, out: [1, 2, 0], why: 'All agree. The most wanted apprentice 1 gets the most wanted workshop 2, apprentice 2 the next one, and apprentice 0 what is left.' },
  ],
  hidden: [
    { name: 'One of each', in: { apprentices: [[0]], workshops: [[0]] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Everybody gets the favourite', in: { apprentices: [[2, 0, 1], [0, 1, 2], [1, 2, 0]], workshops: [[1, 0, 2], [2, 1, 0], [0, 2, 1]] }, breaks: 'Code that only works when somebody is turned down. Here every first wish comes true at once.' },
    { name: 'Wishes that go round in a circle', in: { apprentices: [[0, 1, 2], [1, 2, 0], [2, 0, 1]], workshops: [[1, 2, 0], [2, 0, 1], [0, 1, 2]] }, breaks: 'Code in which the workshops ask instead of the apprentices. They would get their own favourites, and the answer is another one.' },
    { name: 'All apprentices want the same', in: { apprentices: [[1, 3, 0, 2], [1, 3, 0, 2], [1, 3, 0, 2], [1, 3, 0, 2]], workshops: [[0, 1, 2, 3], [3, 2, 1, 0], [1, 0, 3, 2], [2, 3, 0, 1]] }, breaks: 'Code that always gives the place to the last one who asks.', catches: ['First come, first served', 'The last one who asks always gets the place'] },
    { name: 'All workshops want the same', in: { apprentices: [[0, 1, 2, 3], [0, 2, 1, 3], [3, 0, 1, 2], [0, 3, 2, 1]], workshops: [[3, 1, 0, 2], [3, 1, 0, 2], [3, 1, 0, 2], [3, 1, 0, 2]] }, breaks: 'Code that reads the list of a workshop as if it were a table of ranks.', catches: ['First come, first served', 'Reads the list of a workshop as if it were a table of ranks'] },
    { name: 'The last one pushes out all others', in: { apprentices: [[0, 1, 2, 3, 4], [1, 2, 3, 4, 0], [2, 3, 4, 0, 1], [3, 4, 0, 1, 2], [0, 1, 2, 3, 4]], workshops: [[4, 0, 1, 2, 3], [0, 1, 2, 3, 4], [1, 2, 3, 4, 0], [2, 3, 4, 0, 1], [3, 4, 0, 1, 2]] }, breaks: 'Code that gives the place to whoever comes first.', catches: ['First come, first served', 'Reads the list of a workshop as if it were a table of ranks'] },
    { name: 'The smallest sum is the wrong pair', in: { apprentices: [[1, 0, 2], [2, 1, 0], [0, 1, 2]], workshops: [[0, 2, 1], [1, 2, 0], [0, 1, 2]] }, breaks: 'Code that joins those first whose two places in the lists have the smallest sum.', catches: ['Joins those first whose two places in the lists have the smallest sum'] },
    { name: 'Random, size 200', size: 200, make: 'random', breaks: 'Ways that are right but too slow. “Try every arrangement and look for a couple” runs out of time here.', catches: ['try-every-arrangement', 'First come, first served', 'Reads the list of a workshop as if it were a table of ranks', 'The last one who asks always gets the place', 'Joins those first whose two places in the lists have the smallest sum'] },
    { name: 'Hardest, size 200', size: 200, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every arrangement and look for a couple” runs out of time here.', catches: ['try-every-arrangement', 'First come, first served'] },
  ],
  random(r, n) {
    // Now and then most of them have a similar taste, so that many ask the same
    const size = n || r.int(2, 5), row = (alike) => (alike ? upTo(size).map((x) => [x + r.int(0, 2), r.int(0, 99), x]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map((x) => x[2]) : r.shuffle(upTo(size)))
    const one = r.chance(0.5), two = r.chance(0.3)
    return { apprentices: upTo(size).map(() => row(one)), workshops: upTo(size).map(() => row(two)) }
  },
  worst: (n) => ({ apprentices: upTo(n).map(() => upTo(n)), workshops: upTo(n).map(() => upTo(n).reverse()) }),
  approaches: [{ code: { js: `
function stablePairs(apprentices, workshops) {
  const n = apprentices.length;
  const rank = Array.from({ length: n }, () => Array(n).fill(0));
  for (let w = 0; w < n; w++) {
    workshops[w].forEach((a, i) => { rank[w][a] = i; });   //@ table
  }

  const next = Array(n).fill(0);
  const taken = Array(n).fill(-1);
  for (let start = 0; start < n; start++) {
    let a = start;
    while (a >= 0) {
      const w = apprentices[a][next[a]];       //@ ask
      next[a]++;
      const old = taken[w];
      if (old < 0 || rank[w][a] < rank[w][old]) {   //@ ask
        taken[w] = a;                          //@ take
        a = old;                               //@ take
      }
    }
  }

  const place = Array(n);
  for (let w = 0; w < n; w++) place[taken[w]] = w;   //@ done
  return place;
}
` } }],
}
