// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const isCut = (n, roads, start, goal, closed) => {
  const shut = new Set(closed.flatMap(([a, b]) => [`${a},${b}`, `${b},${a}`])), near = upTo(n).map(() => [])
  for (const [a, b] of roads) if (!shut.has(`${a},${b}`)) { near[a].push(b); near[b].push(a) }
  const seen = new Set([start])
  for (const x of seen) for (const y of near[x]) seen.add(y)
  return !seen.has(goal)
}
function rightOne(got, want, { n, roads, start, goal }) {
  const price = new Map(roads.flatMap(([a, b, p]) => [[`${a},${b}`, p], [`${b},${a}`, p]])), all = (xs) => xs.reduce((s, r) => s + (price.get(`${r[0]},${r[1]}`) ?? Infinity), 0)
  if (!Array.isArray(got) || got.some((r) => !Array.isArray(r) || r.length !== 2) || new Set(got.map(([a, b]) => (a < b ? `${a},${b}` : `${b},${a}`))).size < got.length) return false
  return all(got) === all(want) && isCut(n, roads, start, goal, got)
}
export default {
  level: 'very hard',
  call: {
    name: 'roadsToClose',
    takes: {
      n: { type: 'int', label: 'Junctions', min: 2, max: 200, most: 7 },
      roads: { type: 'int[][]', label: 'Roads (a, b, stewards)', min: 0, max: 1000, least: 0, upTo: 1000, most: 9 },
      start: { type: 'int', label: 'Start', min: 0, max: 199, most: 6 },
      goal: { type: 'int', label: 'Goal', min: 0, max: 199, most: 6 },
    },
    gives: 'int[][]',
    valid({ n, roads, start, goal }) {
      if (roads.some((r) => r.length !== 3)) return 'Each road needs two junctions and a number of stewards, such as [0, 3, 5].'
      const far = [...roads.flatMap(([a, b]) => [a, b]), start, goal].find((x) => x >= n)
      if (far !== undefined) return `There is no junction ${far}. With ${n} junctions the last one is ${n - 1}.`
      if (roads.some(([a, b]) => a === b)) return 'A road has to lead to another junction.'
      if (roads.some((r) => r[2] < 1)) return 'Every road takes at least 1 steward.'
      if (start === goal) return 'Start and goal have to be two different junctions.'
      if (new Set(roads.map(([a, b]) => (a < b ? a * n + b : b * n + a))).size < roads.length) return 'There may be only one road between two junctions.'
    },
  },
  same: rightOne,
  examples: [
    { in: { n: 6, roads: [[4, 0, 3], [4, 3, 4], [2, 0, 5], [3, 2, 3], [5, 3, 2], [2, 1, 4], [5, 1, 6]], start: 4, goal: 1 }, out: [[2, 1], [5, 3]], why: '4 stewards at 2–1 and 2 at 5–3 make 6. Closing both roads at the exit would take 3 + 4 = 7, both at the market 4 + 6 = 10.' },
    { in: { n: 4, roads: [[0, 1, 8], [1, 3, 5], [0, 2, 1], [2, 3, 7], [1, 2, 3]], start: 0, goal: 3 }, out: [[0, 1], [0, 2]], why: '8 + 1 = 9 stewards. The roads 1–3, 0–2 and 1–2 take 5 + 1 + 3 = 9 as well, so this is another right answer.' },
    { in: { n: 5, roads: [[0, 1, 4], [2, 3, 6], [4, 3, 1]], start: 0, goal: 3 }, out: [], why: 'From 0 you only get to 1. The market is safe without anybody.' },
  ],
  hidden: [
    { name: 'No roads', in: { n: 2, roads: [], start: 1, goal: 0 }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'A single road', in: { n: 2, roads: [[1, 0, 1000]], start: 0, goal: 1 }, breaks: 'Code that lets cars drive only in the direction in which a road is written.', catches: ['Lets cars drive only in the direction in which a road is written'] },
    { name: 'One narrow place for all', in: { n: 7, roads: [[0, 1, 9], [0, 2, 8], [1, 3, 7], [2, 3, 6], [3, 4, 5], [4, 5, 9], [4, 6, 9], [5, 6, 9]], start: 0, goal: 6 }, breaks: 'Code that closes all roads at the start or all roads at the goal.', catches: ['Closes all roads at the start or all roads at the goal'] },
    { name: 'A road is used against its writing', in: { n: 4, roads: [[1, 0, 4], [2, 1, 3], [3, 2, 5]], start: 0, goal: 3 }, breaks: 'Code that closes all roads at the start or all roads at the goal, or that lets cars drive only in the direction in which a road is written.', catches: ['Closes all roads at the start or all roads at the goal', 'Lets cars drive only in the direction in which a road is written'] },
    { name: 'A dead end costs nothing', in: { n: 5, roads: [[0, 1, 2], [1, 2, 6], [1, 3, 9], [3, 4, 9], [0, 2, 3]], start: 0, goal: 2 }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'A cheap road that does not help', in: { n: 5, roads: [[0, 1, 5], [0, 2, 5], [1, 2, 1], [1, 3, 6], [2, 3, 6], [3, 4, 9]], start: 0, goal: 4 }, breaks: 'Code that closes the cheapest road on every way that is still open.', catches: ['Closes the cheapest road on every way that is still open', 'Closes every full road, not only those at the border'] },
    { name: 'Two full roads in a row', in: { n: 5, roads: [[0, 1, 3], [1, 2, 3], [2, 4, 5], [0, 3, 2], [3, 4, 2], [2, 3, 4]], start: 0, goal: 4 }, breaks: 'Code that closes every full road, not only those at the border.', catches: ['Closes the cheapest road on every way that is still open', 'Closes every full road, not only those at the border'] },
    { name: 'Cars have to change their way', in: { n: 6, roads: [[0, 1, 2], [0, 2, 2], [1, 3, 2], [1, 4, 2], [2, 3, 2], [3, 5, 2], [4, 5, 2]], start: 0, goal: 5 }, breaks: 'Code that closes every full road, not only those at the border.', catches: ['Closes every full road, not only those at the border'] },
    { name: 'Cars turn round and more follow', in: { n: 7, roads: [[0, 1, 2], [1, 2, 2], [2, 6, 2], [0, 3, 3], [3, 4, 3], [4, 2, 3], [1, 5, 4], [5, 6, 4]], start: 0, goal: 6 }, breaks: 'Code that closes the cheapest road on every way that is still open, or that lets cars drive only in the direction in which a road is written.', catches: ['Closes the cheapest road on every way that is still open', 'Closes every full road, not only those at the border', 'Lets cars drive only in the direction in which a road is written'] },
    { name: 'Random, size 200', size: 200, make: 'random', breaks: 'Ways that are right but too slow. “Try every border through the town” runs out of time here.', catches: ['try-every-border', 'Closes the cheapest road on every way that is still open', 'Closes every full road, not only those at the border', 'Lets cars drive only in the direction in which a road is written'] },
    { name: 'Hardest, size 200', size: 200, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every border through the town” runs out of time here.', catches: ['try-every-border', 'Closes all roads at the start or all roads at the goal', 'Closes every full road, not only those at the border', 'Lets cars drive only in the direction in which a road is written'] },
  ],
  random(r, n) {
    const size = n || r.int(2, 6), roads = new Map(), mix = r.shuffle(upTo(size)), most = n ? 5 * n : 9
    const add = (a, b, price) => { if (a !== b) roads.set(Math.min(a, b) * size + Math.max(a, b), r.chance(0.5) ? [mix[a], mix[b], price] : [mix[b], mix[a], price]) }
    for (let tries = n ? 5 * n : r.int(size - 1, most); tries > 0; tries--) { const a = r.int(0, size - 1); add(a, Math.min(size - 1, a + r.int(1, n ? 12 : 3)), n ? r.int(1, 1000) : r.int(1, 9)) }
    return { n: size, roads: r.shuffle([...roads.values()]), start: mix[0], goal: mix[size - 1] }
  },
  worst(n) {
    const wide = Math.max(1, Math.floor(Math.sqrt(n - 2))), rows = Math.max(1, Math.floor((n - 2) / wide)), roads = [], at = (i, k) => 1 + i * wide + k
    for (let k = 0; k < wide; k++) {
      roads.push([0, at(0, k), 1000], [at(rows - 1, k), n - 1, 1000])
      for (let i = 0; i + 1 < rows; i++) for (let s = 0; s < Math.min(wide, 5); s++) roads.push([at(i, k), at(i + 1, (k + s) % wide), 1 + ((i * 131 + k * 37 + s * 71) % 300)])
    }
    for (let k = 1; roads.length < 5 * n && k < n - 2; k++) if (k % wide) roads.push([k, k + 1, 7 + (k % 5)])
    return { n, roads, start: 0, goal: n - 1 }
  },
  approaches: [{ code: { js: `
function roadsToClose(n, roads, start, goal) {
  const out = Array.from({ length: n }, () => []);
  const to = [], room = [];
  for (const [a, b, stewards] of roads) {
    out[a].push(to.length);
    to.push(b);
    out[b].push(to.length);
    to.push(a);
    room.push(stewards, stewards);             // so many cars fit in each direction
  }
  const highest = Math.max(1, ...room);
  let least = 1;
  while (2 * least <= highest) least *= 2;     //@ begin

  while (true) {
    const came = new Map([[start, -1]]);       // the line by which we got there
    const line = [start];
    for (const at of line) {
      for (const e of out[at]) {
        if (room[e] < least || came.has(to[e])) continue;   //@ way
        came.set(to[e], e);
        line.push(to[e]);
      }
    }
    if (came.has(goal)) {
      const way = [];
      for (let at = goal; at !== start; at = to[came.get(at) ^ 1]) way.push(came.get(at));   //@ way
      const cars = Math.min(...way.map((e) => room[e]));
      for (const e of way) {
        room[e] -= cars;                       //@ send
        room[e ^ 1] += cars;                   //@ send
      }
    } else if (least > 1) {
      least /= 2;                              //@ less
    } else {
      return roads.filter(([a, b]) => came.has(a) !== came.has(b))   //@ border
        .map(([a, b]) => [a, b]);              //@ end
    }
  }
}
` } }],
}
