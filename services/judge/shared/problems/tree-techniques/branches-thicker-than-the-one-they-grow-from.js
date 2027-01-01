// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function grow(branches) {
  const place = new Map(branches.map(([tag], i) => [tag, i])), on = branches.map(([, from]) => (from === 0 ? -1 : place.get(from) ?? null)), kids = branches.map(() => [])
  on.forEach((p, i) => { if (p !== null && p >= 0) kids[p].push(i) })
  const trunk = on.indexOf(-1), order = trunk < 0 ? [] : [trunk]
  for (const i of order) for (const k of kids[i]) order.push(k)
  return { on, kids, trunk, order }
}
const planted = (n, on, mm, tagOf) => range(0, n).map((i) => [tagOf(i), i ? tagOf(on(i)) : 0, mm(i)])
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'measureAgain',
    takes: { branches: { type: 'int[][]', label: 'Branches: tag, parent, mm', min: 0, max: 1000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int[]',
    valid({ branches }) {
      if (branches.some((b) => b.length !== 3)) return 'Each branch needs three numbers: its tag, the tag it grows from, and its thickness.'
      if (branches.some(([tag, , mm]) => tag < 1 || mm < 1 || mm > 5000)) return 'Tags begin with 1, and the thickness is between 1 and 5,000 mm.'
      if (new Set(branches.map((b) => b[0])).size < branches.length) return 'Two branches have the same tag.'
      if (branches.filter((b) => b[1] === 0).length !== 1) return 'Exactly one entry is the trunk. Write 0 as the tag it grows from.'
      const { on, order } = grow(branches)
      if (on.includes(null)) return 'A branch grows from a tag that is not in the list.'
      if (order.length < branches.length) return 'Some branches grow from each other in a circle. All have to lead back to the trunk.'
      return undefined
    },
  },
  examples: [
    { in: { branches: [[31, 14, 60], [43, 27, 55], [14, 0, 95], [52, 31, 70], [27, 14, 40], [66, 27, 40], [75, 52, 20], [18, 31, 35]] }, out: [43, 52], why: 'Branch 43 has 55 mm and grows from 27 with 40 mm. Branch 52 has 70 mm and grows from 31 with 60 mm. Branch 66 is as thick as 27, and that is fine.' },
    { in: { branches: [[8, 5, 30], [5, 0, 80], [2, 8, 30]] }, out: [], why: '8 is thinner than the trunk, and 2 is exactly as thick as 8.' },
    { in: { branches: [[3, 0, 12], [9, 3, 20], [4, 9, 25], [6, 4, 21]] }, out: [9, 4], why: 'The branches get thicker on the way out from 12 to 20 to 25. 6 is thicker than the trunk, but it grows from 4, and that one is thicker still.' },
  ],
  hidden: [
    { name: 'Only the trunk', in: { branches: [[7, 0, 300]] }, breaks: 'Taking 0 mm for the branch that the trunk grows from. Then the trunk is thicker and gets into the answer.' },
    { name: 'Two branches, equally thick', in: { branches: [[1, 0, 5000], [2, 1, 5000]] }, breaks: 'Writing `>=` instead of `>`. Both have 5,000 mm, and nobody has to climb up again.', catches: ['Takes equally thick ones too'] },
    { name: 'The trunk stands last', in: { branches: [[3, 2, 9], [2, 1, 8], [1, 0, 7]] }, breaks: 'Comparing while the map is still being filled. Each branch stands before the one it grows from, and all the answers are missed.', catches: ['Knows only the branches read so far'] },
    { name: 'Thicker than the trunk, but in order', in: { branches: [[1, 0, 1], [2, 1, 50], [3, 2, 40]] }, breaks: 'Comparing with the trunk. 3 is thicker than it, but thinner than 2, from which it grows.', catches: ['Compares every branch with the trunk'] },
    { name: 'Tags with large gaps', in: { branches: [[1000000, 0, 20], [999999, 1000000, 30], [5, 999999, 10]] }, breaks: 'Taking the tag for a place in the list. There are three entries, and the tags go up to a million.', catches: ['Takes the tag for the place in the list'] },
    { name: 'The same tags as places', in: { branches: [[2, 0, 10], [1, 2, 20], [3, 1, 15]] }, breaks: 'Again the tag as a place. All tags from 1 to 3 are there, only not in this order, so it goes wrong without an error.', catches: ['Takes the tag for the place in the list'] },
    { name: 'One branch carries three', in: { branches: [[4, 0, 30], [8, 4, 31], [6, 4, 29], [7, 4, 32]] }, breaks: 'Returning the tag of the branch below. It would be 4, the trunk, and twice at that. Wanted are 8 and 7.', catches: ['Returns the branch they grow from'] },
    { name: 'Later in the list, smaller tag', in: { branches: [[50, 0, 3], [40, 50, 4], [20, 50, 2], [30, 50, 5]] }, breaks: 'Sorting the answer by tag. 40 stands before 30 in the list, so it comes first.', catches: ['Sorts the answer by tag'] },
    { name: 'A thousand by chance', size: 1000, make: 'random', breaks: 'Comparing with the trunk, or `>=` in place of `>`. Among 1,000 branches there is an example for nearly every mistake.', catches: ['Compares every branch with the trunk', 'Knows only the branches read so far'] },
    { name: 'Largest size, all on the trunk', size: 100000, make: (r, n) => ({ branches: planted(n, () => 0, (i) => (i ? 1 + (i % 5000) : 2500), (i) => n - i).reverse() }), breaks: 'Searching the list for each branch. All grow from the trunk, and its entry is the last one.', catches: ['search-the-list', 'Knows only the branches read so far'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => ({ branches: planted(n, (i) => i - 1, (i) => 5000 - (i % 2500), (i) => i + 1).reverse() }), want: ({ branches: { length: n } }) => range(1, Math.ceil(n / 2500)).map((k) => k * 2500 + 1).reverse(), breaks: 'Going along the row of 100,000 branches by recursion. There is no need to go anywhere, one look is enough.', catches: ['search-the-list', 'Knows only the branches read so far'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Searching again for each branch, now with tags that are spread over a million numbers.', catches: ['search-the-list', 'Takes equally thick ones too', 'Compares every branch with the trunk'] },
  ],
  random(r, n = r.int(1, 8)) {
    const small = n <= 8, near = r.chance(0.5), most = small ? 9 : 5000, tags = small ? r.shuffle(range(1, 30)) : r.shuffle(range(0, n)).map((i) => i * 10 + r.int(1, 10))
    return { branches: r.shuffle(planted(n, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1), () => r.int(1, most), (i) => tags[i])) }
  },
  worst: (n) => ({ branches: planted(n, () => 0, (i) => 1 + (i % 9), (i) => i + 1).reverse() }),
  approaches: [{ code: { js: `
function measureAgain(branches) {
  const thick = new Map();
  for (const [tag, , mm] of branches) thick.set(tag, mm);    //@ fill
  const again = [];
  for (const [tag, parent, mm] of branches) {
    if (parent === 0) continue;
    if (mm > thick.get(parent)) {                  //@ look
      again.push(tag);                             //@ thick
    }
  }
  return again;                                    //@ end
}
` } }],
}
