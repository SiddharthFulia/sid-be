// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function wayOf(next, start) {
  const way = [], seen = new Set()
  for (let at = start; at !== -1 && !seen.has(at); at = next[at]) { seen.add(at); way.push(at) }
  return way
}
function map(next, first, second) {
  const a = wayOf(next, first), b = wayOf(next, second), pos = []
  a.forEach((p, i) => { pos[p] = [i - a.length, b.includes(p) ? 0 : -1] })
  b.forEach((p, i) => { pos[p] = [i - b.length, a.includes(p) ? 0 : 1] })
  const left = -Math.max(a.length, b.length)
  from(0, next.length).filter((p) => !pos[p]).forEach((p, k) => { pos[p] = [left + 0.5 + k, 2] })
  return { nodes: from(0, next.length), edges: next.flatMap((to, i) => (to === -1 ? [] : [[i, to]])), pos }
}
function brooks(r, p, q, s, spare) {
  const names = r.shuffle(from(0, p + q + s + spare)), next = names.map(() => -1)
  const own = names.slice(0, p), other = names.slice(p, p + q), shared = names.slice(p + q, p + q + s)
  for (const way of [[...own, ...shared], [...other, ...shared]]) way.forEach((at, i) => { next[at] = way[i + 1] ?? -1 })
  for (const at of names.slice(p + q + s)) next[at] = r.chance(0.3) ? -1 : r.pick(names.slice(0, p + q + s))
  return { next, first: own[0] ?? shared[0], second: other[0] ?? shared[0] }
}
export default {
  level: 'easy',
  call: {
    name: 'firstShared',
    takes: {
      next: { type: 'int[]', label: 'Next place for each place', min: -1, max: 99999, least: 1, upTo: 100000, most: 8 },
      first: { type: 'int', label: 'First brook begins at', min: 0, max: 99999 },
      second: { type: 'int', label: 'Second brook begins at', min: 0, max: 99999 },
    },
    gives: 'int',
    valid({ next, first, second }) {
      const n = next.length
      if (next.some((x) => x >= n) || first >= n || second >= n) return `There are only places 0 to ${n - 1}.`
      if ([first, second].some((s) => next[wayOf(next, s).at(-1)] !== -1)) return 'The water runs in a circle and never reaches the lake.'
      return undefined
    },
  },
  examples: [
    { in: { next: [3, 6, -1, 5, 5, 6, 2], first: 0, second: 4 }, out: 5, why: 'The first brook runs over 0, 3, 5, 6, 2 and the second one over 4, 5, 6, 2. The 5 is the first place on both ways.' },
    { in: { next: [2, 3, -1, -1], first: 0, second: 1 }, out: -1, why: 'One way is 0, 2 and the other 1, 3. Both end in the lake without having met.' },
    { in: { next: [1, 2, 4, 0, -1], first: 3, second: 1 }, out: 1, why: 'The first brook runs right over the place where the second one begins.' },
  ],
  cases: [
    { name: 'A single place', in: { next: [-1], first: 0, second: 0 } },
    { name: 'Both begin at the same place', in: { next: [2, -1, 1], first: 0, second: 0 } },
    { name: 'The second one runs over the first start', in: { next: [-1, 0, 1, 2], first: 1, second: 3 } },
    { name: 'They meet only at the last place', in: { next: [1, 4, 3, 4, -1], first: 0, second: 2 } },
    { name: 'Equal ways of their own', in: { next: [2, 3, 4, 4, 5, -1], first: 0, second: 1 } },
    { name: 'Equally long, but apart', in: { next: [2, 3, 4, 5, -1, -1], first: 0, second: 1 } },
    { name: 'Apart, one long and one short', in: { next: [1, 2, 3, 4, -1, -1], first: 0, second: 5 } },
    { name: 'A long way and a short one', in: { next: [...from(1, 401), -1, 400], first: 0, second: 401 } },
  ],
  large: [1000, 100000],
  random(r, n) {
    if (n) { const s = r.int(1, n >> 1), spare = r.int(0, 3), p = r.int(1, n - s - spare - 1); return brooks(r, p, n - s - spare - p, s, spare) }
    const s = r.chance(0.25) ? 0 : r.int(1, 3), least = s ? 0 : 1, p = r.int(least, 5 - s), q = r.int(least, Math.min(5 - s, 8 - s - p))
    return brooks(r, p, q, s, r.int(0, Math.min(2, 8 - p - q - s)))
  },
  worst(n) {
    const p = Math.floor(n / 6), s = Math.floor(n / 3)
    return { next: from(0, n).map((i) => (i === n - 1 ? -1 : i === p - 1 ? n - s : i + 1)), first: 0, second: p }
  },
  approaches: [{ code: { js: `
function firstShared(next, first, second) {
  let a = first, b = second;          //@ start
  while (a !== b) {
    a = a === -1 ? second : next[a];  //@ walk
    b = b === -1 ? first : next[b];   //@ walk
  }
  return a;                           //@ end
}
` } }],
}
