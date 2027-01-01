// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function order(next, side) {
  const out = [], pile = [0], seen = new Set()
  while (pile.length) {
    const at = pile.pop()
    if (at === -1 || at >= next.length) continue
    if (seen.has(at)) return []
    seen.add(at); out.push(at); pile.push(next[at], side[at])
  }
  return out
}
function map(next, side) {
  const pos = [], free = [], pile = [[0, 0, 0]]
  while (pile.length) {
    const [at, x, y] = pile.pop(), mine = Math.max(x, free[y] ?? 0)
    pos[at] = [mine, y]
    free[y] = mine + 1
    if (next[at] !== -1) pile.push([next[at], mine + 1, y])
    if (side[at] !== -1) pile.push([side[at], mine, y + 1])
  }
  return pos
}
function town(r, n, off) {
  const names = [0, ...r.shuffle(from(1, n))], next = names.map(() => -1), side = names.map(() => -1), ends = [0], plain = []
  for (let i = 1; i < n; i++) {
    const to = names[i]
    if (plain.length && r.chance(off)) {
      const k = r.int(0, plain.length - 1), at = plain[k]
      plain[k] = plain.at(-1); plain.pop()
      side[at] = to
      ends.push(to)
    } else {
      const k = r.int(0, ends.length - 1)
      next[ends[k]] = to
      plain.push(ends[k])
      ends[k] = to
    }
  }
  return { next, side }
}
export default {
  level: 'medium',
  call: {
    name: 'inOneLine',
    takes: {
      next: { type: 'int[]', label: 'Next stop', min: -1, max: 99999, least: 1, upTo: 100000, most: 9 },
      side: { type: 'int[]', label: 'First stop of the detour', min: -1, max: 99999, least: 1, upTo: 100000, most: 9 },
    },
    gives: 'int[]',
    valid({ next, side }) {
      const n = next.length
      if (side.length !== n) return 'Both lists need one number for each stop.'
      if ([...next, ...side].some((x) => x >= n)) return `There are only stops 0 to ${n - 1}.`
      if (order(next, side).length !== n || [...next, ...side].filter((x) => x !== -1).length !== n - 1) return 'Every stop but 0 has to be reached by exactly one arrow, and no way may lead back.'
      return undefined
    },
  },
  examples: [
    { in: { next: [1, 2, 3, -1, 5, 6, -1, -1], side: [-1, 4, -1, -1, -1, 7, -1, -1] }, out: [0, 1, 4, 5, 7, 6, 2, 3], why: 'At stop 1 the detour 4, 5, 6 begins, and at stop 5 the detour 7. After 7 comes 6, and only then 2 and 3.' },
    { in: { next: [3, -1, -1, 1], side: [2, -1, -1, -1] }, out: [0, 2, 3, 1], why: 'The detour at the beginning has only one stop, the 2. Then the way goes on with 3.' },
    { in: { next: [2, -1, -1, -1], side: [-1, 3, 1, -1] }, out: [0, 2, 1, 3], why: 'The last stop of the main way has a detour, and this one has a detour too. Nothing is left to come back to.' },
    { in: { next: [1, 2, -1], side: [-1, -1, -1] }, out: [0, 1, 2], why: 'Without a detour the list is one line already.' },
  ],
  cases: [
    { name: 'A single stop', in: { next: [-1], side: [-1] } },
    { name: 'Two stops, the second one is a detour', in: { next: [-1, -1], side: [1, -1] } },
    { name: 'A detour at every stop of the way', in: { next: [2, -1, 4, -1, -1, -1], side: [1, -1, 3, -1, 5, -1] } },
    { name: 'Detours inside each other, all go on', in: { next: [5, 4, 3, -1, -1, -1], side: [1, 2, -1, -1, -1, -1] } },
    { name: 'A long detour with one at its end', in: { next: [6, 2, 3, -1, -1, -1, -1], side: [1, -1, -1, 4, 5, -1, -1] } },
    { name: 'Detours at the first and the last stop', in: { next: [1, 2, -1, 4, -1, 6, -1], side: [3, -1, 5, -1, -1, -1, -1] } },
    { name: 'Two detours, each with one of its own', in: { next: [1, -1, 3, -1, 5, -1, -1, -1], side: [2, 4, -1, 6, 7, -1, -1, -1] } },
    { name: '600 stops, a detour at every third one', in: { next: from(0, 600).map((i) => (i % 3 === 2 || i === 597 ? -1 : i % 3 ? i + 1 : i + 3)), side: from(0, 600).map((i) => (i % 3 ? -1 : i + 1)) } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 9)) => town(r, n, r.pick([0.2, 0.4, 0.6])),
  worst(n) {
    // Half of the stops: detours inside each other, all of which go on. The rest: one long way.
    const deep = Math.floor(n / 4)
    return {
      next: from(0, n).map((i) => (i < deep ? deep + i : i < 2 * deep ? (i === deep ? 2 * deep : -1) : i + 1 < n ? i + 1 : -1)),
      side: from(0, n).map((i) => (i + 1 < deep ? i + 1 : -1)),
    }
  },
  approaches: [{ code: { js: `
function inOneLine(next, side) {
  const heard = [];
  let at = 0;
  while (at !== -1) {
    if (side[at] !== -1) {
      let last = side[at];
      while (next[last] !== -1)  //@ last
        last = next[last];       //@ last
      next[last] = next[at];     //@ hang
      next[at] = side[at];       //@ hang
    }
    heard.push(at);              //@ go
    at = next[at];               //@ go
  }
  return heard;                  //@ end
}
` } }],
}
