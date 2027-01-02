// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[0, 1, 4], [0, 2, 7], [1, 2, 2], [1, 3, 9], [2, 4, 5], [4, 3, 3], [4, 5, 6]]
const lengths = (n, roads, ...starts) => {
  const far = Array(n).fill(Infinity)
  for (const v of [0, ...starts]) far[v] = 0
  for (let round = 0; round < n; round++) for (const [a, b, length] of roads) { far[a] = Math.min(far[a], far[b] + length); far[b] = Math.min(far[b], far[a] + length) }
  return far.map((x) => (x === Infinity ? -1 : x))
}
function signposted(r, m, lost = 0) {
  const n = Math.min(50000, Math.max(3, m >> 1)), reached = Math.max(2, n - lost), signs = [0], roads = []
  for (let v = 1; v < reached; v++) { const from = r.int(0, v - 1), length = r.int(1, 400); signs.push(signs[from] + length); roads.push([from, v, length]) }
  while (signs.length < n) signs.push(-1)
  while (roads.length < m) { const a = r.int(0, n - 1), b = (a + r.int(1, n - 1)) % n; if ((signs[a] < 0) === (signs[b] < 0)) roads.push([a, b, r.chance(0.1) ? 10000 : Math.min(10000, Math.max(1, Math.abs(signs[a] - signs[b]) + r.int(0, 300)))]) }
  return { signs, roads: r.shuffle(roads).map(([a, b, length]) => (r.chance(0.5) ? [a, b, length] : [b, a, length])) }
}
const inARow = (n, m, length) => ({ signs: range(0, n).map((v) => v * length), roads: [...range(1, n).map((v) => [n - v - 1, n - v, length]), ...range(0, m - n + 1).map((i) => [i % (n - 1), (i % (n - 1)) + 1, length]).reverse()] })
export default {
  level: 'easy',
  sections: ['graph-search', 'advanced-graphs'],
  call: {
    name: 'signsAreRight',
    takes: {
      signs: { type: 'int[]', label: 'Signs', min: -1, max: 500000000, least: 1, upTo: 50000, most: 7 },
      roads: { type: 'int[][]', label: 'Roads (two crossings, length)', min: 0, max: 49999, least: 0, upTo: 100000, most: 9 },
    },
    gives: 'bool',
    valid({ signs, roads }) {
      const n = signs.length
      for (const road of roads) {
        if (road.length !== 3) return 'Each road needs two crossings and a length, such as [0, 2, 15].'
        if (road[0] >= n || road[1] >= n) return `There is no crossing ${Math.max(road[0], road[1])}. With ${n} signs the last one is ${n - 1}.`
        if (road[0] === road[1]) return `A road leads from crossing ${road[0]} to itself.`
        if (road[2] < 1 || road[2] > 10000) return 'Each road is 1 to 10,000 long.'
      }
    },
  },
  examples: [
    { in: { signs: [0, 4, 6, 13, 11, 17], roads: FIRST }, out: true, why: 'To crossing 2 it is 4 + 2 = 6 by way of 1, not 7. To crossing 3 it is 4 + 9 = 13. The way over crossing 4 takes 14. All other signs are right, too.' },
    { in: { signs: [0, 5, 8, 12], roads: [[1, 0, 5], [1, 2, 3], [2, 3, 4], [3, 0, 10]] }, out: false, why: 'Crossing 3 has a road of length 10 straight to the lighthouse, and its sign says 12. A way of length 12 exists, over 2 and 1, but it is not the shortest.' },
    { in: { signs: [0, 3, -1, -1, 8], roads: [[1, 0, 3], [2, 3, 1], [4, 1, 5]] }, out: true, why: 'The crossings 2 and 3 are only joined to each other. From there no way leads to the lighthouse, so -1 is right.' },
    { in: { signs: [0, 3, -1], roads: [[0, 1, 3], [2, 1, 4]] }, out: false, why: 'The sign at crossing 2 says there is no way. But a road leads to crossing 1, and from there it is 3 more, so 7 would be right.' },
  ],
  hidden: [
    { name: 'Only the lighthouse', in: { signs: [0], roads: [] }, breaks: 'Asking for a road at every crossing. At the lighthouse itself no road is needed.' },
    { name: 'The lighthouse is away from itself', in: { signs: [2, 5, 9], roads: [[0, 1, 3], [2, 1, 4]] }, breaks: 'Comparing neighbours only. All gaps fit their roads, but each sign says 2 too much, also the one at the lighthouse.', catches: ['Does not read the sign at the lighthouse'] },
    { name: 'Every sign a little too short', in: { signs: [0, 1, 3], roads: [[0, 1, 2], [1, 2, 3]] }, breaks: 'Being satisfied when no road offers a shorter way. None does, but there is no way of length 1 either.', catches: ['Only looks for shorter ways'] },
    { name: 'Each sign has its road', in: { signs: [0, 9, 2], roads: [[0, 1, 9], [0, 2, 2], [2, 1, 3]] }, breaks: 'Being satisfied when a road fits each sign. The 9 fits the straight road, but over crossing 2 it is only 5.', catches: ['Only looks for a road that fits'] },
    { name: 'A way that nobody has found', in: { signs: [0, -1], roads: [[1, 0, 4]] }, breaks: 'Passing over signs with -1. Here a road leads straight to the lighthouse.', catches: ['Passes over signs without a way'] },
    { name: 'A way that does not exist', in: { signs: [0, 0, 3], roads: [[1, 2, 3]] }, breaks: 'Trusting every sign with a 0. Crossing 1 says 0 but is not the lighthouse, and no road leads there.', catches: ['Only looks for shorter ways', 'Believes every sign that says 0'] },
    { name: 'Nobody gets there', in: { signs: [0, -1, -1], roads: [[2, 1, 7]] }, breaks: 'Calling a sign with -1 wrong because no road explains it. There is no way, so nothing has to be explained.', catches: ['Wants a road for signs with -1, too'] },
    { name: 'The list names the far end first', in: { signs: [0, 3, 4], roads: [[1, 0, 3], [2, 1, 1]] }, breaks: 'Using each road from its first crossing to its second only. Both roads are named the other way round.', catches: ['Uses each road in one direction only'] },
    { name: 'A road that nobody needs', in: { signs: [0, 2, 3], roads: [[0, 1, 2], [0, 2, 3], [1, 2, 8]] }, breaks: 'Asking that each road fits exactly. The long road between 1 and 2 is no part of a shortest way, and that is fine.', catches: ['Asks that every road fits exactly'] },
    { name: 'Largest size, all signs right', size: 100000, make: (r, m) => signposted(r, m), want: () => true, breaks: 'Asking that each road fits exactly. Half of the 100,000 roads are longer than the gap between their signs.', catches: ['Asks that every road fits exactly'] },
    { name: 'Largest size, one new road', size: 100000, make: (r, m) => { const map = signposted(r, m - 1), far = map.signs.indexOf(Math.max(...map.signs)); return { signs: map.signs, roads: [...map.roads, [far, 0, 1]] } }, want: () => false, breaks: 'Being satisfied when a road fits each sign. Each still has one, but the newest road makes many ways shorter.', catches: ['Only looks for a road that fits'] },
    { name: 'Largest size, a part out of reach', size: 100000, make: (r, m) => signposted(r, m, m >> 3), want: () => true, breaks: 'Wanting a road for each sign. 12,500 crossings say -1, and they are right.', catches: ['Wants a road for signs with -1, too'] },
    { name: 'Largest size, a second 0', size: 100000, make: (r, m) => { const near = signposted(r, m >> 1), far = signposted(r, m - (m >> 1)), n = near.signs.length; return { signs: [...near.signs, ...far.signs], roads: [...near.roads, ...far.roads.map(([a, b, length]) => [a + n, b + n, length])] } }, want: () => false, breaks: 'Trusting a 0 that is not at the lighthouse. Half of the crossings measure to another one, from which no way leads on.', catches: ['Believes every sign that says 0'] },
    { name: 'Largest size, all in a row', size: 100000, make: (r, m) => inARow(Math.min(50000, Math.max(2, m >> 1)), m, 10000), want: () => true, breaks: 'Working out all lengths anew in rounds over the roads. Each round gets only one crossing further.', catches: ['measure-again'] },
    { name: 'Largest size, all signs 10,000 too long', size: 100000, make: (r, m) => { const map = inARow(Math.min(50000, Math.max(2, m >> 1)), m, 10000); return { ...map, signs: map.signs.map((x) => x + 10000) } }, want: () => false, breaks: 'Comparing neighbours only. Every gap fits, and only the sign at the lighthouse tells that something is wrong.', catches: ['Does not read the sign at the lighthouse', 'measure-again'] },
  ],
  random(r, n) {
    if (n) return signposted(r, n)
    const kind = r.int(0, 9), few = r.int(3, 6), pairs = r.shuffle(range(0, few).flatMap((a) => range(a + 1, few).map((b) => [a, b]))).slice(0, r.int(few - 2, few + 2)), roads = pairs.map(([a, b]) => (r.chance(0.5) ? [a, b, r.int(1, 9)] : [b, a, r.int(1, 9)]))
    const signs = lengths(few, roads), v = r.int(1, few - 1), lost = signs.indexOf(-1)
    if (lost > 0 && kind < 4) return { signs: lengths(few, roads, lost), roads }
    if (kind < 5) return { signs, roads }
    if (kind === 5) return { signs: signs.map((x, i) => (i === v ? Math.max(0, x + r.pick([-2, -1, 1, 2])) : x)), roads }
    if (kind === 6) return { signs: signs.map((x) => (x < 0 ? x : x + 2)), roads }
    if (kind === 7) return { signs: signs.map((x, i) => (i === v ? -1 : x)), roads }
    const without = roads.map((_, i) => lengths(few, roads.filter((_, j) => j !== i))).find((x) => String(x) !== String(signs) && x.every((y, i) => (y < 0) === (signs[i] < 0)))
    return { signs: without ?? signs, roads }
  },
  worst: (n) => inARow(n, n, 1),
  approaches: [{ code: { js: `
function signsAreRight(signs, roads) {
  if (signs[0] !== 0) return false;                  //@ start
  const explained = Array(signs.length).fill(false);           //@ begin
  for (const [a, b, length] of roads) {
    if ((signs[a] < 0) !== (signs[b] < 0)) return false;       //@ lost
    if (signs[a] < 0) continue;                      //@ nowhere
    const gap = Math.abs(signs[a] - signs[b]);       //@ look
    if (gap > length) {                              //@ look
      return false;                                  //@ shorter
    }
    if (gap === length) {
      explained[signs[a] > signs[b] ? a : b] = true;           //@ explains
    }
  }

  for (let v = 1; v < signs.length; v++) {
    if (signs[v] >= 0 && !explained[v]) {
      return false;                                  //@ missing
    }
  }
  return true;                                       //@ end
}
` } }],
}
