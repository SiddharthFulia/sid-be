// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['hashing', 'search-trees'],
  call: {
    name: 'fewestBeads',
    takes: { threads: { type: 'int[][]', label: 'Threads, colours from the top', min: 1, max: 1000000000, least: 1, upTo: 10000, most: 8 } },
    gives: 'int',
    valid({ threads }) {
      if (threads.some((t) => t.length === 0)) return 'Each thread needs at least one bead.'
      const all = threads.reduce((sum, t) => sum + t.length, 0)
      if (all > 100000) return `All threads together may have 100,000 beads, and these have ${all}.`
    },
  },
  examples: [
    { in: { threads: [[4, 7, 2, 9], [5, 2, 9], [7, 2, 9], [5, 7, 2]] }, out: 8, why: 'The first thread needs four beads. The second one shares 2 9 and needs one more. The third one is the end of the first. In the last thread 7 2 is at the very bottom, without a 9 below, so all three beads are new.' },
    { in: { threads: [[6, 6, 6], [6, 6], [6, 6, 6]] }, out: 3, why: 'The three beads of the first thread serve all three. The second thread begins at the bead in the middle.' },
    { in: { threads: [[1, 3, 8], [1, 3, 5]] }, out: 6, why: 'The threads begin alike, but that does not help. A bead 3 leads down to one bead only, and here these are different.' },
  ],
  hidden: [
    { name: 'One bead', in: { threads: [[12]] }, breaks: 'A loop that only counts pairs of beads and forgets the one at the floor.' },
    { name: 'The same thread again', in: { threads: [[3, 1, 2], [8], [3, 1, 2]] }, breaks: 'Giving each thread a first bead of its own. The third thread needs nothing new.', catches: ['Gives every thread a bead of its own'] },
    { name: 'Each one is the end of the one before', in: { threads: [[5, 6, 7, 1], [6, 7, 1], [7, 1], [1]] }, breaks: 'Counting a thread that is used up inside another one. All four fit into the first.', catches: ['Gives every thread a bead of its own', 'Shares equal beginnings'] },
    { name: 'Alike only in the middle', in: { threads: [[1, 8, 9, 2], [3, 8, 9, 4]] }, breaks: 'Sharing 8 and 9. They lead to different beads at the bottom, so they cannot be the same.', catches: ['Looks only at the colour of the next bead'] },
    { name: 'Alike, but one goes on', in: { threads: [[4, 2], [4, 2, 6], [2, 2]] }, breaks: 'Sharing 4 2 with a thread in which a 6 follows. Below the 2 there is nothing in one and a bead in the other.', catches: ['Shares equal beginnings'] },
    { name: 'The partner is not the neighbour', in: { threads: [[2, 5, 9], [3, 4], [7, 5, 9], [8, 4]] }, breaks: 'Comparing a thread only with the one before it. The first and the third belong together, and the second and the fourth.', catches: ['Compares only with the thread before'] },
    { name: 'One on eleven, eleven on one', in: { threads: [[1, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41], [11, 41]] }, breaks: 'Writing two numbers side by side as one. Colour 1 on bead 11 and colour 11 on bead 1 would both be 111.', catches: ['Writes two numbers side by side as one'] },
    { name: 'A thousand beads by chance', size: 1000, make: 'random', breaks: 'Any slip in a curtain in which ends of every length are shared.', catches: ['Shares equal beginnings', 'Compares only with the thread before'] },
    { name: 'Largest size, one long thread', size: 100000, make: 'worst', want: ({ threads }) => threads[0].length, breaks: 'Writing out every end of the thread. These are 100,000 ends with 50,000 colours on average.', catches: ['write-out-every-end'] },
    { name: 'Largest size, two that differ at the top', size: 100000, make(r, n) {
      const half = Math.max(2, n >> 1), same = r.ints(half - 1, 1, 1000000000)
      return { threads: [[1, ...same], [1000000000, ...same]] }
    }, want: ({ threads }) => threads[0].length + 1, breaks: 'Writing out the ends, and only to find that 49,999 of 50,000 are there already.', catches: ['write-out-every-end', 'Shares equal beginnings'] },
    { name: 'Largest size, ten thousand threads', size: 100000, make: 'random', breaks: 'Comparing every two threads. Most ends occur very often, because there are only three colours.', catches: ['Looks only at the colour of the next bead', 'Writes two numbers side by side as one'] },
  ],
  random(r, n = r.int(1, 14)) {
    const many = n > 14, threads = []
    for (let left = n; left > 0;) {
      const size = Math.min(left, many ? 10 : r.int(1, 5)), old = threads.length && r.chance(0.6) ? r.pick(threads) : [], keep = r.int(0, Math.min(size, old.length))
      threads.push([...r.list(size - keep, () => r.pick(many ? [1, 2, 12] : [1, 2, 3])), ...old.slice(old.length - keep)])
      left -= size
    }
    return { threads }
  },
  worst: (n) => ({ threads: [range(0, n).map((i) => 1 + ((i * 7) % 11))] }),
  approaches: [{ code: { js: `
function fewestBeads(threads) {
  const known = new Map();                     //@ begin
  for (const thread of threads) {
    let below = 0;                             //@ floor
    for (let i = thread.length - 1; i >= 0; i--) {
      const bead = below * 2 ** 30 + thread[i];
      if (!known.has(bead)) {
        known.set(bead, known.size + 1);       //@ make
      }
      below = known.get(bead);                 //@ step
    }
  }
  return known.size;                           //@ count
}
` } }],
}
