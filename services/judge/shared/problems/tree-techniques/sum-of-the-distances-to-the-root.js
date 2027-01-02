// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function alp(gates) {
  const n = gates.length + 1, links = range(0, n).map(() => []), home = Array(n).fill(-1), far = Array(n).fill(0), order = [0], met = Array(n).fill(false), kids = range(0, n).map(() => [])
  for (const [a, b] of gates) { links[a]?.push(b); links[b]?.push(a) }
  met[0] = true
  for (const v of order) for (const w of links[v]) if (!met[w]) { met[w] = true; home[w] = v; far[w] = far[v] + 1; kids[v].push(w); order.push(w) }
  return { n, home, far, order, kids, tree: (tone = {}, notes) => ({ cells: range(0, n), kids, root: 0, tone, ...(notes ? { notes } : {}) }) }
}
function fenced(r, before) {
  const names = [0, ...r.shuffle(range(1, before.length))]
  return { gates: r.shuffle(range(1, before.length).map((i) => (r.chance(0.5) ? [names[i], names[before[i]]] : [names[before[i]], names[i]]))) }
}
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'countClicks',
    takes: { gates: { type: 'int[][]', label: 'Gates between pastures', min: 0, max: 99999, least: 0, upTo: 99999, most: 9 } },
    gives: 'long',
    valid({ gates }) {
      const n = gates.length + 1
      if (gates.some((g) => g.length !== 2)) return 'Each gate joins two pastures.'
      if (gates.some((g) => g.some((v) => v >= n))) return `With ${n - 1} ${n === 2 ? 'gate' : 'gates'} the last pasture is number ${n - 1}.`
      return alp(gates).order.length < n ? 'The gates form a ring somewhere, or a pasture has no way to the barn.' : undefined
    },
  },
  examples: [
    { in: { gates: [[4, 0], [1, 4], [0, 2], [6, 4], [5, 2], [3, 6], [6, 7]] }, out: 14, why: 'Two sheep go through 1 gate, three go through 2 gates, and the two from 3 and 7 go through 3. That makes 2 + 6 + 6 = 14 clicks.' },
    { in: { gates: [[2, 1], [0, 2]] }, out: 3, why: 'From 2 it is one gate, from 1 it is two: first to 2, then to the barn.' },
    { in: { gates: [[0, 2], [2, 3], [1, 2]] }, out: 5, why: 'From 2 it is one gate. The sheep from 1 and 3 both go through it as well, after the gate of their own pasture. That makes 1 + 2 + 2.' },
  ],
  hidden: [
    { name: 'No gate at all', in: { gates: [] }, breaks: 'Reading the first gate without looking whether there is one. The only sheep is at home already, so nothing clicks.' },
    { name: 'All in one row', in: { gates: [[0, 1], [1, 2], [2, 3], [3, 4]] }, breaks: 'Counting each gate once. The gate at the barn clicks for all four sheep that come from outside.', catches: ['Counts each gate once'] },
    { name: 'All around the barn', in: { gates: [[0, 1], [0, 2], [3, 0], [0, 4]] }, breaks: 'Adding each distance only once, however many pastures have it. Here four sheep come through one gate each.', catches: ['Counts each distance once'] },
    { name: 'The far end first', in: { gates: [[3, 1], [2, 1], [0, 2]] }, breaks: 'Going through the list once and giving the second pasture 1 more than the first. The list does not begin at the barn.', catches: ['Reads the gates once in their order'] },
    { name: 'Five hundred by chance', size: 500, make: (r, n) => fenced(r, range(0, n).map((i) => (i ? r.int(Math.max(0, i - 15), i - 1) : -1))), breaks: 'Every one of these slips once more, with numbers that say nothing about the distance.', catches: ['Counts each gate once', 'Counts each distance once', 'Reads the gates once in their order'] },
    { name: 'Largest size, all in one row', size: 100000, make: (r, n) => fenced(r, range(-1, n - 1)), want: ({ gates }) => (gates.length * (gates.length + 1)) / 2, breaks: 'A sum in 32 bits. It is 4,999,950,000 here, more than twice of what fits.', catches: ['each-sheep-by-itself', 'Keeps the sum in 32 bits'] },
    { name: 'Largest size, many at the far end', size: 100000, make: (r, n) => fenced(r, range(-1, n - 1).map((p) => Math.min(p, n >> 1))), breaks: 'Following each of 50,000 sheep through the same 50,000 gates.', catches: ['each-sheep-by-itself', 'Keeps the sum in 32 bits'] },
    { name: 'Largest size, two long arms', size: 100000, make: (r, n) => fenced(r, range(0, n).map((i) => (i ? Math.max(0, i - 2) : -1))), breaks: 'A function that calls itself from pasture to pasture. Each arm is 50,000 gates long.', catches: ['each-sheep-by-itself', 'Keeps the sum in 32 bits'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => fenced(r, range(0, n).map((i) => (i ? r.int(Math.max(0, i - 5000), i - 1) : -1))), breaks: 'Searching the whole list of gates again for each pasture. There are 99,999 of them.', catches: ['Counts each gate once'] },
  ],
  random(r, n = r.int(1, 9)) {
    const near = r.chance(0.5)
    return fenced(r, range(0, n).map((i) => (i ? r.int(near ? Math.max(0, i - 2) : 0, i - 1) : -1)))
  },
  worst: (n) => ({ gates: range(1, n).map((i) => [i - 1, i]) }),
  approaches: [{ code: { js: `
function countClicks(gates) {
  const n = gates.length + 1;
  const links = Array.from({ length: n }, () => []);
  for (const [a, b] of gates) {
    links[a].push(b);
    links[b].push(a);
  }
  const home = Array(n).fill(-1), order = [0];
  for (const v of order) {
    for (const w of links[v]) {
      if (w !== home[v]) {
        home[w] = v;
        order.push(w);
      }
    }
  }
  const sheep = Array(n).fill(1);
  let clicks = 0;                                 //@ begin
  for (let i = n - 1; i > 0; i--) {
    const v = order[i];
    clicks += sheep[v];                           //@ click
    sheep[home[v]] += sheep[v];                   //@ join
  }
  return clicks;                                  //@ end
}
` } }],
}
