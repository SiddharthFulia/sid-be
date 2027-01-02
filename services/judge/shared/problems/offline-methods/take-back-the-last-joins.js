// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['stacks-and-queues'],
  call: {
    name: 'takeBack',
    takes: {
      parents: { type: 'int[]', label: 'Firm above each firm', min: 0, max: 99999, least: 2, upTo: 100000, most: 8 },
      sizes: { type: 'int[]', label: 'Firms that belong to each', min: 1, max: 100000, least: 2, upTo: 100000, most: 8 },
      log: { type: 'int[][]', label: 'Log of the joins: [low, high]', min: 0, max: 99999, least: 1, upTo: 100000, most: 8 },
      k: { type: 'int', label: 'Entries to take back', min: 1, max: 100000 },
    },
    gives: 'int[][]',
    valid({ parents, sizes, log, k }) {
      const n = parents.length, up = range(0, n), count = Array(n).fill(1)
      if (sizes.length !== n) return 'There has to be one size for each firm.'
      if (k > log.length) return `The log has only ${log.length} entries to take back.`
      for (const [i, entry] of log.entries()) {
        const [low, high] = entry
        if (entry.length !== 2 || low >= n || high >= n) return `Log: entry ${i} has to name two of the firms 0 to ${n - 1}.`
        if (up[low] !== low || up[high] !== high) return `Log: in entry ${i} one of the two is not a head at that time.`
        if (low !== high) { up[low] = high; count[high] += count[low] }
      }
      const bad = up.findIndex((x, i) => x !== parents[i] || count[i] !== sizes[i])
      if (bad >= 0) return `After the whole log firm ${bad} has ${up[bad]} above it and the size ${count[bad]}.`
    },
  },
  examples: [
    { in: { parents: [0, 2, 0, 0, 1, 2, 6], sizes: [6, 2, 4, 1, 1, 1, 1], log: [[4, 1], [5, 2], [3, 0], [1, 2], [2, 2], [2, 0]], k: 3 }, out: [[0, 1, 2, 0, 1, 2, 6], [2, 2, 2, 1, 1, 1, 1]], why: 'The last entry put firm 2 with its 4 firms below firm 0. The one before changed nothing. The third from the end put firm 1 with 2 firms below firm 2.' },
    { in: { parents: [1, 1], sizes: [1, 2], log: [[0, 1], [1, 1]], k: 1 }, out: [[1, 1], [1, 2]], why: 'Only the entry [1, 1] is taken back. It had changed nothing, so everything stays.' },
  ],
  hidden: [
    { name: 'A single join', in: { parents: [1, 1], sizes: [1, 2], log: [[0, 1]], k: 1 }, breaks: 'Taking the firm out and leaving the size of its head at 2.', catches: ['Leaves the sizes as they are'] },
    { name: 'A chain of three', in: { parents: [0, 0, 1], sizes: [3, 2, 1], log: [[2, 1], [1, 0]], k: 2 }, breaks: 'Taking back the older entry first. Then firm 1 has only 1 firm left when it is taken from firm 0.', catches: ['Begins with the oldest of them', 'Takes off only one firm'] },
    { name: 'A whole group at once', in: { parents: [0, 0, 1, 1], sizes: [4, 3, 1, 1], log: [[2, 1], [3, 1], [1, 0]], k: 1 }, breaks: 'Making the head smaller by 1 only. Firm 1 takes all its 3 firms along.', catches: ['Takes off only one firm'] },
    { name: 'Nothing but empty entries', in: { parents: [0, 0, 0], sizes: [3, 1, 1], log: [[1, 0], [2, 0], [0, 0], [0, 0]], k: 2 }, breaks: 'Taking the size of a firm away from itself, or going on to older entries because these two changed nothing.', catches: ['Takes a firm away from itself', 'Does not count empty entries'] },
    { name: 'An empty entry in between', in: { parents: [2, 2, 2, 2], sizes: [1, 1, 4, 1], log: [[0, 2], [1, 2], [2, 2], [3, 2]], k: 2 }, breaks: 'Skipping the empty entry without counting it. Firm 1 has to stay below firm 2.', catches: ['Does not count empty entries', 'Takes a firm away from itself'] },
    { name: 'Everything back', in: { parents: [3, 0, 0, 3], sizes: [3, 1, 1, 4], log: [[1, 0], [2, 0], [0, 3]], k: 3 }, breaks: 'Any rest that stays. In the end each firm is alone and has the size 1.', catches: ['Begins with the oldest of them', 'Leaves the sizes as they are'] },
    { name: 'Largest size, all below one', size: 100000, make: (r, n) => ({ parents: range(0, n).map(() => 0), sizes: range(0, n).map((i) => (i ? 1 : n)), log: [...range(1, n).map((i) => [i, 0]), [0, 0]], k: n }), want: ({ parents: { length: n } }) => [range(0, n), Array(n).fill(1)], breaks: 'Counting the firms again after each entry. That is 100,000 times 100,000 firms.', catches: ['count-the-group-again', 'Takes a firm away from itself', 'Leaves the sizes as they are'] },
    { name: 'Largest size, a long chain', size: 100000, make: (r, n) => ({ parents: range(0, n).map((i) => Math.max(0, i - 1)), sizes: range(0, n).map((i) => n - i), log: range(1, n).map((i) => [n - i, n - i - 1]), k: Math.floor(n / 2) }), want: ({ parents: { length: n }, k }) => [range(0, n).map((i) => (i > k ? i - 1 : i)), range(0, n).map((i) => (i < k ? 1 : n - i))], breaks: 'Climbing from every firm to its head. The ways are up to 100,000 firms long here.', catches: ['count-the-group-again', 'Begins with the oldest of them', 'Takes off only one firm'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Counting the firms again after each entry.', catches: ['count-the-group-again', 'Begins with the oldest of them', 'Does not count empty entries'] },
  ],
  random(r, size) {
    const n = size ?? r.int(2, 8), m = size ?? r.int(1, 8), up = range(0, n), count = Array(n).fill(1), log = []
    const head = (x) => { while (up[x] !== x) x = up[x]; return x }
    for (let t = 0; t < m; t++) {
      let low = head(r.int(0, n - 1)), high = head(r.int(0, n - 1))
      if (size && count[low] > count[high]) [low, high] = [high, low]
      log.push([low, high])
      if (low !== high) { up[low] = high; count[high] += count[low] }
    }
    return { parents: up, sizes: count, log, k: r.int(size ? Math.floor(m / 2) : 1, m) }
  },
  worst: (n) => ({ parents: range(0, n).map(() => 0), sizes: range(0, n).map((i) => (i ? 1 : n)), log: range(1, n).map((i) => [i, 0]), k: n - 1 }),
  approaches: [{ code: { js: `
function takeBack(parents, sizes, log, k) {
  const up = [...parents], count = [...sizes];        //@ begin
  for (let t = log.length - 1; t >= log.length - k; t--) {  //@ entry
    const [low, high] = log[t];                       //@ entry
    if (low === high) continue;                       //@ same
    up[low] = low;                                    //@ loosen
    count[high] -= count[low];                        //@ size
  }
  return [up, count];                                 //@ end
}
` } }],
}
