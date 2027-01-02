// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function circle({ houses, openings }) {
  const half = houses >> 1
  return upTo(houses).flatMap((a) => [...upTo(openings >> 1).map((i) => [a, (a + i + 1) % houses]), ...(openings % 2 && a < half ? [[a, a + half]] : [])])
}
export default {
  level: 'medium',
  sections: ['graph-search'],
  call: {
    name: 'buildTubes',
    takes: {
      houses: { type: 'int', label: 'Houses', min: 2, max: 10000, most: 8 },
      openings: { type: 'int', label: 'Openings in each house', min: 1, max: 9999, most: 9 },
    },
    gives: 'int[][]',
    valid({ houses, openings }) {
      if (houses * openings > 200000) return `That makes ${houses * openings} openings in all. At most 200000 are allowed.`
    },
  },
  same(got, want, { houses, openings }) {
    if (!Array.isArray(got)) return false
    if (!want.length) return got.length === 0
    if (2 * got.length !== houses * openings) return false
    const left = Array(houses).fill(openings), up = upTo(houses), seen = new Set()
    const top = (x) => { while (up[x] !== x) { up[x] = up[up[x]]; x = up[x] } return x }
    let parts = houses
    for (const tube of got) {
      if (!Array.isArray(tube) || tube.length !== 2) return false
      const [a, b] = tube
      for (const x of tube) if (!Number.isInteger(x) || x < 0 || x >= houses || --left[x] < 0) return false
      const key = Math.min(a, b) * houses + Math.max(a, b)
      if (a === b || seen.has(key)) return false
      seen.add(key)
      if (top(a) !== top(b)) { up[top(a)] = top(b); parts-- }
    }
    return parts === 1
  },
  examples: [
    { in: { houses: 8, openings: 3 }, out: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [0, 4], [1, 5], [2, 6], [3, 7]], why: 'Each number stands in three tubes. From 0 you get along the ring to every other house.' },
    { in: { houses: 5, openings: 3 }, out: [], why: 'There are 15 openings. A tube closes two of them, so one is always left.' },
    { in: { houses: 4, openings: 1 }, out: [], why: 'With one opening each, 0 can be joined with 1, and 2 with 3. But nobody gets from 0 to 2.' },
    { in: { houses: 5, openings: 4 }, out: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]], why: 'Each house has four others, so every two of them are joined. This is the only right list.' },
  ],
  hidden: [
    { name: 'Two houses', in: { houses: 2, openings: 1 }, breaks: 'Saying no to one opening at once. With two houses it works, and one tube is enough.', catches: ['Gives up at any odd number', 'Joins the opposite houses from both sides'] },
    { name: 'As many openings as houses', in: { houses: 6, openings: 6 }, breaks: 'Forgetting that a house has one neighbour fewer than there are houses.', catches: ['Lets as many openings as houses through'] },
    { name: 'Two openings, three houses', in: { houses: 3, openings: 2 }, breaks: 'Joining each house with the next two. Then every two houses are joined twice.', catches: ['Uses all openings for the next houses'] },
    { name: 'Both numbers are odd', in: { houses: 7, openings: 3 }, breaks: 'Looking for the house opposite. With seven houses there is none, and 21 openings cannot be closed by twos.', catches: ['Does not notice that both are odd'] },
    { name: 'Odd houses, even openings', in: { houses: 7, openings: 4 }, breaks: 'Giving up because one of the numbers is odd. Only both together are a problem.', catches: ['Gives up at any odd number'] },
    { name: 'Everybody with everybody', in: { houses: 6, openings: 5 }, breaks: 'Going too far round the ring and meeting the same house from both sides.', catches: ['Joins the opposite houses from both sides'] },
    { name: 'Two groups would fit', in: { houses: 6, openings: 2 }, breaks: 'Joining 0, 1 and 2 in a ring and 3, 4 and 5 in another one. All openings are used, but there are two villages.', catches: ['Builds group after group'] },
    { name: 'One opening in each of ten', in: { houses: 10, openings: 1 }, breaks: 'Joining houses in twos and being content. Nobody gets any further.', catches: ['Joins twos when there is one opening'] },
    { name: 'Many more openings than houses', in: { houses: 20, openings: 9999 }, breaks: 'Going round the ring again and again. There are only 19 other houses.' },
    { name: 'Largest size, both odd', size: 9999, make: (r, n) => ({ houses: n - 1 + (n % 2), openings: n > 20 ? 19 : 3 }), want: () => [], breaks: 'Looking for the house opposite where there is none. One of 189,981 openings is left over.', catches: ['Does not notice that both are odd'] },
    { name: 'Largest size, as many openings as houses', size: 446, make: (r, n) => ({ houses: n - (n % 2), openings: n - (n % 2) }), want: () => [], breaks: 'Comparing with “larger than” only. With as many openings as houses one is left over everywhere.', catches: ['Lets as many openings as houses through'] },
    { name: 'Largest size, twenty openings', size: 10000, make: (r, n) => ({ houses: n, openings: n > 20 ? 20 : n - 1 - (n % 2 ? 0 : 1) }), want: circle, breaks: 'Trying tube after tube. Near the end some openings are left, and the mistake lies 90,000 tubes back.', catches: ['try-tube-after-tube', 'Builds group after group'] },
    { name: 'Largest size, nineteen openings', size: 10000, make: (r, n) => ({ houses: n - (n % 2), openings: n > 20 ? 19 : 3 }), want: circle, breaks: 'Leaving out the last opening of each house. Ten thousand of them stay open then.', catches: ['try-tube-after-tube', 'Forgets the last opening of an odd number'] },
    { name: 'Largest size, one opening', size: 10000, make: (r, n) => ({ houses: n - (n % 2), openings: 1 }), want: () => [], breaks: 'Trying all ways to join the houses in twos, and never coming to an end.', catches: ['try-tube-after-tube', 'Joins twos when there is one opening'] },
    { name: 'Nearly everybody with everybody', size: 448, make: (r, n) => ({ houses: n - (n % 2), openings: n - (n % 2) - 2 }), want: circle, breaks: 'Joining somebody twice. Each house has to leave out just one other.', catches: ['try-tube-after-tube', 'Uses all openings for the next houses', 'Builds group after group'] },
  ],
  random(r, n) {
    const houses = n ?? r.int(2, 8)
    return { houses, openings: r.int(1, Math.min(houses, Math.floor(200000 / houses))) }
  },
  worst: (n) => ({ houses: n, openings: 20 }),
  approaches: [{ code: { js: `
function buildTubes(houses, openings) {
  const tooMany = openings >= houses;          //@ check
  const oneLeft = (houses * openings) % 2 === 1;
  const onlyTwos = openings === 1 && houses > 2;
  if (tooMany || oneLeft || onlyTwos) return []; //@ no

  const tubes = [];
  for (let step = 1; step <= Math.floor(openings / 2); step++) {
    for (let a = 0; a < houses; a++) {
      tubes.push([a, (a + step) % houses]);    //@ ring
    }
  }
  if (openings % 2 === 1) {
    for (let a = 0; a < houses / 2; a++) {
      tubes.push([a, a + houses / 2]);         //@ across
    }
  }
  return tubes;                                //@ end
}
` } }],
}
