// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const sum = (list) => list.reduce((a, b) => a + b, 0)
function island(trails) {
  const n = trails.length + 1, links = range(0, n).map(() => []), far = Array(n).fill(-1), back = Array(n).fill(-1), last = Array(n).fill(0), order = [0]
  for (const [a, b, m] of trails) { links[a]?.push([b, m]); links[b]?.push([a, m]) }
  far[0] = 0
  for (const v of order) for (const [w, m] of links[v]) if (far[w] < 0) { far[w] = far[v] + m; back[w] = v; last[w] = m; order.push(w) }
  return { n, links, far, back, last, order }
}
const joined = (n, names, on, length) => range(1, n).map((i) => [names[on(i)], names[i], length(i)])
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'shortestTour',
    takes: { trails: { type: 'int[][]', label: 'Trails: place, place, metres', min: 0, max: 100000, least: 0, upTo: 99999, most: 7 } },
    gives: 'long',
    valid({ trails }) {
      const n = trails.length + 1
      if (trails.some((t) => t.length !== 3)) return 'Each trail needs three numbers: two places and its length.'
      if (trails.some(([a, b]) => a >= n || b >= n)) return `With ${n - 1} ${n === 2 ? 'trail' : 'trails'} there are only the places 0 to ${n - 1}.`
      if (island(trails).order.length < n) return 'The trails form a circle somewhere, or a place cannot be reached from the hotel.'
      return undefined
    },
  },
  examples: [
    { in: { trails: [[3, 1, 20], [0, 3, 40], [5, 3, 70], [0, 2, 30], [6, 2, 50], [4, 6, 10], [7, 0, 60]] }, out: 450, why: 'All trails together have 280 m. Whoever walks each one there and back needs 560. If you visit place 5 last, you save the way from there to the hotel, and that is 40 + 70 = 110.' },
    { in: { trails: [[1, 0, 250], [0, 2, 400]] }, out: 900, why: 'First to place 1 and back, 500 m, then on to place 2. The other way round it would be 800 + 250 = 1,050.' },
    { in: { trails: [[0, 1, 50], [1, 2, 60], [2, 3, 70]] }, out: 180, why: 'One trail after the other, and you never have to turn round.' },
  ],
  hidden: [
    { name: 'Only the hotel', in: { trails: [] }, breaks: 'Code that looks for a last trail. There is none, and you have seen everything without a step.' },
    { name: 'A single trail', in: { trails: [[1, 0, 100000]] }, breaks: 'Walking home again. After 100,000 m you have seen both places and may stay.', catches: ['Walks home again'] },
    { name: 'Two trails are shorter than one', in: { trails: [[0, 1, 10], [1, 2, 10], [0, 3, 90]] }, breaks: 'Ending where the most trails lie behind you. Place 2 is two trails away but only 20 m, and place 3 is 90 m away.', catches: ['Ends where the most trails lead to'] },
    { name: 'The hotel in the middle', in: { trails: [[1, 0, 5], [0, 2, 7], [2, 3, 1]] }, breaks: 'Saving the longest way of the whole island, 13 m from 1 to 3. But you start at the hotel, so only 8 can be saved.', catches: ['Saves the longest way of the island'] },
    { name: 'The longest trail leads nowhere', in: { trails: [[0, 1, 9], [0, 2, 6], [2, 3, 6]] }, breaks: 'Saving only the longest trail, 9 m. The way to place 3 is 12 m long in two pieces.', catches: ['Saves only the longest trail'] },
    { name: 'The nearest place is a trap', in: { trails: [[0, 1, 3], [1, 2, 3], [0, 3, 4]] }, breaks: 'Always going to the nearest place not seen yet. That is 1, then 2, and then 10 m back to 3. To 3 first is shorter.', catches: ['Always goes to the nearest place'] },
    { name: 'Trails without length', in: { trails: [[0, 1, 0], [1, 2, 0], [0, 3, 2]] }, breaks: 'Taking a distance of 0 for a place that was not seen yet. Then places 1 and 2 are visited for ever, or left out.' },
    { name: 'Largest size, all around the hotel', size: 100000, make: (r, n) => ({ trails: range(1, n).map((i) => [0, i, 1 + ((i * 7919) % 100000)]) }), want: ({ trails }) => 2 * sum(trails.map((t) => t[2])) - trails.reduce((m, t) => Math.max(m, t[2]), 0), breaks: 'Sums in 32 bits. Twice all trails make about 10 billion metres.', catches: ['Walks home again', 'Saves the longest way of the island'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ trails: r.shuffle(joined(n, [0, ...r.shuffle(range(1, n))], (i) => r.int(0, i - 1), () => r.int(0, 100000)).map(([a, b, m]) => (r.chance(0.5) ? [a, b, m] : [b, a, m]))) }), breaks: 'Saving only the longest trail. The farthest place lies behind many of them, and here they stand in a mixed list.', catches: ['Saves only the longest trail'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => ({ trails: joined(n, range(0, n), (i) => i - 1, () => 100000) }), want: ({ trails }) => trails.length * 100000, breaks: 'Following the way back from every place, 5 billion steps. A recursion would go 100,000 places deep.', catches: ['go-back-from-every-place'] },
    { name: 'Largest size, the hotel inside a row', size: 100000, make: (r, n) => ({ trails: joined(n, [0, ...range(1, n)], (i) => Math.max(0, i - 2), (i) => 1 + (i % 100)) }), breaks: 'The long way back again, now on two sides. One arm has to be walked twice.', catches: ['go-back-from-every-place'] },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5), most = n <= 8 ? 9 : 100000, names = [0, ...r.shuffle(range(1, n))]
    return { trails: r.shuffle(joined(n, names, (i) => r.int(near ? Math.max(0, i - 3) : 0, i - 1), () => r.int(r.chance(0.1) ? 0 : 1, most))).map(([a, b, m]) => (r.chance(0.5) ? [a, b, m] : [b, a, m])) }
  },
  worst: (n) => ({ trails: range(1, n).map((i) => [i - 1, i, i % 9]) }),
  approaches: [{ code: { js: `
function shortestTour(trails) {
  const links = Array.from({ length: trails.length + 1 }, () => []);
  for (const [a, b, metres] of trails) {
    links[a].push([b, metres]);
    links[b].push([a, metres]);
  }
  let total = 0, farthest = 0;                    //@ begin
  const waiting = [[0, -1, 0]];                   //@ begin
  for (const [v, back, far] of waiting) {
    farthest = Math.max(farthest, far);           //@ most
    for (const [w, metres] of links[v]) {
      if (w === back) continue;
      total += metres;                            //@ total
      waiting.push([w, v, far + metres]);         //@ far
    }
  }
  return 2 * total - farthest;                    //@ end
}
` } }],
}
