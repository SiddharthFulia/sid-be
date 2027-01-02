// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function hospital(r, n, kind) {
  const order = [0, ...r.shuffle(upTo(n).slice(1))], half = n >> 1, tubes = []
  const groups = kind === 'halves' || kind === 'into' ? [order.slice(0, half), order.slice(half)] : [kind === 'alone' ? order.slice(0, -1) : order]
  for (const g of groups) for (let i = 0; i < g.length && g.length > 1; i++) tubes.push([g[i], g[(i + 1) % g.length]])
  if (groups[1]) tubes.push([r.pick(groups[kind === 'into' ? 1 : 0]), r.pick(groups[kind === 'into' ? 0 : 1])])
  while (n > 1 && tubes.length < 2 * n) { const g = r.pick(groups); tubes.push([r.pick(g), r.pick(g)]) }
  return { stations: n, tubes: r.shuffle(tubes) }
}
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'everybodyCanWrite',
    takes: {
      stations: { type: 'int', label: 'Stations', min: 1, max: 1000, most: 7 },
      tubes: { type: 'int[][]', label: 'Tubes (from, to)', min: 0, max: 999, least: 0, upTo: 2000, most: 11 },
    },
    gives: 'bool',
    valid({ stations, tubes }) {
      if (tubes.some((t) => t.length !== 2)) return 'Each tube needs two stations, such as [0, 3].'
      const far = tubes.flat().find((s) => s >= stations)
      if (far !== undefined) return `There is no station ${far}. With ${stations} ${stations === 1 ? 'station' : 'stations'} the last one is ${stations - 1}.`
    },
  },
  examples: [
    { in: { stations: 5, tubes: [[0, 2], [2, 1], [1, 0], [2, 4], [4, 3], [3, 4]] }, out: false, why: 'Station 0 can write to everybody. But from 3 and 4 a letter only gets to 4 and 3, and never back to the others.' },
    { in: { stations: 5, tubes: [[1, 0], [0, 3], [3, 1], [0, 4], [4, 2], [2, 0]] }, out: true, why: 'There are two rings, and both pass station 0. From 1 to 2, for example, a letter goes through 0 and 4.' },
    { in: { stations: 4, tubes: [[0, 1], [1, 2], [2, 0]] }, out: false, why: 'The first three can all write to each other. But station 3 has no tube at all.' },
  ],
  hidden: [
    { name: 'Only one station', in: { stations: 1, tubes: [] }, breaks: 'Code that expects a tube. There is nobody to write to, so nothing is missing.', catches: ['Is content with as many tubes as stations'] },
    { name: 'Two stations and one tube', in: { stations: 2, tubes: [[1, 0]] }, breaks: 'Asking only whether everybody can write to station 0. Nobody can write to station 1.', catches: ['Asks only who can write to station 0', 'Lets capsules fly in both directions'] },
    { name: 'Everything leads away from 0', in: { stations: 5, tubes: [[0, 3], [3, 1], [0, 2], [3, 4], [2, 4]] }, breaks: 'Searching only from station 0. It reaches everybody, and nobody can answer.', catches: ['Searches only from station 0', 'Is content with as many tubes as stations', 'Lets capsules fly in both directions'] },
    { name: 'Two rings apart', in: { stations: 6, tubes: [[4, 1], [1, 2], [2, 4], [0, 5], [5, 3], [3, 0]] }, breaks: 'Looking only whether each station has a tube in and a tube out. Here all have both, and the two rings still know nothing of each other.', catches: ['Looks only for a tube in and a tube out'] },
    { name: 'Two rings and one tube between them', in: { stations: 6, tubes: [[0, 1], [1, 0], [5, 4], [4, 3], [3, 2], [2, 5], [4, 0]] }, breaks: 'Asking only whether everybody can write to station 0. They can, but 0 and 1 cannot answer the others.', catches: ['Asks only who can write to station 0', 'Looks only for a tube in and a tube out'] },
    { name: 'The first and the last reach everybody', in: { stations: 5, tubes: [[4, 0], [0, 4], [4, 1], [1, 3], [3, 1], [0, 2], [2, 0]] }, breaks: 'Trying only the first and the last station. Both can write to everybody, but letters from 1 and 3 never get away from these two.', catches: ['Searches only from station 0', 'Looks only for a tube in and a tube out'] },
    { name: 'One ring against the numbers', in: { stations: 7, tubes: [[6, 5], [5, 4], [4, 3], [3, 2], [2, 1], [1, 0], [0, 6]] }, breaks: 'Going on only to higher numbers. There is one ring through all seven stations, and it is enough.' },
    { name: 'A station nobody thinks of', in: { stations: 5, tubes: [[0, 1], [1, 0], [1, 3], [3, 1], [0, 3], [4, 0], [1, 4]] }, breaks: 'Looking only at stations that come up in the list of tubes. Station 2 has no tube, and it counts as well.', catches: ['Forgets stations without a tube', 'Is content with as many tubes as stations'] },
    { name: 'Largest size, a large ring', size: 1000, make: (r, n) => hospital(r, n, 'ring'), breaks: 'A function that calls itself from station to station. The ring is 1,000 stations long.' },
    { name: 'Largest size, two halves', size: 1000, make: (r, n) => hospital(r, n, 'halves'), breaks: 'Searching only from station 0, which reaches everybody. Only one tube joins the halves, and none leads back.', catches: ['Searches only from station 0', 'Looks only for a tube in and a tube out'] },
    { name: 'Largest size, no way into one half', size: 1000, make: (r, n) => hospital(r, n, 'into'), breaks: 'Asking only whether everybody can write to station 0. They can, but nobody from the half of station 0 can write to the other half.', catches: ['Asks only who can write to station 0', 'Looks only for a tube in and a tube out'] },
    { name: 'Largest size, one station without a tube', size: 1000, make: (r, n) => hospital(r, n, 'alone'), breaks: 'Looking only at stations that come up in the list of tubes. One of the 1,000 does not.', catches: ['Forgets stations without a tube', 'Is content with as many tubes as stations'] },
  ],
  random(r, n) {
    if (n) return hospital(r, n, 'ring')
    const stations = r.int(1, 7), order = r.shuffle(upTo(stations)), tubes = []
    const add = (a, b) => { if (a !== b && !tubes.some((t) => t[0] === a && t[1] === b) && (stations > 3 || !tubes.some((t) => t[0] === b && t[1] === a))) tubes.push([a, b]) }
    if (stations > 1 && r.chance(0.75)) for (let i = 0; i < stations; i++) add(order[i], order[(i + 1) % stations])
    for (let k = r.int(0, 4); k > 0; k--) add(r.int(0, stations - 1), r.int(0, stations - 1))
    if (r.chance(0.25)) tubes.splice(0, 1)
    return { stations, tubes: r.shuffle(tubes) }
  },
  worst: (n) => ({ stations: n, tubes: upTo(2 * n).map((i) => [i >> 1, ((i >> 1) + 1 + (i % 2)) % n]) }),
  approaches: [{ code: { js: `
function everybodyCanWrite(stations, tubes) {
  const goals = Array.from({ length: stations }, () => []);
  const origins = Array.from({ length: stations }, () => []);
  for (const [a, b] of tubes) {
    goals[a].push(b);
    origins[b].push(a);
  }

  function findsAll(near) {
    const seen = Array(stations).fill(false), stack = [0];
    seen[0] = true;
    let found = 1;
    while (stack.length) {
      for (const other of near[stack.pop()]) {    //@ look
        if (seen[other]) continue;
        seen[other] = true;
        found++;
        stack.push(other);
      }
    }
    return found === stations;
  }

  if (!findsAll(goals)) return false;             //@ there left
  if (!findsAll(origins)) return false;           //@ back missing
  return true;                                    //@ end
}
` } }],
}
