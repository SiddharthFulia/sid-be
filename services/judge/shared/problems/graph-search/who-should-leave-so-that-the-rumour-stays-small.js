// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const people = (k) => (k === 1 ? '1 person' : `${k} people`)
const FIRST = [[5, 0], [5, 7], [0, 3], [3, 7], [2, 5], [2, 1], [2, 4], [4, 9], [2, 9], [9, 8], [8, 6]]
const links = (r, n, k) => range(0, n < 2 ? 0 : k).map(() => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n] })
function twice(r, n) {
  const name = r.shuffle(range(0, n)), many = Math.max(1, n >> 2), friends = []
  for (let at = many; at < n;) {
    const size = Math.min(r.int(1, 4), n - at), who = r.int(0, many - 1)
    for (let i = 1; i < size; i++) friends.push([at + i - 1, at + i])
    friends.push([who, at])
    if (size > 1 && friends.length < n - many) friends.push([at + size - 1, r.chance(0.8) ? who : r.int(0, many - 1)])
    at += size
  }
  return { n, friends: r.shuffle([...friends, ...friends.map(([a, b]) => [b, a])].map(([a, b]) => [name[a], name[b]])), knows: r.shuffle(range(0, many)).map((i) => name[i]) }
}
export default {
  level: 'hard',
  sections: ['hashing'],
  call: {
    name: 'whoLeaves',
    takes: {
      n: { type: 'int', label: 'People', min: 1, max: 50000, most: 10 },
      friends: { type: 'int[][]', label: 'Friendships', min: 0, max: 49999, least: 0, upTo: 100000, most: 12 },
      knows: { type: 'int[]', label: 'Who knows the rumour', min: 0, max: 49999, least: 1, upTo: 50000, most: 6 },
    },
    gives: 'int',
    valid({ n, friends, knows }) {
      if (friends.some((x) => x.length !== 2)) return 'Each friendship needs two people, such as [3, 0].'
      const far = [...friends.flat(), ...knows].find((x) => x >= n)
      if (far !== undefined) return `There is nobody with the number ${far}. With ${people(n)} the last number is ${n - 1}.`
      const alone = friends.find(([a, b]) => a === b)
      if (alone) return `[${alone}]: a friendship needs two different people.`
      if (new Set(knows).size < knows.length) return 'Each person may stand in `knows` once.'
    },
  },
  examples: [
    { in: { n: 10, friends: FIRST, knows: [2, 5, 8] }, out: 5, why: 'Without 5 nobody tells 0, 3 and 7, and 6 people know it in the end: 2, 8, 1, 4, 9 and 6. If 2 or 8 leaves, it is 8 people.' },
    { in: { n: 5, friends: [[3, 0], [1, 2]], knows: [3, 1] }, out: 1, why: 'Each of the two would tell one friend. It makes no difference who leaves, so the smaller number is the answer. Nobody ever tells 4.' },
    { in: { n: 5, friends: [[0, 1], [1, 2], [2, 3], [3, 4]], knows: [4, 0] }, out: 0, why: '1, 2 and 3 can hear it from both sides. Whoever leaves, the other one tells them all.' },
  ],
  hidden: [
    { name: 'Only one person', in: { n: 1, friends: [], knows: [0] }, breaks: 'Returning nobody because nobody is spared. Exactly one person leaves in any case, and here it can only be 0.', catches: ['Finds nobody if nobody is spared'] },
    { name: 'Everybody has two sources', in: { n: 7, friends: [[1, 0], [0, 2], [2, 3], [4, 1], [3, 4], [5, 3], [1, 5], [2, 6]], knows: [3, 1] }, breaks: 'Taking the first one of the list when it makes no difference. 3 stands there first, but 1 is the smaller number.', catches: ['Takes the first of several', 'Finds nobody if nobody is spared'] },
    { name: 'Two links into a small group', in: { n: 8, friends: [[0, 1], [0, 2], [1, 2], [4, 3], [3, 5], [5, 7]], knows: [0, 4] }, breaks: 'Counting a group once for each friendship that leads into it. 0 has two friends in a group of two, but that spares two people and not four.', catches: ['Counts a group for each friendship'] },
    { name: 'Three friends who know each other', in: { n: 9, friends: [[6, 0], [1, 6], [6, 3], [0, 1], [3, 1], [2, 4], [4, 8], [8, 5], [5, 7]], knows: [6, 2] }, breaks: 'Adding the group once for each friend in it. Behind 6 stand three people and not nine, and behind 2 there are four.', catches: ['Counts a group for each friendship'] },
    { name: 'Two links, but one person', in: { n: 6, friends: [[5, 0], [0, 2], [2, 3], [3, 5], [1, 4]], knows: [1, 5] }, breaks: 'Taking two friendships for two people. Both of them lead to 5, so the group of three is spared when 5 leaves.', catches: ['Takes two friendships for two people'] },
    { name: 'Two who know it side by side', in: { n: 7, friends: [[2, 3], [2, 0], [3, 1], [1, 4], [3, 6]], knows: [2, 3] }, breaks: 'Seeing one large group with two people who know it, where nothing can be done. But 3 alone stands before 1, 4 and 6.', catches: ['Joins those who know it as well'] },
    { name: 'A long row between two', in: { n: 8, friends: [[3, 0], [6, 0], [1, 6], [4, 1], [7, 4], [2, 5]], knows: [3, 7, 5] }, breaks: 'Sharing out the four people between 3 and 7, a pair for each. Whoever of the two leaves, the other one still tells all four.', catches: ['Shares people out by who is nearer'] },
    { name: 'Many small groups', in: { n: 9, friends: [[1, 3], [3, 2], [2, 4], [8, 0], [8, 5], [6, 8], [8, 7]], knows: [1, 8] }, breaks: 'Comparing single groups. 1 stands before a group of three, and 8 before four people who live alone.', catches: ['Looks only at the largest group'] },
    { name: 'The one with the most friends', in: { n: 8, friends: [[2, 0], [2, 1], [2, 3], [2, 4], [6, 0], [1, 6], [3, 6], [6, 5], [5, 7], [4, 6]], knows: [2, 6] }, breaks: 'Sending away the one with the most friends, or giving up because both belong to one large group. 2 can spare nobody, as all its friends know 6 too.', catches: ['Joins those who know it as well'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Playing the night through for each person who knows it. That is 25,000 times nearly the whole village.', catches: ['try-each-one'] },
    { name: 'Largest size, all know it', size: 50000, make: (r, n) => ({ n, friends: links(r, n, 2 * n), knows: r.shuffle(range(0, n)) }), want: () => 0, breaks: 'Playing it through 50,000 times, only to see that there is nobody left who could be spared.', catches: ['try-each-one', 'Takes the first of several', 'Finds nobody if nobody is spared'] },
    { name: 'Largest size, every second one in a row', size: 50000, make: (r, n, name = r.shuffle(range(0, n))) => ({ n, friends: r.shuffle(range(1, n)).map((i) => [name[i - 1], name[i]]), knows: r.shuffle(range(0, n).filter((i) => i % 2 === 1 - (n % 2))).map((i) => name[i]) }), breaks: 'Playing it through 25,000 times. The people in between all have two sources, only the one at the end of the row has just one.', catches: ['try-each-one', 'Joins those who know it as well'] },
    { name: 'Largest size, one long row', size: 50000, make: (r, n, name = r.shuffle(range(0, n))) => ({ n, friends: r.shuffle(range(1, n)).map((i) => [name[i], name[i - 1]]), knows: [name[0], name[n >> 2]] }), want: ({ knows }) => knows[1], breaks: 'Going through a group with a function that calls itself. Behind the second person stands a row of more than 37,000 others.', catches: ['Joins those who know it as well'] },
    { name: 'Largest size, two long rows', size: 50000, make: (r, n, name = r.shuffle(range(0, n)), a = Math.floor((3 * n) / 4)) => ({ n, friends: r.shuffle(range(1, n).filter((i) => i !== a + 1)).map((i) => [name[i], name[i - 1]]), knows: [name[0], name[a], name[a + 1]] }), breaks: 'Giving each person to the nearest one who knows it. The longer row has one of them at each end, so only the shorter row can be spared.', catches: ['Shares people out by who is nearer'] },
    { name: 'Largest size, all friendships twice', size: 50000, make: (r, n) => twice(r, n), breaks: 'Mixing up friendships and people. Each friendship is listed twice here, and many groups hang on one person in several ways.', catches: ['try-each-one', 'Counts a group for each friendship', 'Takes two friendships for two people', 'Looks only at the largest group'] },
  ],
  random(r, n = r.int(1, 8)) {
    const some = n > 8 ? n >> 1 : r.int(1, Math.min(n, 4))
    return { n, friends: links(r, n, n > 8 ? 2 * n : r.int(0, n + 2)), knows: r.shuffle(range(0, n)).slice(0, some) }
  },
  worst: (n) => ({ n, friends: range(1, n).map((i) => [i - 1, i]), knows: range(0, n).filter((i) => i % 2 === 0) }),
  approaches: [{ code: { js: `
function whoLeaves(n, friends, knows) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b] of friends) {
    near[a].push(b);
    near[b].push(a);
  }
  const has = Array(n).fill(false), seen = Array(n).fill(false), spares = Array(n).fill(0);
  for (const p of knows) has[p] = true;                //@ begin
  for (let start = 0; start < n; start++) {
    if (has[start] || seen[start]) continue;
    const group = [start], edge = new Set();           //@ start
    seen[start] = true;                                //@ start
    for (const p of group) {
      for (const other of near[p]) {
        if (has[other]) {
          edge.add(other);                             //@ edge
        } else if (!seen[other]) {
          seen[other] = true;                          //@ walk
          group.push(other);                           //@ walk
        }
      }
    }
    if (edge.size !== 1) continue;                     //@ check
    for (const p of edge) spares[p] += group.length;   //@ spare
  }
  let best = knows[0];
  for (const p of knows) {
    if (spares[p] > spares[best] || (spares[p] === spares[best] && p < best)) best = p;
  }
  return best;                                         //@ end
}
` } }],
}
