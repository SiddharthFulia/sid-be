// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function walkOver(posts, fences, start = 0) {
  const at = upTo(posts).map(() => []), up = Array(posts).fill(null), order = [start]
  fences.forEach(([a, b], i) => { at[a].push(i); at[b].push(i) })
  for (const x of order) for (const i of at[x]) { const y = fences[i][0] + fences[i][1] - x; if (y !== start && !up[y]) { up[y] = { from: x, by: i }; order.push(y) } }
  return { order, up }
}
function collect(owner) {
  const alone = new Map(), pairs = []
  owner.forEach((x, i) => { if (alone.has(x)) { pairs.push([alone.get(x), i]); alone.delete(x) } else alone.set(x, i) })
  return pairs
}
function solve(posts, fences) {
  if (fences.length % 2) return []
  const owner = fences.map((f) => f[0]), { order, up } = walkOver(posts, fences), odd = Array(posts).fill(false)
  for (const x of owner) odd[x] = !odd[x]
  for (const x of order.slice(1).reverse()) if (odd[x]) { const { from, by } = up[x]; owner[by] = fences[by][0] + fences[by][1] - owner[by]; odd[x] = false; odd[from] = !odd[from] }
  return collect(owner)
}
function byChance(r, posts, count) {
  const at = r.shuffle(upTo(posts)), fences = at.slice(1).map((x, i) => [x, at[r.int(0, i)]])
  while (fences.length < count) { const a = r.int(0, posts - 1); fences.push([a, (a + r.int(1, posts - 1)) % posts]) }
  return { posts, fences: r.shuffle(fences.map(([a, b]) => (r.chance(0.5) ? [a, b] : [b, a]))) }
}
function longRow(r, n) {
  const at = r.shuffle(upTo(n)), fences = at.slice(1).map((x, i) => (r.chance(0.5) ? [x, at[i]] : [at[i], x]))
  if (fences.length % 2) fences.push([at[0], at[1]])
  return { posts: n, fences: r.shuffle(fences) }
}
function dice(seed) {
  let s = seed
  const int = (a, b) => { s = (s * 48271 + 11) % 2147483647; return a + (s % (b - a + 1)) }
  return { int, chance: (p) => int(0, 99) < 100 * p, shuffle: (xs) => { for (let i = xs.length - 1; i > 0; i--) { const k = int(0, i), x = xs[i]; xs[i] = xs[k]; xs[k] = x } return xs } }
}
export default {
  level: 'hard',
  sections: ['tree-techniques', 'graph-search'],
  call: {
    name: 'pairFences',
    takes: {
      posts: { type: 'int', label: 'Posts', min: 2, max: 100000, most: 7 },
      fences: { type: 'int[][]', label: 'Fences', min: 0, max: 99999, least: 1, upTo: 200000, most: 10 },
    },
    gives: 'int[][]',
    valid({ posts, fences }) {
      if (fences.some((f) => f.length !== 2)) return 'Each fence needs two posts, such as [0, 3].'
      for (const [a, b] of fences) {
        if (a >= posts || b >= posts) return `There is no post ${Math.max(a, b)}. The last one is ${posts - 1}.`
        if (a === b) return 'A fence has to stand between two different posts.'
      }
      const { order } = walkOver(posts, fences)
      if (order.length < posts) return 'All fences have to hang together. Some post cannot be reached from post 0.'
    },
  },
  same(got, want, { fences }) {
    if (!Array.isArray(got) || got.length !== want.length) return false
    const used = new Set()
    for (const p of got) {
      if (!Array.isArray(p) || p.length !== 2) return false
      for (const i of p) { if (!Number.isInteger(i) || i < 0 || i >= fences.length || used.has(i)) return false; used.add(i) }
      if (!fences[p[0]].some((x) => fences[p[1]].includes(x))) return false
    }
    return true
  },
  examples: [
    { in: { posts: 7, fences: [[0, 1], [4, 5], [3, 2], [0, 2], [3, 5], [1, 2], [6, 5], [3, 4]] }, out: [[0, 5], [3, 2], [6, 1], [4, 7]], why: 'The pots are used at the posts 1, 2, 5 and 3. Fence 6 ends in the field, so its partner has to be one at post 5.' },
    { in: { posts: 4, fences: [[3, 1], [0, 3], [1, 2]] }, out: [], why: 'Three fences cannot be put into pairs, one is always left.' },
    { in: { posts: 5, fences: [[1, 2], [2, 3], [0, 1], [3, 4]] }, out: [[2, 0], [1, 3]], why: 'The fences stand in a row. Whoever takes the two in the middle together has the two outer ones left, and they do not meet.' },
  ],
  hidden: [
    { name: 'A single fence', in: { posts: 2, fences: [[1, 0]] }, breaks: 'Returning a pair although there is only one fence. Half a pot would be left.' },
    { name: 'Five fences at one post', in: { posts: 6, fences: [[2, 0], [2, 1], [3, 2], [2, 4], [5, 2]] }, breaks: 'Leaving one fence out without a word. The number is odd, so the answer is an empty list.', catches: ['Leaves one fence over'] },
    { name: 'The middle first', in: { posts: 5, fences: [[2, 1], [3, 2], [4, 3], [1, 0]] }, breaks: 'Taking the next free fence each time. Fences 0 and 1 stand in the middle, and the two outer ones never meet.', catches: ['Takes the next free fence that fits'] },
    { name: 'Post by post', in: { posts: 5, fences: [[0, 4], [4, 1], [1, 2], [2, 3]] }, breaks: 'Pairing what is free at post 1 first. That uses up the two middle fences, and the two outer ones never meet.', catches: ['Pairs post by post'] },
    { name: 'Three at every post', in: { posts: 4, fences: [[0, 1], [0, 2], [3, 0], [1, 2], [3, 1], [2, 3]] }, breaks: 'Saying no because every post has an odd number of fences. Only the number of all fences has to be even.', catches: ['Wants an even number at every post', 'Counts a fence at both of its ends'] },
    { name: 'A round of four', in: { posts: 4, fences: [[1, 3], [0, 3], [0, 2], [2, 1]] }, breaks: 'Counting the fence that closes the round at both of its ends. It is then painted twice.', catches: ['Counts a fence at both of its ends'] },
    { name: 'A round of five', in: { posts: 5, fences: [[0, 2], [2, 4], [4, 1], [1, 3], [3, 0]] }, breaks: 'Returning two pairs and keeping quiet about the fifth fence. In a round every post has two, and still it cannot be done.', catches: ['Leaves one fence over'] },
    { name: 'Two side by side', in: { posts: 2, fences: [[0, 1], [1, 0]] }, breaks: 'Telling fences apart by their posts. Both have the same two, but each one needs paint.', catches: ['Takes fences with the same posts for one'] },
    { name: 'Two side by side in a row', in: { posts: 4, fences: [[0, 1], [1, 2], [2, 1], [2, 3]] }, breaks: 'Skipping the second fence between 1 and 2 because both posts are known. With it there are four, and it can be done.', catches: ['Takes fences with the same posts for one'] },
    { name: 'A comb', in: { posts: 8, fences: [[0, 1], [1, 2], [2, 3], [4, 0], [1, 5], [6, 2], [3, 7], [3, 0]] }, breaks: 'Going through the posts by their numbers and pairing what is free. At each post of the round a fence ends in the field and needs a partner.', catches: ['Wants an even number at every post', 'Counts a fence at both of its ends'] },
    { name: 'Middle size, one fence too many', size: 41, make: (r, n) => byChance(r, Math.max(3, n >> 1), 2 * (n >> 1) + 1), want: () => [], breaks: 'Trying partners and taking them back. It cannot be done here, so every attempt has to fail before that is clear.', catches: ['try-partners', 'Leaves one fence over'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => longRow(r, n), want: ({ posts, fences }) => solve(posts, fences), breaks: 'Searching a way from one odd post to the next odd number. In a row that is mixed up these ways are tens of thousands of fences long.', catches: ['try-partners', 'turn-along-ways', 'Takes the next free fence that fits', 'Pairs post by post'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => byChance(r, Math.max(2, n >> 1), n - (n % 2)), want: ({ posts, fences }) => solve(posts, fences), breaks: 'Taking any free neighbour. It works for a long time, and at the end some fences are left that do not meet.', catches: ['try-partners', 'turn-along-ways', 'Takes the next free fence that fits', 'Pairs post by post'] },
    { name: 'Largest size, one post in the middle', size: 200000, make: (r, n) => ({ posts: 3, fences: upTo(n - (n % 2)).map((i) => (i % 2 ? [1, 0] : [1, 2])) }), want: ({ fences }) => fences.flatMap((_, i) => (i % 2 ? [[i - 1, i]] : [])), breaks: 'Reading the list of a post from its beginning for each fence. Post 1 has 200,000 of them.', catches: ['try-partners', 'Counts a fence at both of its ends'] },
    { name: 'Largest size, a large star', size: 100000, make: (r, n) => ({ posts: n, fences: r.shuffle(upTo(n - 1).map((i) => [0, i + 1])) }), want: ({ fences }) => (fences.length % 2 ? [] : fences.flatMap((_, i) => (i % 2 ? [[i - 1, i]] : []))), breaks: 'Looking only at whether each fence finds a neighbour. All 99,999 meet at post 0, and one is left all the same.', catches: ['try-partners', 'Leaves one fence over'] },
  ],
  random(r, n) {
    if (n) return byChance(r, Math.max(2, n >> 1), n - (n % 2))
    // Not more than two fences between the same posts, a small picture has no room for three
    const posts = r.int(2, 6), { fences } = byChance(r, posts, r.int(1, 9)), like = ([a, b], [c, d]) => (a === c && b === d) || (a === d && b === c)
    return { posts, fences: fences.filter((f, i) => fences.slice(0, i).filter((g) => like(f, g)).length < 2) }
  },
  worst: (n) => longRow(dice(n), n),
  approaches: [{ code: { js: `
function pairFences(posts, fences) {
  const m = fences.length;
  if (m % 2 === 1) return [];                     //@ no
  const at = Array.from({ length: posts }, () => []);
  fences.forEach(([a, b], i) => {
    at[a].push(i);
    at[b].push(i);
  });
  const owner = fences.map(([a]) => a), has = Array(posts).fill(0);   //@ give
  for (const x of owner) has[x]++;                //@ give
  const up = Array(posts).fill(-1), order = [0];  //@ walk
  for (const x of order) {
    for (const i of at[x]) {
      const y = fences[i][0] + fences[i][1] - x;
      if (y !== 0 && up[y] < 0) {
        up[y] = i;                                //@ walk
        order.push(y);                            //@ walk
      }
    }
  }
  for (let t = order.length - 1; t > 0; t--) {
    const x = order[t], i = up[x];
    if (has[x] % 2 === 1) {                       //@ back
      const other = fences[i][0] + fences[i][1] - owner[i];
      has[owner[i]]--;
      has[other]++;
      owner[i] = other;                           //@ turn
    }
  }
  const alone = Array(posts).fill(-1), pairs = [];
  owner.forEach((x, i) => {
    if (alone[x] < 0) {
      alone[x] = i;
    } else {
      pairs.push([alone[x], i]);                  //@ pair
      alone[x] = -1;
    }
  });
  return pairs;                                   //@ pair
}
` } }],
}
