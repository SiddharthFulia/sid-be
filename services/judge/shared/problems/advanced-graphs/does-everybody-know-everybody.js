// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const name = ([a, b]) => `${a}–${b}`
function party(r, n, stranger) {
  let k = 2
  while ((k * (k + 1)) / 2 <= n) k++
  const people = Math.max(k + 2, n >> 1), group = r.shuffle(upTo(people)).slice(0, k), pairs = []
  for (let j = 0; j < k; j++) for (let i = 0; i < j; i++) pairs.push(r.chance(0.5) ? [group[i], group[j]] : [group[j], group[i]])
  if (stranger) pairs[pairs.length - 1] = [...pairs[0]].reverse()
  const inside = new Set(group), others = upTo(people).filter((x) => !inside.has(x))
  while (pairs.length < n) { const a = r.pick(others), b = r.pick(group); pairs.push([a, b]) }
  return { people, pairs: r.shuffle(pairs), group }
}
function crowdOf(r, n, count) {
  const pairs = []
  for (let step = 1; pairs.length < count && step < n; step++) for (let a = 0; a + step < n && pairs.length < count; a++) pairs.push([a + step, a])
  return { people: n, pairs: r.shuffle(pairs), group: r.shuffle(upTo(n)) }
}
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'allKnow',
    takes: {
      people: { type: 'int', label: 'Travellers', min: 1, max: 100000, most: 7 },
      pairs: { type: 'int[][]', label: 'Pairs who know each other', min: 0, max: 99999, least: 0, upTo: 200000, most: 12 },
      group: { type: 'int[]', label: 'The group', min: 0, max: 99999, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'bool',
    valid({ people, pairs, group }) {
      if (pairs.some((p) => p.length !== 2)) return 'Each pair needs two travellers, such as [0, 3].'
      for (const [a, b] of pairs) {
        if (a >= people || b >= people) return `There is no traveller ${Math.max(a, b)}. With ${people} on the platform the last one is ${people - 1}.`
        if (a === b) return 'A pair needs two different travellers.'
      }
      const far = group.find((x) => x >= people)
      if (far !== undefined) return `There is no traveller ${far}. With ${people} on the platform the last one is ${people - 1}.`
      if (new Set(group).size < group.length) return 'Name each traveller of the group only once.'
    },
  },
  examples: [
    { in: { people: 6, pairs: [[4, 1], [0, 4], [1, 3], [3, 4], [1, 4], [5, 3], [1, 0], [2, 5]], group: [4, 1, 3, 0] }, out: false, why: 'Four people are 6 pairs. Five of them know each other, but 3 and 0 have never met. That 4 and 1 stand in the list twice does not help.' },
    { in: { people: 5, pairs: [[2, 0], [4, 1], [3, 4], [1, 3], [0, 4]], group: [1, 4, 3] }, out: true, why: 'The pairs 1–4, 1–3 and 4–3 all stand in the list. Traveller 0 does not belong to the group.' },
    { in: { people: 3, pairs: [[0, 2]], group: [1] }, out: true, why: 'Traveller 1 knows nobody. But in a group of one there are no two people who could be strangers.' },
  ],
  hidden: [
    { name: 'One traveller alone', in: { people: 1, pairs: [], group: [0] }, breaks: 'Asking whether everybody knows everybody, oneself included. Nobody stands in the list together with himself.', catches: ['Asks everybody about himself as well'] },
    { name: 'Two old friends', in: { people: 3, pairs: [[2, 0]], group: [0, 2] }, breaks: 'Looking for the pair only in the order of the group. The list has it as [2, 0].', catches: ['Looks for each pair in one order only'] },
    { name: 'A tour guide and two guests', in: { people: 5, pairs: [[3, 0], [4, 3], [3, 1]], group: [3, 0, 1] }, breaks: 'Asking only the first one of the group. 3 knows both others, but those two are strangers.', catches: ['Asks only the first one of the group'] },
    { name: 'Everybody has enough friends', in: { people: 6, pairs: [[0, 1], [3, 0], [1, 4], [2, 5], [4, 2]], group: [0, 1, 2] }, breaks: 'Counting how many people each one knows. Two each would be enough, but some of them are not in the group.', catches: ['Counts friends outside the group too'] },
    { name: 'A list with an old entry', in: { people: 4, pairs: [[1, 2], [0, 3], [2, 3], [2, 1], [1, 0]], group: [2, 1, 3] }, breaks: 'Counting entries and not pairs. Three entries lie inside the group of three, but two of them say the same.', catches: ['Counts a pair twice when it is told twice', 'Counts friends outside the group too'] },
    { name: 'Everything told twice', in: { people: 4, pairs: [[0, 1], [1, 3], [3, 0], [1, 0], [3, 1], [0, 3]], group: [3, 1, 0] }, breaks: 'Counting entries and not pairs. Here they are twice as many as the group has pairs.', catches: ['Counts a pair twice when it is told twice'] },
    { name: 'The last pair of all', in: { people: 5, pairs: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [3, 4], [4, 2]], group: [0, 1, 2, 3] }, breaks: 'Stopping as soon as two people know all others. Only 2 and 3 are strangers, and each has a friend outside.', catches: ['Asks only the first one of the group', 'Counts friends outside the group too'] },
    { name: 'Friends in a circle', in: { people: 5, pairs: [[3, 1], [4, 1], [4, 0], [0, 3]], group: [3, 1, 4, 0] }, breaks: 'Asking only whether those who stand side by side in the group know each other. Here even the last one knows the first, but 3 and 4 are strangers.' },
    { name: 'Two pairs with one number', in: { people: 100000, pairs: [[3, 2], [2, 42951], [67299, 2], [3, 42951], [3, 67299], [42951, 67299]], group: [2, 42951, 67299, 3] }, breaks: 'Turning a pair into the number a · people + b in 32 bits. Then 2 and 3 get the same number as 42,951 and 67,299, and one pair seems to be missing.' },
    { name: 'A large party', size: 200000, make: (r, n) => party(r, n, false), want: () => true, breaks: 'Searching the list for every pair. 632 people are 199,396 pairs, and each search reads about 100,000 entries.', catches: ['search-the-list', 'Looks for each pair in one order only'] },
    { name: 'A large party with a stranger', size: 200000, make: (r, n) => party(r, n, true), want: () => false, breaks: 'Counting entries: one pair is missing and another one told twice, so their number fits. And searching the list, once more.', catches: ['search-the-list', 'Counts a pair twice when it is told twice'] },
    { name: 'Nearly the whole platform', size: 92683, make: (r, n) => crowdOf(r, n, n === 92683 ? 55607 : n), want: () => false, breaks: 'Counting the needed pairs in 32 bits. 92,683 · 92,682 / 2 comes out as 55,607 there, just as many as the list has.' },
    { name: 'Everybody at once', size: 100000, make: (r, n) => crowdOf(r, n, 2 * n), want: () => false, breaks: 'Writing down all pairs of the group before looking for the first one. There are nearly 5 billion of them.' },
  ],
  random(r, n) {
    const people = n ?? r.int(1, 7), group = r.shuffle(upTo(people)).slice(0, n ? Math.min(n, 300) : r.int(1, Math.min(4, people))), pairs = []
    for (let a = 0; a < Math.min(people, 400); a++) for (let b = 0; b < a; b++) {
      const inside = group.includes(a) && group.includes(b)
      if (r.chance(inside ? 0.85 : 0.35)) pairs.push(r.chance(0.5) ? [a, b] : [b, a])
    }
    const more = pairs.length ? Array.from({ length: n ? 3 : r.int(0, 2) }, () => r.pick(pairs)).map(([a, b]) => (r.chance(0.5) ? [a, b] : [b, a])) : []
    return { people, pairs: r.shuffle(pairs).slice(0, n ?? 10).concat(more), group }
  },
  worst(n) {
    const k = Math.floor(Math.sqrt(2 * n)), pairs = upTo(k).flatMap((a) => upTo(a).map((b) => [a, b]))
    return { people: k, pairs, group: upTo(k) }
  },
  approaches: [{ code: { js: `
function allKnow(people, pairs, group) {
  const inside = Array(people).fill(false);
  for (const x of group) inside[x] = true;                 //@ mark
  const found = new Set();
  for (const [a, b] of pairs) {
    if (inside[a] && inside[b]) {                          //@ look
      found.add(Math.min(a, b) * people + Math.max(a, b)); //@ count
    }
  }
  const k = group.length;
  return found.size === (k * (k - 1)) / 2;                 //@ end
}
` } }],
}
