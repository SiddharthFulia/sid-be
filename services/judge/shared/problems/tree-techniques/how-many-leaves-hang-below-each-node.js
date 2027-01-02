// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function mobile(threads) {
  const n = threads.length + 1, links = range(0, n).map(() => []), above = Array(n).fill(-1), order = [0], met = Array(n).fill(false)
  for (const [a, b] of threads) { links[a]?.push(b); links[b]?.push(a) }
  met[0] = true
  for (const v of order) for (const w of links[v]) if (!met[w]) { met[w] = true; above[w] = v; order.push(w) }
  return { n, links, above, order }
}
function strung(r, above) {
  const names = [0, ...r.shuffle(range(1, above.length))]
  return { threads: r.shuffle(range(1, above.length).map((i) => (r.chance(0.5) ? [names[i], names[above[i]]] : [names[above[i]], names[i]]))) }
}
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'bellsBelow',
    takes: { threads: { type: 'int[][]', label: 'Threads between parts', min: 0, max: 99999, least: 0, upTo: 99999, most: 9 } },
    gives: 'int[]',
    valid({ threads }) {
      const n = threads.length + 1
      if (threads.some((t) => t.length !== 2)) return 'Each thread joins two parts.'
      if (threads.some((t) => t.some((v) => v >= n))) return `With ${n - 1} ${n === 2 ? 'thread' : 'threads'} the last part is number ${n - 1}.`
      return mobile(threads).order.length < n ? 'The threads form a ring somewhere, or a part is loose.' : undefined
    },
  },
  examples: [
    { in: { threads: [[3, 0], [3, 1], [5, 3], [1, 6], [2, 1], [5, 4], [4, 7]] }, out: [3, 2, 1, 3, 1, 1, 1, 1], why: 'The bells are 2, 6 and 7. All three hang below 0 and 3, two of them below 1, and only bell 7 below 5 and 4. Part 0 has one thread only, but it is at the top and no bell.' },
    { in: { threads: [[4, 2], [2, 0], [0, 1], [3, 2]] }, out: [3, 1, 2, 1, 1], why: 'The bells are 1, 3 and 4. The last two hang below rod 2.' },
    { in: { threads: [[1, 2], [0, 1]] }, out: [1, 1, 1], why: 'One single string. At its end hangs bell 2, and it rings whichever part you nudge.' },
  ],
  hidden: [
    { name: 'Only one part', in: { threads: [] }, breaks: 'Looking for parts with exactly one thread. Part 0 has none here and is a bell all the same.', catches: ['Takes every part with one thread for a bell'] },
    { name: 'Two parts', in: { threads: [[1, 0]] }, breaks: 'Taking the part on the ceiling for a bell, because it has only one thread.', catches: ['Takes every part with one thread for a bell'] },
    { name: 'Rod upon rod', in: { threads: [[0, 1], [1, 2], [2, 3], [3, 4]] }, breaks: 'Counting all parts below. There are four of them, but only one is a bell.', catches: ['Counts the rods as well', 'Counts only bells that hang there directly'] },
    { name: 'The other way round', in: { threads: [[2, 0], [3, 2], [1, 2]] }, breaks: 'Reading each pair as upper part and lower part. Here each one names the lower part first.', catches: ['Takes the first of each pair for the upper part'] },
    { name: 'High numbers at the top', in: { threads: [[0, 4], [4, 3], [3, 1], [3, 2]] }, breaks: 'Going through the parts from the last number to the first. Part 4 is asked before part 3 has its bells.', catches: ['Adds up in the order of the numbers'] },
    { name: 'Bells at every height', in: { threads: [[0, 1], [0, 2], [2, 3], [2, 4], [4, 5], [4, 6]] }, breaks: 'Counting only what hangs on the part itself. Part 0 has bell 1 there, and three more further down.', catches: ['Counts only bells that hang there directly'] },
    { name: 'Five hundred by chance', size: 500, make: 'random', breaks: 'Every one of these slips once more, in a mobile where the numbers say nothing about the height.', catches: ['Counts the rods as well', 'Adds up in the order of the numbers', 'Takes the first of each pair for the upper part'] },
    { name: 'Largest size, one long string', size: 100000, make: (r, n) => strung(r, range(-1, n - 1)), breaks: 'A function that calls itself from part to part. Here that would be 100,000 calls deep.', catches: ['Counts the rods as well'] },
    { name: 'Largest size, a bush at the bottom', size: 100000, make: (r, n) => strung(r, range(-1, n - 1).map((p) => Math.min(p, n >> 1))), want({ threads }) { const on = Array(threads.length + 1).fill(0); for (const [a, b] of threads) { on[a]++; on[b]++ } const ends = on.map((k, v) => v > 0 && k === 1), all = ends.filter(Boolean).length; return ends.map((e) => (e ? 1 : all)) }, breaks: 'Going from every bell up to the ceiling. 50,000 bells all pass the same 50,000 rods.', catches: ['climb-from-every-bell'] },
    { name: 'Largest size, all at the ceiling', size: 100000, make: (r, n) => strung(r, range(-1, n - 1).map((p) => Math.min(p, 0))), breaks: 'Searching through the threads of part 0 again for each bell. There are 99,999 of them.', catches: ['Counts the rods as well'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => strung(r, range(0, n).map((i) => (i ? r.int(Math.max(0, i - 400), i - 1) : -1))), breaks: 'A wrong order of adding up, somewhere among 100,000 parts.', catches: ['Adds up in the order of the numbers'] },
  ],
  random(r, n = r.int(1, 9)) {
    const near = r.chance(0.5)
    return strung(r, range(0, n).map((i) => (i ? r.int(near ? Math.max(0, i - 2) : 0, i - 1) : -1)))
  },
  worst: (n) => ({ threads: range(1, n).map((i) => [Math.min(i - 1, n >> 1), i]) }),
  approaches: [{ code: { js: `
function bellsBelow(threads) {
  const links = Array.from({ length: threads.length + 1 }, () => []);
  for (const [a, b] of threads) {
    links[a].push(b);
    links[b].push(a);
  }
  const above = links.map(() => -1), order = [0];
  for (const v of order) {
    for (const w of links[v]) {
      if (w === above[v]) continue;
      above[w] = v;
      order.push(w);
    }
  }
  const count = links.map(() => 0);               //@ begin
  for (let i = order.length - 1; i >= 0; i--) {
    const v = order[i];
    if (count[v] === 0) count[v] = 1;             //@ bell
    if (v !== 0) count[above[v]] += count[v];     //@ add
  }
  return count;                                   //@ end
}
` } }],
}
