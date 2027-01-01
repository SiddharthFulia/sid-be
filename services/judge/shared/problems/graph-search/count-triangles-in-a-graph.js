// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const FIRST = [[0, 1], [4, 5], [2, 0], [0, 3], [1, 2], [5, 0], [6, 4], [3, 2], [0, 4], [5, 6]]
const key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`)
const wheel = (n) => ({ n, links: [...upTo(n - 1).map((i) => [0, i + 1]), ...upTo(Math.max(0, n - 2)).map((i) => [i + 1, i + 2])] })
export default {
  level: 'medium',
  call: {
    name: 'countTeams',
    takes: {
      n: { type: 'int', label: 'Hikers', min: 1, max: 2500, most: 8 },
      links: { type: 'int[][]', label: 'Who knows whom', min: 0, max: 2499, least: 0, upTo: 10000, most: 14 },
    },
    gives: 'int',
    valid({ n, links }) {
      if (links.some((x) => x.length !== 2)) return 'Each entry needs two hikers, such as [0, 3].'
      const far = links.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no hiker ${far}. With ${n} hikers the last one is ${n - 1}.`
      if (links.some(([a, b]) => a === b)) return 'An entry needs two different hikers.'
      if (new Set(links.map(([a, b]) => key(a, b))).size < links.length) return 'Each pair is written down only once, and [1, 0] is the same pair as [0, 1].'
    },
  },
  examples: [
    { in: { n: 7, links: FIRST }, out: 4, why: 'The teams are 0 1 2, 0 2 3, 0 4 5 and 4 5 6. Hiker 0 belongs to three of them. 1, 0 and 4 are no team, because 1 and 4 do not know each other.' },
    { in: { n: 4, links: [[0, 1], [1, 2], [2, 3], [3, 0]] }, out: 0, why: 'The four know each other round in a ring. Of any three, two have never met.' },
    { in: { n: 4, links: [[0, 1], [2, 1], [2, 0], [3, 0], [1, 3], [2, 3]] }, out: 4, why: 'Everybody knows everybody. Each of the four can stay at home, and the other three are a team.' },
  ],
  cases: [
    { name: 'One hiker', in: { n: 1, links: [] } },
    { name: 'Three who all know each other', in: { n: 3, links: [[0, 1], [1, 2], [2, 0]] } },
    { name: 'Three in a row', in: { n: 3, links: [[0, 1], [1, 2]] } },
    { name: 'One knows all, the others nobody', in: { n: 6, links: [[3, 0], [3, 1], [3, 2], [3, 4], [3, 5]] } },
    { name: 'One in the middle of a ring', in: { n: 6, links: [[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] } },
    { name: 'Two teams that never meet', in: { n: 7, links: [[4, 6], [5, 4], [6, 5], [2, 1], [0, 2], [1, 0]] } },
    { name: 'Two teams with a common pair', in: { n: 4, links: [[1, 2], [0, 1], [2, 0], [3, 1], [2, 3]] } },
    { name: 'Everybody knows everybody', in: { n: 6, links: upTo(6).flatMap((a) => upTo(a).map((b) => (a + b) % 2 ? [a, b] : [b, a])) } },
  ],
  large: [300, 2500],
  random(r, n) {
    const size = n || r.int(3, 7), seen = new Set(), links = [], hub = r.int(0, size - 1)
    const add = (a, b) => { if (a !== b && !seen.has(key(a, b))) { seen.add(key(a, b)); links.push(r.chance(0.5) ? [a, b] : [b, a]) } }
    // Friends live near each other, so that there are triangles, and one hiker knows many
    const m = n ? size * 4 : r.int(2, Math.min(12, (size * (size - 1)) / 2))
    for (let k = 0; k < (n ? 40 * m : m) && links.length < m; k++) {
      const a = r.int(0, size - 1)
      add(a, n ? (r.chance(0.2) ? hub : Math.min(size - 1, a + r.int(1, 6))) : r.int(0, size - 1))
    }
    return { n: size, links: r.shuffle(links) }
  },
  worst: (n) => wheel(Math.max(3, n)),
  approaches: [{ code: { js: `
function countTeams(n, links) {
  const friends = Array(n).fill(0);
  for (const [a, b] of links) {
    friends[a]++;                              //@ friends
    friends[b]++;
  }

  const arrows = Array.from({ length: n }, () => []);
  for (const [a, b] of links) {
    const first = friends[a] < friends[b] || (friends[a] === friends[b] && a < b);      //@ turn
    if (first) arrows[a].push(b);              //@ turn
    else arrows[b].push(a);
  }

  const marked = Array(n).fill(-1);
  let teams = 0;
  for (let a = 0; a < n; a++) {
    for (const b of arrows[a]) marked[b] = a;  //@ mark
    for (const b of arrows[a]) {
      for (const c of arrows[b]) if (marked[c] === a) teams++;     //@ count
    }
  }
  return teams;                                //@ end
}
` } }],
}
