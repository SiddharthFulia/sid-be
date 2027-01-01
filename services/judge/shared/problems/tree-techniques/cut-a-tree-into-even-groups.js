// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
function party(ropes) {
  const n = ropes.length + 1, links = range(0, n).map(() => []), back = Array(n).fill(-1), order = [0], size = Array(n).fill(1)
  for (const [a, b] of ropes) { links[a]?.push(b); links[b]?.push(a) }
  const met = Array(n).fill(false)
  met[0] = true
  for (const v of order) for (const w of links[v]) if (!met[w]) { met[w] = true; back[w] = v; order.push(w) }
  for (const v of order.slice(1).reverse()) size[back[v]] += size[v]
  return { n, links, back, order, size }
}
export default {
  level: 'easy',
  call: {
    name: 'mostUntied',
    takes: { ropes: { type: 'int[][]', label: 'Ropes between climbers', min: 0, max: 99999, least: 0, upTo: 99999, most: 9 } },
    gives: 'int',
    valid({ ropes }) {
      const n = ropes.length + 1
      if (ropes.some((r) => r.length !== 2)) return 'Each rope joins two climbers.'
      if (ropes.some((r) => r.some((v) => v >= n))) return `With ${many(n - 1, 'rope')} there are only the climbers 0 to ${n - 1}.`
      if (party(ropes).order.length < n) return 'The ropes form a circle somewhere, or a climber is not tied to the others.'
      return undefined
    },
  },
  examples: [
    { in: { ropes: [[5, 2], [0, 5], [1, 0], [5, 6], [1, 4], [3, 6], [7, 1]] }, out: 2, why: 'Untie 5 and 6 and also 0 and 5. The groups are 3 and 6, then 2 and 5, and the other four. Four groups of two are not possible: 4 and 7 both hang on climber 1 alone.' },
    { in: { ropes: [[3, 5], [5, 0], [0, 6], [6, 2], [0, 4], [1, 4]] }, out: -1, why: 'Seven climbers never fall into even groups, however they are tied together.' },
    { in: { ropes: [[2, 0], [2, 1], [2, 3]] }, out: 0, why: 'Whoever unties climber 0, 1 or 3 leaves that one alone. But the four together are an even group already.' },
  ],
  hidden: [
    { name: 'One climber alone', in: { ropes: [] }, breaks: 'Returning 0 because there is no rope. One climber is an odd group, so the answer is -1.', catches: ['Does not ask whether the number is odd'] },
    { name: 'Two climbers', in: { ropes: [[1, 0]] }, breaks: 'Counting the climbers behind somebody without this one. Behind climber 1 is nobody, and 0 looks even.', catches: ['Leaves out the climber himself', 'Counts one rope too many'] },
    { name: 'Five in a row', in: { ropes: [[0, 1], [1, 2], [2, 3], [3, 4]] }, breaks: 'Counting the even parts without a look at the whole. Two ropes have an even part behind them, but five climbers cannot be split.', catches: ['Does not ask whether the number is odd'] },
    { name: 'Four who belong together', in: { ropes: [[0, 1], [1, 2], [2, 3], [2, 4], [2, 5]] }, breaks: 'Looking only for groups of two. Behind climber 2 hang three who cannot be alone, so these four go together.', catches: ['Unties only groups of exactly two', 'Takes it for granted that pairs are possible'] },
    { name: 'One holds them all', in: { ropes: [[3, 0], [3, 1], [3, 2], [3, 4], [3, 5]] }, breaks: 'Half the climbers less one is only the best case. Here nobody can be untied from climber 3, and the answer is 0.', catches: ['Takes it for granted that pairs are possible'] },
    { name: 'Climber 0 at the end', in: { ropes: [[2, 3], [1, 2], [0, 1]] }, breaks: 'Counting the whole party as one of the even parts. No rope leads from climber 0 to anybody further on.', catches: ['Counts one rope too many'] },
    { name: 'A thousand by chance', size: 1000, make: 'random', breaks: 'Wrong turns in a mixed tree, where nearly every kind of branch occurs.', catches: ['Unties only groups of exactly two', 'Leaves out the climber himself'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => ({ ropes: range(1, n).map((i) => [i, i - 1]) }), want: ({ ropes: { length: n } }) => (n % 2 ? (n + 1) / 2 - 1 : -1), breaks: 'Counting one side anew for each rope, on average 50,000 climbers. And a recursion 100,000 climbers deep.', catches: ['walk-behind-every-rope'] },
    { name: 'Largest size, one holds them all', size: 100000, make: (r, n) => ({ ropes: r.shuffle(range(1, n)).map((i) => [i, 0]) }), want: ({ ropes: { length: n } }) => (n % 2 ? 0 : -1), breaks: 'Going through all neighbours of climber 0 again for each rope. There are 99,999 of them.', catches: ['walk-behind-every-rope', 'Takes it for granted that pairs are possible'] },
    { name: 'Largest size, threes on a long rope', size: 100000, make: (r, n) => { const even = n & ~1, names = r.shuffle(range(0, even)); return { ropes: range(1, even).map((i) => [names[i % 4 === 2 || i % 4 === 3 ? i - (i % 4) + 1 : i - (i % 4 === 0 ? 4 : 1)], names[i]]) } }, breaks: 'Long ways and side branches together, with mixed numbers, so that nothing can be read from the numbers.', catches: ['walk-behind-every-rope', 'Unties only groups of exactly two'] },
  ],
  random(r, n = r.int(1, 10)) {
    const count = r.chance(n > 10 ? 1 : 0.75) ? n + (n % 2 ? (n < 10 ? 1 : -1) : 0) : n, near = r.chance(0.5), names = r.shuffle(range(0, count))
    return { ropes: r.shuffle(range(1, count).map((i) => { const pair = [names[r.int(near ? Math.max(0, i - 3) : 0, i - 1)], names[i]]; return r.chance(0.5) ? pair : pair.reverse() })) }
  },
  worst: (n) => ({ ropes: range(1, n & ~1).map((i) => [i, i - 1]) }),
  approaches: [{ code: { js: `
function mostUntied(ropes) {
  const links = Array.from({ length: ropes.length + 1 }, () => []);
  for (const [a, b] of ropes) {
    links[a].push(b);
    links[b].push(a);
  }
  if (links.length % 2 === 1) return -1;          //@ odd
  const back = links.map(() => -1), order = [0];
  for (const v of order) {
    for (const w of links[v]) {
      if (w === back[v]) continue;
      back[w] = v;
      order.push(w);
    }
  }
  const size = links.map(() => 1);                //@ begin
  let cuts = 0;                                   //@ begin
  for (let i = order.length - 1; i > 0; i--) {
    const v = order[i];
    if (size[v] % 2 === 0) cuts++;                //@ cut
    size[back[v]] += size[v];                     //@ add
  }
  return cuts;                                    //@ end
}
` } }],
}
