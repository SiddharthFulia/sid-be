// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const MOST = 2000000000
function measured(n, pieces, hops = false) {
  const next = range(0, pieces.length + 1).map(() => [])
  for (const [a, b, x] of pieces) { next[a].push([b, hops ? 1 : x]); next[b].push([a, hops ? 1 : x]) }
  return range(0, n).map((i) => {
    const far = Array(next.length).fill(-1), open = [i]
    far[i] = 0
    for (const v of open) for (const [w, x] of next[v]) if (far[w] < 0) { far[w] = far[v] + x; open.push(w) }
    return far.slice(0, n)
  })
}
function laid(r, n, { old = 0.3, last = Infinity, most = 9, ends = false } = {}) {
  const lines = [[0, 1]], forks = []
  for (let v = 2; v < n; v++) {
    if (forks.length && r.chance(old)) { lines.push([r.pick(forks), v]); continue }
    const k = r.int(Math.max(0, lines.length - last), lines.length - 1), [a, b] = lines[k], fork = n + forks.length
    forks.push(fork)
    lines[k] = [a, fork]
    lines.push([fork, v], [fork, b])
  }
  const names = ends ? [0, ...r.shuffle(range(1, n))] : r.shuffle(range(0, n)), name = (v) => (v < n ? names[v] : v)
  const bare = lines.map(([a, b]) => [name(a), name(b), 1])
  const long = most > 9 ? Math.floor(most / Math.max(...measured(n, bare, true).map((row) => Math.max(...row)))) : most
  return bare.map(([a, b]) => [a, b, r.int(most > 9 ? Math.ceil(long / 2) : 1, long)])
}
const tableOf = (r, n, how) => measured(n, laid(r, n, how))
function onTheWay(r, n, how) {
  const pieces = laid(r, n, how), ends = pieces.filter(([a, b]) => a < n || b < n)
  r.pick(ends)[2] = 0
  return measured(n, pieces)
}
function spoiled(r, n, how) {
  const pieces = laid(r, n, how), table = measured(n, pieces), hops = measured(n, pieces, true)
  let a = 0, b = 1
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (hops[i][j] > hops[a][b]) { a = i; b = j }
  table[a][b] = table[b][a] += 2
  return table
}
function possible(table) {
  const n = table.length
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
    if (i === j || j === k || i === k) continue
    if (table[i][j] + table[j][k] <= table[i][k] || (table[i][j] + table[j][k] + table[i][k]) % 2) return false
    for (let l = 0; l < n; l++) if (l !== i && l !== j && l !== k) { const s = [table[i][j] + table[k][l], table[i][k] + table[j][l], table[i][l] + table[j][k]].sort((a, b) => a - b); if (s[1] !== s[2]) return false }
  }
  return true
}
const FIRST = [[0, 11, 7, 14, 8], [11, 0, 14, 21, 15], [7, 14, 0, 15, 9], [14, 21, 15, 0, 10], [8, 15, 9, 10, 0]]
export default {
  level: 'very hard',
  sections: ['graph-search'],
  call: {
    name: 'findCable',
    takes: { table: { type: 'int[][]', label: 'Lengths between the stations', min: 0, max: MOST, least: 2, upTo: 300, most: 6 } },
    gives: 'int[][]',
    valid({ table }) {
      const n = table.length
      if (table.some((row) => row.length !== n)) return `The table has ${n} rows, so each row needs ${n} numbers.`
      for (let i = 0; i < n; i++) {
        if (table[i][i] !== 0) return `From station ${i} to itself it has to be 0.`
        for (let j = 0; j < i; j++) { if (table[i][j] < 1) return `Between the stations ${j} and ${i} there has to be at least 1.`; if (table[i][j] !== table[j][i]) return `Between ${j} and ${i} both directions need the same length.` }
      }
    },
  },
  same(got, want, { table }) {
    const n = table.length
    if (!Array.isArray(got)) return false
    if (!(n <= 12 ? possible(table) : want.length)) return got.length === 0
    const nodes = got.length + 1, ends = Array(nodes).fill(0)
    if (nodes < n || nodes > 2 * n) return false
    for (const piece of got) {
      if (!Array.isArray(piece) || piece.length !== 3 || !piece.every(Number.isInteger)) return false
      const [a, b, x] = piece
      if (a < 0 || b < 0 || a >= nodes || b >= nodes || a === b || x < 1) return false
      ends[a]++
      ends[b]++
    }
    if (ends.some((k, v) => (v < n ? k !== 1 : k < 3))) return false
    return measured(n, got).every((row, i) => row.every((x, j) => x === table[i][j]))
  },
  examples: [
    { in: { table: FIRST }, out: [[0, 5, 2], [5, 6, 1], [6, 7, 3], [7, 4, 2], [7, 3, 8], [6, 2, 4], [5, 1, 9]], why: 'Here 5, 6 and 7 are forks. From 1 to 3 the way is 9 + 1 + 3 + 8 = 21, as in the table, and all others fit as well.' },
    { in: { table: [[0, 3, 4], [3, 0, 4], [4, 4, 0]] }, out: [], why: 'The three ways would have to meet 1.5 from station 0. All pieces have whole lengths, so that is not possible.' },
    { in: { table: [[0, 6, 8, 8], [6, 0, 10, 8], [8, 10, 0, 6], [8, 8, 6, 0]] }, out: [], why: 'Seen from 0, the ways to 1 and 3 part after 3, and those to 2 and 3 after 5. So 1 and 2 would have to part after 3 too, but by the table they do after 2.' },
    { in: { table: [[0, 5, 3, 7], [5, 0, 4, 8], [3, 4, 0, 6], [7, 8, 6, 0]] }, out: [[0, 4, 2], [4, 3, 5], [4, 2, 1], [4, 1, 3]], why: 'All four pieces meet at the same fork.' },
  ],
  hidden: [
    { name: 'Two stations', in: { table: [[0, 7], [7, 0]] }, breaks: 'Looking for a fork in any case. Here one piece connects both stations.' },
    { name: 'Five pieces at one fork', in: { table: [[0, 5, 10, 6, 7], [5, 0, 7, 3, 4], [10, 7, 0, 8, 9], [6, 3, 8, 0, 5], [7, 4, 9, 5, 0]] }, breaks: 'Making a new fork for every station. All five ways meet at one point.', catches: ['A new fork for every station'] },
    { name: 'A fork at half a centimetre', in: { table: [[0, 4, 5, 2], [4, 0, 6, 3], [5, 6, 0, 4], [2, 3, 4, 0]] }, breaks: 'Rounding. The lengths fit a fork with pieces of 1.5, 2.5, 3.5 and 0.5, but pieces have whole lengths.', catches: ['Rounds half a centimetre'] },
    { name: 'A station in the middle of the way', in: { table: [[0, 5, 8], [5, 0, 3], [8, 3, 0]] }, breaks: 'Accepting a piece of length 0. Station 1 would lie exactly on the way from 0 to 2, but each station is an end.', catches: ['Accepts pieces of length 0'] },
    { name: 'Station 0 in the middle of the way', in: { table: [[0, 5, 3, 6], [5, 0, 8, 11], [3, 8, 0, 5], [6, 11, 5, 0]] }, breaks: 'Checking all stations but the first one. The way from 1 to 2 would run through station 0.', catches: ['Accepts pieces of length 0'] },
    { name: 'A way longer than the detour', in: { table: [[0, 2, 3], [2, 0, 9], [3, 9, 0]] }, breaks: 'Getting a length below 0. From 1 to 2 it is 9, but over station 0 only 5.' },
    { name: 'Each three fit, all four do not', in: { table: [[0, 4, 6, 6], [4, 0, 8, 6], [6, 8, 0, 4], [6, 6, 4, 0]] }, breaks: 'Returning a plan without comparing it with the table. For every three stations there is a cable here, but not for all four.', catches: ['No check at the end'] },
    { name: 'Close together, but not neighbours', in: { table: [[0, 11, 3, 12], [11, 0, 12, 21], [3, 12, 0, 11], [12, 21, 11, 0]] }, breaks: 'Joining the two closest stations first. 0 and 2 are close, but each of them shares its fork with another one.', catches: ['Joins the closest two first'] },
    { name: 'The next one belongs further back', in: { table: [[0, 9, 12, 7, 15], [9, 0, 15, 6, 18], [12, 15, 0, 13, 9], [7, 6, 13, 0, 16], [15, 18, 9, 16, 0]] }, breaks: 'Comparing a new station only with the one before it. Station 3 runs along with 1, not with 2, and station 4 with 2.', catches: ['Compares only with the station before'] },
    { name: 'A very long first piece', in: { table: [[0, 1900000000, MOST], [1900000000, 0, 900000000], [MOST, 900000000, 0]] }, breaks: 'Adding two lengths in 32 bits. Twice the common way is 3,000,000,000, and the largest number there is 2,147,483,647.', catches: ['Adds in 32 bits'] },
    { name: 'Largest size, by chance', size: 300, make: 'random', breaks: 'Small mistakes that need many forks to show up, and forks with more than three pieces.', catches: ['A new fork for every station', 'Joins the closest two first', 'Compares only with the station before'] },
    { name: 'Largest size, fork after fork', size: 300, make: (r, n) => ({ table: tableOf(r, n, { old: 0, last: 1, most: MOST, ends: true }) }), breaks: 'Walking through the whole plan again for each pair of stations. It has almost 300 forks in one row.', catches: ['Joins the closest two first', 'Compares only with the station before', 'Adds in 32 bits'] },
    { name: 'Largest size, a station on the way', size: 300, make: (r, n) => ({ table: onTheWay(r, n, { most: MOST }) }), want: () => [], breaks: 'Accepting a piece of length 0. One of the 300 stations lies exactly at a fork, and a station has to be an end.', catches: ['Accepts pieces of length 0'] },
    { name: 'Largest size, one wrong length', size: 300, make: (r, n) => ({ table: spoiled(r, n, { most: 1900000000 }) }), want: () => [], breaks: 'Checking only the lengths that were used for the plan. One single number of 44,850 is too large by 2.', catches: ['No check at the end'] },
    { name: 'Largest size, all ends half', size: 300, make: (r, n) => ({ table: tableOf(r, n, { most: 1900000000 }).map((row, i) => row.map((x, j) => (i === j ? 0 : x + 1))) }), want: () => [], breaks: 'Rounding. Every piece at a station would have to be half a centimetre longer than a whole number.', catches: ['Rounds half a centimetre'] },
  ],
  random(r, n) {
    if (n) return { table: tableOf(r, n, { old: 0.4, last: 40, most: MOST }) }
    const many = r.int(2, 6), table = tableOf(r, many), kind = r.int(1, 10)
    if (many < 3 || kind > 4) return { table }
    if (kind === 4) return { table: onTheWay(r, many) }
    if (kind === 1) return { table: table.map((row, i) => row.map((x, j) => (i === j ? 0 : x + 1))) }
    const [a, b] = r.shuffle(range(0, many)), by = r.pick([-2, 2, 2, 1])
    table[a][b] = table[b][a] = Math.max(1, table[a][b] + by)
    return { table }
  },
  worst(n) {
    const pieces = [[0, n, 1], [2 * n - 3, n - 1, 1]]
    for (let v = 1; v < n - 1; v++) { pieces.push([n + v - 1, v, 1]); if (v < n - 2) pieces.push([n + v - 1, n + v, 1]) }
    return { table: n < 3 ? [[0, 1], [1, 0]] : measured(n, pieces) }
  },
  approaches: [{ code: { js: `
function findCable(table) {
  const twice = (i, j) => table[0][i] + table[0][j] - table[i][j];
  const n = table.length, pieces = [];
  const pile = [[Array.from({ length: n - 1 }, (_, i) => i + 1), 0, 0]];
  let count = n;
  while (pile.length > 0) {
    const [group, above, depth] = pile.pop();
    const first = group[0], alone = group.length === 1;
    let here = first, end = table[0][first], common = 0;     //@ alone
    if (!alone) {
      common = Infinity;
      for (const x of group) {
        if (x !== first) common = Math.min(common, twice(first, x)); //@ common
      }
      if (common % 2) return [];                             //@ odd
      here = count++;                                        //@ fork
      end = common / 2;                                      //@ fork
    }
    if (end <= depth) return [];                             //@ short
    pieces.push([above, here, end - depth]);                 //@ piece
    let rest = alone ? [] : group;
    while (rest.length > 0) {
      const lead = rest[0], together = [], others = [];
      for (const x of rest) {
        (x === lead || twice(lead, x) > common ? together : others).push(x); //@ split
      }
      for (const x of together) {
        for (const y of others) if (twice(x, y) !== common) return []; //@ check
      }
      pile.push([together, here, end]);                      //@ wait
      rest = others;
    }
  }
  return pieces;                                             //@ end
}
` } }],
}
