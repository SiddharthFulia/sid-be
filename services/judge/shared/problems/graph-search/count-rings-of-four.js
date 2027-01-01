// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`)
const FIRST = [[0, 1], [3, 1], [2, 0], [2, 3], [4, 0], [3, 4], [5, 3], [6, 5], [4, 6]]
const pairs = (k) => (k * (k - 1)) / 2
const all = (n) => range(0, n).flatMap((a) => range(a + 1, n).map((b) => [a, b]))
const mixed = (r, n, links) => { const name = r.shuffle(range(0, n)); return { n, links: r.shuffle(links).map(([a, b]) => (r.chance(0.5) ? [name[a], name[b]] : [name[b], name[a]])) } }
export default {
  level: 'very hard',
  sections: ['hashing'],
  call: {
    name: 'countRounds',
    takes: {
      n: { type: 'int', label: 'Members', min: 1, max: 50000, most: 8 },
      links: { type: 'int[][]', label: 'Who knows whom', min: 0, max: 49999, least: 0, upTo: 50000, most: 14 },
    },
    gives: 'int',
    valid({ n, links }) {
      if (links.some((x) => x.length !== 2)) return 'Each entry needs two members, such as [0, 3].'
      const far = links.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no member ${far}. With ${n} members the last one is ${n - 1}.`
      if (links.some(([a, b]) => a === b)) return 'An entry needs two different members.'
      if (new Set(links.map(([a, b]) => key(a, b))).size < links.length) return 'Each pair is written down only once, and [1, 0] is the same pair as [0, 1].'
    },
  },
  examples: [
    { in: { n: 7, links: FIRST }, out: 4, why: '0 and 3 both know 1, 2 and 4. Any two of these three can sit between them, which makes 3 rounds. The fourth one is 3, 4, 6, 5.' },
    { in: { n: 5, links: [[0, 1], [2, 0], [1, 2], [2, 3], [4, 2], [3, 4]] }, out: 0, why: 'Two groups of three who know each other, and 2 belongs to both. For a round of four, 2 would have to sit at two sides of the table.' },
    { in: { n: 4, links: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [3, 1]] }, out: 3, why: 'Everybody knows everybody. Opposite 0 can sit 1, 2 or 3, and each time the other two have other neighbours.' },
  ],
  hidden: [
    { name: 'A single member', in: { n: 1, links: [] }, breaks: 'Expecting at least one pair. Nobody knows anybody here, and the answer is 0.' },
    { name: 'Just one round', in: { n: 4, links: [[2, 0], [0, 3], [3, 1], [1, 2]] }, breaks: 'Counting the round once for each of its people, or once for each of its two pairs of opposites.', catches: ['Counts a round at each of its four people', 'Counts both pairs of opposites'] },
    { name: 'A ring of five', in: { n: 5, links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] }, breaks: 'Going two steps and then two steps back the same way. Every two opposites have one common friend, and for a round there have to be two.', catches: ['Goes back to where it came from'] },
    { name: 'A round whose opposites know each other', in: { n: 4, links: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]] }, breaks: 'Leaving this round out. It does not matter that 0 and 2 know each other, they just sit opposite.', catches: ['Wants opposites who don’t know each other'] },
    { name: 'Two with five common friends', in: { n: 7, links: [[5, 0], [6, 0], [5, 1], [1, 6], [2, 5], [6, 2], [5, 3], [6, 3], [4, 6], [4, 5]] }, breaks: 'Counting one round for two opposites. Any two of the five friends can sit between them, and that makes 10.', catches: ['Counts one round for each two opposites'] },
    { name: 'Five who all know each other', in: { n: 5, links: all(5) }, breaks: 'Counting groups of four people. There are 5 such groups, and each can sit down in three ways.', catches: ['Counts the same four people only once', 'Wants opposites who don’t know each other'] },
    { name: 'One in the middle of six', in: { n: 7, links: [...range(0, 6).map((x) => [6, x]), ...range(0, 6).map((x) => [x, (x + 1) % 6])] }, breaks: 'Missing rounds with a member who knows all others. 6 sits down with any three who are next to each other in the ring.', catches: ['Takes each pair only as it is written'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Comparing every member with every other one. That is more than a billion pairs, and nearly all have no common friend.', catches: ['every-two-opposites'] },
    { name: 'Largest size, a net of squares', size: 50000, make: (r, n, wide = Math.min(250, n >> 1), high = Math.floor((n >> 1) / wide)) => mixed(r, n, range(0, high).flatMap((y) => range(0, wide).flatMap((x) => [...(x + 1 < wide ? [[y * wide + x, y * wide + x + 1]] : []), ...(y + 1 < high ? [[y * wide + x, (y + 1) * wide + x]] : [])]))), want: () => 249 * 99, breaks: 'Counting a round more than once. Each of the 24,651 squares of the net is exactly one round.', catches: ['Counts both pairs of opposites', 'every-two-opposites'] },
    { name: 'Largest size, one knows nearly all', size: 50000, make: (r, n, few = Math.min(24, (n - 3) >> 1)) => ({ n, links: r.shuffle([...range(0, n - 1 - few).map((x) => [x, n - 1]), ...range(0, few + 1).map((x) => [x, x + 1])]) }), want: () => 24, breaks: 'Asking the last member for all friends again each time. 49,975 others know this one, so that makes more than a billion looks.', catches: ['every-two-opposites', 'two-steps-from-each'] },
    { name: 'Largest size, two know half the club', size: 50000, make: (r, n) => ({ n, links: r.shuffle(range(2, (n >> 1) + 1).flatMap((x) => [[x, 0], [1, x]])) }), want: () => pairs(24999), breaks: 'Counting one round for two opposites. 0 and 1 have 24,999 common friends, and that makes 312,462,501 rounds.', catches: ['every-two-opposites', 'Counts one round for each two opposites'] },
    { name: 'Everybody knows everybody', size: 316, make: (r, n) => mixed(r, n, all(n)), want: ({ n }) => (n * (n - 1) * (n - 2) * (n - 3)) / 8, breaks: 'Halving at the end, in 32 bits. There are 1,222,873,785 rounds, and twice as many are more than 2,147,483,647.', catches: ['Halves only at the end, in 32 bits', 'Wants opposites who don’t know each other'] },
  ],
  random(r, n) {
    const size = n || r.int(4, 7), most = (size * (size - 1)) / 2, m = Math.min(most, n ? size : r.int(3, 13)), seen = new Set(), links = []
    for (let k = 0; k < 40 * m && links.length < m; k++) {
      const a = r.int(0, size - 1), b = n && r.chance(0.8) ? Math.min(size - 1, a + r.int(1, 6)) : r.int(0, size - 1)
      if (a === b || seen.has(key(a, b))) continue
      seen.add(key(a, b))
      links.push(r.chance(0.5) ? [a, b] : [b, a])
    }
    return n ? mixed(r, size, links) : { n: size, links }
  },
  approaches: [{ code: { js: `
function countRounds(n, links) {
  const friends = Array.from({ length: n }, () => []);
  for (const [a, b] of links) {
    friends[a].push(b);
    friends[b].push(a);
  }
  const order = [...friends.keys()];                     //@ begin
  order.sort((x, y) => friends[y].length - friends[x].length);    //@ begin
  const gone = new Uint8Array(n), tally = new Int32Array(n);
  let total = 0;                                         //@ begin
  for (const a of order) {
    gone[a] = 1;                                         //@ leave
    for (const b of friends[a]) {
      if (gone[b]) continue;
      for (const c of friends[b]) if (!gone[c]) tally[c]++;    //@ tally
    }
    for (const b of friends[a]) {
      if (gone[b]) continue;
      for (const c of friends[b]) {
        total += (tally[c] * (tally[c] - 1)) / 2;        //@ add
        tally[c] = 0;
      }
    }
  }
  return total;                                          //@ end
}
` } }],
}
