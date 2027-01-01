// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const short = (x) => String(Number(x.toPrecision(3)))
const FIRST = '1,2,0,0,0,0.4,1,2,3,0,0.3,0,1,1,0,0,0,0,1,0.5,0.5,0,0,0,1'
const map = (rates, more = {}) => ({
  nodes: upTo(rates.length),
  edges: rates.flatMap((row, a) => row.flatMap((x, b) => (a !== b && x ? [[a, b, short(x)]] : []))),
  ...(String(rates) === FIRST ? { pos: [[0, 0.9], [1.35, 0.1], [1.35, 1.1], [2.7, 0.9], [1.35, 1.95]] } : {}),
  ...more,
})
const join = (one, two) => one.map((row, a) => row.map((_, c) => {
  let top = { x: 0, way: [], mid: a }
  for (const [m, half] of row.entries()) if (half.x * two[m][c].x > top.x * (1 + 1e-9)) top = { x: half.x * two[m][c].x, way: [...half.way, ...two[m][c].way.slice(1)], mid: m, cut: half.way.length - 1 }
  return top
}))
const planted = (n, ring, level, loss) => {
  const rates = upTo(n).map((a) => upTo(n).map((b) => { const l = a === b ? 0 : loss(a, b); return a === b ? 1 : l < 0 ? 0 : 2 ** (level[b] - level[a] - l) }))
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; rates[a][b] = 2 ** (level[b] - level[a] + (i ? 0 : 1)) })
  return { rates }
}
export default {
  level: 'medium',
  call: {
    name: 'fewestSwaps',
    takes: { rates: { type: 'double[][]', label: 'Rates (row: from, column: to)', min: 0, max: 100, least: 1, upTo: 50, most: 5 } },
    gives: 'int',
    valid({ rates }) {
      const n = rates.length
      if (rates.some((row) => row.length !== n)) return `There are ${n} rows, so each row needs ${n} rates.`
      if (rates.some((row, a) => row[a] !== 1)) return 'Keeping a colour changes nothing: the rate from a colour to itself has to be 1.'
      let small = null
      const go = (way, x) => {
        for (let b = way[0]; b < n && !small; b++) {
          const next = x * rates[way.at(-1)][b]
          if (b === way[0] && way.length > 1 && next > 1 + 1e-9 && next <= 1.01) small = [...way, b]
          if (next && !way.includes(b)) go([...way, b], next)
        }
      }
      if (n <= 6) for (let a = 0; a < n; a++) go([a], 1)
      if (small) return `The round ${small.join(', ')} brings a gain, but not more than one per cent. That is excluded here.`
    },
  },
  examples: [
    { in: { rates: [[1, 2, 0, 0, 0], [0.4, 1, 2, 3, 0], [0.3, 0, 1, 1, 0], [0, 0, 0, 1, 0.5], [0.5, 0, 0, 0, 1]] }, out: 3, why: 'From 0 to 1, 2 and back to 0: 2 · 2 · 0.3 = 1.2 grams. The round over 1, 3 and 4 brings 1.5 grams, but takes 4 swaps.' },
    { in: { rates: [[1, 0.5, 0], [1.5, 1, 4], [0.2, 0.3, 1]] }, out: 2, why: 'From 1 to 2 and back: 4 · 0.3 = 1.2. If you begin with colour 0, you have to swap longer.' },
    { in: { rates: [[1, 0.1, 0], [0, 1, 0.1], [100, 0, 1]] }, out: 0, why: 'There is one round, and it gives 0.1 · 0.1 · 100 = 1 gram. That is what you had, not more.' },
  ],
  cases: [
    { name: 'One colour', in: { rates: [[1]] } },
    { name: 'Nobody swaps', in: { rates: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] } },
    { name: 'There and back for nothing', in: { rates: [[1, 100], [0.01, 1]] } },
    { name: 'Colour 0 leads in, but not back', in: { rates: [[1, 5, 0, 0, 0], [0, 1, 3, 0, 0], [0, 0, 1, 0.5, 0], [0, 0, 0, 1, 2], [0, 0.4, 0, 0, 1]] } },
    { name: 'A round through all colours', in: { rates: [[1, 0, 0, 2, 0], [0, 1, 0, 0, 3], [0.5, 0, 1, 0, 0.1], [0, 0.5, 0, 1, 0], [0.2, 0, 1, 0, 1]] } },
    { name: 'Seven colours, the numbers go down', in: { rates: [[1, 0, 0, 0, 0, 0, 2], [0.5, 1, 0, 0, 0, 0, 0], [0, 2, 1, 0, 0, 0, 0], [0, 0, 0.5, 1, 0, 0, 0], [0, 0, 0, 2, 1, 0, 0], [0, 0, 0, 0, 0.5, 1, 0], [0, 0, 0, 0, 0, 2, 1]] } },
    { name: 'A gain of two per cent', in: { rates: [[1, 1.2, 0.3], [0.85, 1, 0.5], [0.5, 0.5, 1]] } },
    { name: 'Back to one gram, rounded on the way', in: { rates: [[1, 0.2, 0], [0, 1, 0.2], [25, 0, 1]] } },
    { name: 'A way out of exactly one gram', in: { rates: [[1, 0.4, 0, 0], [0, 1, 0.4, 0], [6.25, 0, 1, 2], [0, 0, 0.5, 1]] } },
    { name: 'Two rounds, the longer one gains more', in: { rates: [[1, 2, 0, 0, 0], [0, 1, 2, 0, 0], [0.3, 0, 1, 2, 0], [0, 0, 0, 1, 2], [2, 0, 0, 0, 1]] } },
  ],
  large: [20, 50],
  random(r, n = r.int(2, 5)) {
    if (n <= 5) return { rates: upTo(n).map((a) => upTo(n).map((b) => (a === b ? 1 : r.pick([0, 0, 0, 0.25, 0.25, 0.5, 0.5, 1, 2, 4])))) }
    return planted(n, r.shuffle(upTo(n)).slice(0, r.int(Math.ceil(n / 2), n)), r.ints(n, 0, 3), () => (r.chance(0.2) ? -1 : r.int(1, 2)))
  },
  worst: (n) => planted(n, upTo(n).reverse(), upTo(n).map((i) => i % 4), (a, b) => 1 + ((a + b) % 2)),
  approaches: [{ code: { js: `
function fewestSwaps(rates) {
  const n = rates.length;
  const gain = (table) => table.some((row, a) => row[a] > 1.005);

  const tables = [rates];                         //@ begin
  let swaps = 1;
  while (!gain(tables.at(-1)) && swaps < n) {
    tables.push(join(tables.at(-1), tables.at(-1)));   //@ double
    swaps *= 2;                                   //@ double
  }
  if (!gain(tables.at(-1))) return 0;             //@ none

  let step = swaps / 2, done = step, now = tables.at(-2);
  for (let i = tables.length - 3; i >= 0; i--) {
    step /= 2;
    const longer = join(now, tables[i]);          //@ back
    if (gain(longer)) continue;                   //@ back
    now = longer;
    done += step;
  }
  return done + 1;                                //@ end
}

function join(first, second) {
  const n = first.length;
  const out = Array.from({ length: n }, () => Array(n).fill(0));
  for (let a = 0; a < n; a++) {
    for (let m = 0; m < n; m++) {
      for (let b = 0; b < n; b++) {
        out[a][b] = Math.max(out[a][b], first[a][m] * second[m][b]);
      }
    }
  }
  return out;
}
` } }],
}
