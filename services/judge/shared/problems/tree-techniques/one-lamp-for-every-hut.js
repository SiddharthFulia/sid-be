// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const sum = (list) => list.reduce((a, b) => a + b, 0)
function village(paths, lamps) {
  const n = paths.length + 1, links = range(0, n).map(() => []), back = Array(n).fill(-1), met = Array(n).fill(false), order = [0]
  for (const [a, b] of paths) { links[a]?.push(b); links[b]?.push(a) }
  met[0] = true
  for (const v of order) for (const w of links[v]) if (!met[w]) { met[w] = true; back[w] = v; order.push(w) }
  const extra = range(0, n).map((i) => (lamps?.[i] ?? 1) - 1)
  for (const v of order.slice(1).reverse()) extra[back[v]] += extra[v]
  return { n, links, back, order, extra }
}
const thrown = (n, pick) => { const lamps = Array(n).fill(0); for (let i = 0; i < n; i++) lamps[pick(i)]++; return lamps }
export default {
  level: 'medium',
  sections: ['greedy', 'binary-trees'],
  call: {
    name: 'fewestSteps',
    takes: {
      paths: { type: 'int[][]', label: 'Paths between huts', min: 0, max: 99999, least: 0, upTo: 99999, most: 8 },
      lamps: { type: 'int[]', label: 'Lamps in each hut', min: 0, max: 100000, least: 1, upTo: 100000, most: 9 },
    },
    gives: 'long',
    valid({ paths, lamps }) {
      const n = paths.length + 1
      if (lamps.length !== n) return `With ${many(n - 1, 'path')} there are ${many(n, 'hut')}, so \`lamps\` needs ${many(n, 'entry').replace('entrys', 'entries')}.`
      if (sum(lamps) !== n) return `There have to be as many lamps as huts: ${n} together, not ${sum(lamps)}.`
      if (paths.some((p) => p.length !== 2)) return 'Each path joins two huts.'
      if (paths.some((p) => p.some((v) => v >= n))) return `There are only the huts 0 to ${n - 1}.`
      if (village(paths).order.length < n) return 'The paths form a circle somewhere, or a hut is not joined to the others.'
      return undefined
    },
  },
  examples: [
    { in: { paths: [[0, 4], [4, 2], [6, 4], [0, 1], [1, 3], [1, 7], [5, 0]], lamps: [0, 3, 0, 0, 1, 0, 4, 0] }, out: 9, why: 'Hut 1 gives a lamp each to 3 and 7, two steps. Hut 6 sends three to hut 4, three steps. One of them goes on to 2, one step, and the other two to hut 0, two steps. One of those goes on to 5, the last step.' },
    { in: { paths: [[1, 0], [1, 3], [2, 3]], lamps: [2, 1, 0, 1] }, out: 3, why: 'The second lamp from hut 0 has to pass through huts 1 and 3 to get to hut 2.' },
    { in: { paths: [[0, 1], [2, 0]], lamps: [1, 1, 1] }, out: 0, why: 'Every hut has its lamp already.' },
  ],
  hidden: [
    { name: 'One hut', in: { paths: [], lamps: [1] }, breaks: 'Code that looks for a first path. There is none, and nothing has to be carried.' },
    { name: 'The lack is below', in: { paths: [[0, 1]], lamps: [2, 0] }, breaks: 'Counting only what is too much below a path. Hut 1 lacks a lamp, and one has to come down.', catches: ['Carries only upwards'] },
    { name: 'The lamp is below', in: { paths: [[0, 1]], lamps: [0, 2] }, breaks: 'Counting only what is missing below a path. Here a lamp has to go up.', catches: ['Carries only downwards'] },
    { name: 'One branch helps the other', in: { paths: [[0, 1], [0, 3], [3, 2]], lamps: [1, 2, 0, 1] }, breaks: 'Adding +1 and -1 to 0 before the steps are counted. The lamp still has to be carried over three paths.', catches: ['Evens out the branches first', 'Counts the huts without a lamp'] },
    { name: 'All in the last hut', in: { paths: [[0, 1], [1, 2], [2, 3]], lamps: [0, 0, 0, 4] }, breaks: 'Counting a path once, though three lamps go over the first of them.', catches: ['Counts each path only once', 'Counts the huts without a lamp'] },
    { name: 'The nearest lamp belongs to another', in: { paths: [[1, 2], [2, 0], [0, 3], [3, 4]], lamps: [0, 2, 1, 2, 0] }, breaks: 'Fetching the nearest spare lamp. Hut 0 would take it from hut 3, and then hut 4 has to wait for one from far away.', catches: ['Fetches the nearest spare lamp'] },
    { name: 'A thousand by chance', size: 1000, make: 'random', breaks: 'Wrong turns with signs, and wrong pairs of hut and lamp. In so many huts each of them shows.', catches: ['Fetches the nearest spare lamp', 'Counts each path only once'] },
    { name: 'Largest size, all at the end of a row', size: 100000, make: (r, n) => ({ paths: range(1, n).map((i) => [i, i - 1]), lamps: [n, ...Array(n - 1).fill(0)] }), want: ({ lamps: { length: n } }) => (n * (n - 1)) / 2, breaks: 'Sums in 32 bits: the answer is 4,999,950,000. And walks over one side of each path, or a recursion 100,000 huts deep.', catches: ['count-behind-every-path', 'Counts each path only once'] },
    { name: 'Largest size, all around one hut', size: 100000, make: (r, n) => ({ paths: r.shuffle(range(1, n)).map((i) => [i, 0]), lamps: range(0, n).map((i) => (i === 0 ? 1 + ((n - 1) % 2) : i <= n - 1 - ((n - 1) % 2) ? (i % 2) * 2 : 0)) }), want: ({ lamps: { length: n } }) => n - 1, breaks: 'Evening out the many small branches against each other before counting. Their surplus and lack add up to nothing.', catches: ['count-behind-every-path', 'Evens out the branches first'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)); return { paths: r.shuffle(range(1, n).map((i) => { const p = [names[r.int(Math.max(0, i - 9), i - 1)], names[i]]; return r.chance(0.5) ? p : p.reverse() })), lamps: thrown(n, () => names[r.chance(0.5) ? r.int(0, n - 1) : r.int(0, Math.ceil(n / 50) - 1)]) } }, breaks: 'Long arms, mixed numbers and a heap of lamps in one corner.', catches: ['count-behind-every-path', 'Carries only upwards'] },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5), names = r.shuffle(range(0, n)), few = r.int(1, n)
    return { paths: r.shuffle(range(1, n).map((i) => { const p = [names[r.int(near ? Math.max(0, i - 3) : 0, i - 1)], names[i]]; return r.chance(0.5) ? p : p.reverse() })), lamps: thrown(n, () => names[r.int(0, few - 1)]) }
  },
  worst: (n) => ({ paths: range(1, n).map((i) => [i, i - 1]), lamps: [n, ...Array(n - 1).fill(0)] }),
  approaches: [{ code: { js: `
function fewestSteps(paths, lamps) {
  const links = lamps.map(() => []);
  for (const [a, b] of paths) {
    links[a].push(b);
    links[b].push(a);
  }
  const back = lamps.map(() => -1), order = [0];
  for (const v of order) {
    for (const w of links[v]) {
      if (w === back[v]) continue;
      back[w] = v;
      order.push(w);
    }
  }
  const extra = lamps.map((x) => x - 1);          //@ begin
  let steps = 0;
  for (let i = order.length - 1; i > 0; i--) {
    const v = order[i];
    steps += Math.abs(extra[v]);                  //@ add
    extra[back[v]] += extra[v];                   //@ hand
  }
  return steps;                                   //@ end
}
` } }],
}
