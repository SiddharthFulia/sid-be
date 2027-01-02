// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
function grumpy(r, n) {
  const got = r.shuffle(upTo(n)), writer = Array(n)
  got.forEach((h, l) => { writer[h] = l })
  const last = (x) => [...r.shuffle(upTo(n)).filter((y) => y !== x), x]
  return { lake: got.map(last), hill: writer.map(last), got }
}
export default {
  level: 'easy',
  call: {
    name: 'rivals',
    takes: {
      lake: { type: 'int[][]', label: 'Lists by the lake', min: 0, max: 399, least: 1, upTo: 400, most: 4 },
      hill: { type: 'int[][]', label: 'Lists on the hill', min: 0, max: 399, least: 1, upTo: 400, most: 4 },
      got: { type: 'int[]', label: 'Friend of each at the lake', min: 0, max: 399, least: 1, upTo: 400, most: 4 },
    },
    gives: 'int[][]',
    valid({ lake, hill, got }) {
      const n = lake.length, whole = (row) => row.length === n && new Set(row).size === n && row.every((x) => x < n)
      if (hill.length !== n || got.length !== n) return 'Both schools need the same number of children, and each child by the lake one friend.'
      if (!lake.every(whole) || !hill.every(whole)) return `Each list has to name all ${n} children of the other school once.`
      if (!whole(got)) return 'Each child on the hill is the friend of exactly one by the lake.'
    },
  },
  examples: [
    { in: { lake: [[2, 1, 0, 3], [0, 2, 1, 3], [2, 0, 3, 1], [3, 2, 1, 0]], hill: [[1, 0, 2, 3], [1, 2, 3, 0], [0, 2, 3, 1], [2, 0, 1, 3]], got: [3, 0, 1, 2] }, out: [[0, 2], [2, 2], [2, 3]], why: 'Lake 0 got its last choice, 3, and would rather have 2, 1 or 0. Of these only hill 2 prefers lake 0 to its own friend, lake 3. Lake 2 has two such pairs.' },
    { in: { lake: [[1, 0, 2], [1, 2, 0], [0, 1, 2]], hill: [[2, 0, 1], [0, 2, 1], [1, 0, 2]], got: [1, 2, 0] }, out: [], why: 'Lake 1 would rather have hill 1, but hill 1 already has its favourite. All the others have theirs as well, so nobody finds somebody to change with.' },
    { in: { lake: [[1, 0], [0, 1]], hill: [[1, 0], [0, 1]], got: [0, 1] }, out: [[0, 1], [1, 0]], why: 'Everybody has the wrong friend. If the two at the lake swap, all four are content.' },
  ],
  hidden: [
    { name: 'One child in each school', in: { lake: [[0]], hill: [[0]], got: [0] }, breaks: 'Listing the pen friends themselves, for example with “smaller or equal”. The two have each other, so they are no rivals.' },
    { name: 'Only the lake wants to change', in: { lake: [[2, 0, 1], [0, 1, 2], [1, 2, 0]], hill: [[0, 2, 1], [1, 0, 2], [2, 1, 0]], got: [0, 1, 2] }, breaks: 'Being content if one of the two wants to change. All by the lake would, but everybody on the hill has the favourite.', catches: ['Asks only the lake'] },
    { name: 'Only the hill wants to change', in: { lake: [[1, 2, 0], [2, 0, 1], [0, 1, 2]], hill: [[1, 0, 2], [2, 1, 0], [0, 2, 1]], got: [1, 2, 0] }, breaks: 'The same the other way round. Here only the hill is unhappy.', catches: ['Asks only the hill'] },
    { name: 'One who could choose among three', in: { lake: [[1, 3, 0, 2], [3, 1, 0, 2], [0, 1, 2, 3], [1, 0, 3, 2]], hill: [[0, 3, 1, 2], [0, 2, 3, 1], [3, 1, 0, 2], [0, 1, 2, 3]], got: [2, 3, 0, 1] }, breaks: 'Going on to the next child after the first hit. Lake 0 has three pairs.', catches: ['Stops at the first one for each child'] },
    { name: 'Everybody has the last choice', in: { lake: [[1, 2, 3, 0], [2, 3, 0, 1], [3, 0, 1, 2], [0, 1, 2, 3]], hill: [[2, 1, 3, 0], [0, 3, 2, 1], [1, 0, 3, 2], [0, 2, 1, 3]], got: [0, 1, 2, 3] }, breaks: 'Anything that leaves out pairs. Except for the pen friends, every pair counts here, and there are twelve.', catches: ['Stops at the first one for each child', 'Sorts by the hill'] },
    { name: 'Friends with other numbers', in: { lake: [[2, 0, 1], [2, 1, 0], [0, 1, 2]], hill: [[0, 2, 1], [1, 0, 2], [2, 0, 1]], got: [2, 0, 1] }, breaks: 'Taking `got[h]` for the friend of a child on the hill. The list is about those by the lake.', catches: ['Reads friend in the wrong direction'] },
    { name: 'A list is not a table of places', in: { lake: [[2, 0, 1], [1, 2, 0], [0, 2, 1]], hill: [[1, 2, 0], [1, 0, 2], [1, 2, 0]], got: [1, 2, 0] }, breaks: 'Reading `lake[l][h]` as the place of `h`. It is the child who stands at place `h`.', catches: ['Takes the lists for tables of places'] },
    { name: 'Two for the same on the hill', in: { lake: [[0, 1, 2], [0, 2, 1], [2, 1, 0]], hill: [[1, 0, 2], [0, 1, 2], [2, 0, 1]], got: [1, 2, 0] }, breaks: 'Sorting by the hill. Both pairs have the same child there, so the order of the lake is the one that counts.' },
    { name: 'Random, size 60', size: 60, make: 'random', breaks: 'Sorting the pairs by the child on the hill, because that loop came first.', catches: ['Sorts by the hill', 'Reads friend in the wrong direction'] },
    { name: 'Largest size, by chance', size: 400, make: 'random', breaks: 'Asking only one of the two. About a quarter of all pairs are right, and half of them if only one is asked.', catches: ['Asks only the lake', 'Asks only the hill', 'Adds up the places of both'] },
    { name: 'Largest size, all alike', size: 400, make: (r, n) => { const a = r.shuffle(upTo(n)), b = r.shuffle(upTo(n)), got = Array(n); a.forEach((h, i) => { got[b[i]] = h }); return { lake: upTo(n).map(() => a), hill: upTo(n).map(() => b), got } }, want: () => [], breaks: 'Asking only one of the two. All have the same wishes, and the best got the best. So nobody can offer anybody something better.', catches: ['Asks only the lake', 'Asks only the hill'] },
    { name: 'Largest size, nobody is content', size: 400, make: (r, n) => grumpy(r, n), want: ({ got }) => upTo(got.length).flatMap((l) => upTo(got.length).filter((h) => h !== got[l]).map((h) => [l, h])), breaks: 'Looking up the place of the friend again and again. It is always the last in the list, so each search reads all of it.', catches: ['Stops at the first one for each child'] },
  ],
  random(r, n) {
    const size = n ?? r.int(1, 4), row = () => r.shuffle(upTo(size))
    return { lake: r.list(size, row), hill: r.list(size, row), got: row() }
  },
  worst: (n) => { const turned = (i) => upTo(n).map((k) => (i + 1 + k) % n); return { lake: upTo(n).map(turned), hill: upTo(n).map(turned), got: upTo(n) } },
  approaches: [{ code: { js: `
function rivals(lake, hill, got) {
  const n = got.length;
  const places = (lists) => lists.map((row) => {
    const table = Array(n).fill(0);
    row.forEach((other, place) => { table[other] = place; });   //@ turn
    return table;
  });

  const atLake = places(lake), atHill = places(hill), writer = Array(n).fill(0);
  got.forEach((h, l) => { writer[h] = l; });
  const pairs = [];
  for (let l = 0; l < n; l++) {
    for (let h = 0; h < n; h++) {
      const lakeWants = atLake[l][h] < atLake[l][got[l]];   //@ compare
      if (lakeWants && atHill[h][l] < atHill[h][writer[h]]) {   //@ compare
        pairs.push([l, h]);                    //@ pair
      }
    }
  }
  return pairs;                                //@ end
}
` } }],
}
