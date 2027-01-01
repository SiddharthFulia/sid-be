// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (hut) => (hut === -1 ? '–' : hut)
function problem({ left, right }) {
  if (left.length !== right.length) return 'Both lists need one entry for each hut.'
  const n = left.length, seen = new Uint8Array(n), waiting = [0]
  for (const i of waiting) for (const below of [left[i], right[i]]) {
    if (below === -1) continue
    if (below >= n || below === 0 || seen[below]) return 'Every hut but the top one has to lie below exactly one other.'
    seen[below] = 1
    waiting.push(below)
  }
  return waiting.length === n ? undefined : 'Every hut has to be reached from the top hut 0.'
}
function slope(r, n, below) {
  const number = [0, ...r.shuffle(range(1, n))], left = Array(n).fill(-1), right = Array(n).fill(-1)
  let made = 1
  for (let k = 0; made < n; k++) {
    const [a, b] = below(k, made)
    if (a && made < n) left[number[k]] = number[made++]
    if (b && made < n) right[number[k]] = number[made++]
  }
  return { left, right }
}
function plateau(r, n) {
  let full = 1
  while (2 * full + 1 <= n / 2) full = 2 * full + 1
  return slope(r, n, (k) => {
    if (k < full >> 1) return [true, true]
    const on = k >= full || k === full >> 1 || k === full - 1 || r.chance(0.02), left = r.chance(0.5)
    return [on && left, on && !left]
  })
}
export default {
  level: 'medium',
  sections: ['linked-lists'],
  call: {
    name: 'nextHuts',
    takes: {
      left: { type: 'int[]', label: 'Hut below on the left', min: -1, max: 49999, least: 1, upTo: 50000, most: 9 },
      right: { type: 'int[]', label: 'Hut below on the right', min: -1, max: 49999, least: 1, upTo: 50000, most: 9 },
    },
    gives: 'int[]',
    valid: problem,
  },
  examples: [
    { in: { left: [4, 7, 6, -1, 1, -1, -1, -1], right: [2, -1, 3, 5, -1, -1, -1, -1] }, out: [-1, 6, -1, -1, 2, -1, 3, 5], why: 'The cable of hut 7 passes below hut 6, which has no paths down, and ends at hut 5. The cable of 1 ends at 6, although a different hut stands above it.' },
    { in: { left: [1, 2, -1], right: [-1, -1, -1] }, out: [-1, -1, -1], why: 'Each level has a single hut, so there is no cable at all.' },
    { in: { left: [2, -1, -1], right: [1, -1, -1] }, out: [-1, -1, 1], why: 'Hut 2 stands on the left and 1 on the right. The numbers do not tell who stands where.' },
  ],
  hidden: [
    { name: 'One hut', in: { left: [-1], right: [-1] }, breaks: 'Code that takes a second level for granted. Hut 0 has no neighbour and nothing below it, so the answer is a single -1.' },
    { name: 'Cousins', in: { left: [1, -1, 4, -1, -1], right: [2, 3, -1, -1, -1] }, breaks: 'Cables only between two huts below the same hut. Huts 3 and 4 hang below 1 and 2 and are still neighbours.', catches: ['Joins only huts below the same hut'] },
    { name: 'Two empty huts in between', in: { left: [1, 3, 5, 7, -1, -1, -1, -1, -1], right: [2, 4, 6, -1, -1, -1, 8, -1, -1] }, breaks: 'Looking below the next hut and giving up there. Right of hut 3 stand 4 and 5 without paths, only 6 has one.', catches: ['Looks below one neighbour only', 'Hangs the left part before the right one'] },
    { name: 'An empty hut beside the first one', in: { left: [1, 3, 5, 7, -1, 8, -1, -1, -1], right: [2, 4, 6, -1, -1, -1, -1, -1, -1] }, breaks: 'Looking below the next hut only. Hut 4 leads nowhere, but behind it 5 has a path down to 8.', catches: ['Looks below one neighbour only'] },
    { name: 'The first hut leads nowhere', in: { left: [1, -1, 3, 5, -1, -1, -1], right: [2, -1, 4, -1, 6, -1, -1] }, breaks: 'Finding the next level below the first hut of a level. Nothing lies below hut 1, so the walk ends there, and 5 never gets its cable to 6.', catches: ['Begins each level below its first hut'] },
    { name: 'One hut on each level', in: { left: [1, -1, 3, -1], right: [-1, 2, -1, -1] }, breaks: 'One long row of all huts. It joins the last hut of a level with the first one of the next, and here no cable is right at all.', catches: ['Joins the end of a level with the next level'] },
    { name: 'A whole level begins on the right', in: { left: [2, -1, -1, 4, -1, -1], right: [1, 3, -1, 5, -1, -1] }, breaks: 'Looking below the first hut only, once more on a level of two. Hut 2 is the end of its way, so 3 is found only from hut 1, and 4 and 5 below it.', catches: ['Begins each level below its first hut'] },
    { name: 'Numbers the other way round', in: { left: [6, -1, -1, -1, -1, 2, 4], right: [5, -1, -1, -1, -1, 1, 3] }, breaks: 'Taking the order of the numbers for the order of the huts. On the last level stand 4, 3, 2, 1 from left to right.', catches: ['Joins only huts below the same hut'] },
    { name: 'One empty hut in between', in: { left: [1, 3, 4, 6, -1, -1, -1, -1], right: [2, -1, 5, -1, -1, 7, -1, -1] }, breaks: 'Finishing the left part of the slope first. For hut 6 you have to go on from 4 to 5, but that cable belongs to the right part and is not hung yet.', catches: ['Hangs the left part before the right one'] },
    { name: 'Four empty huts in between', in: { left: [1, 3, 5, 7, 9, 11, -1, 13, -1, -1, -1, -1, -1, -1, -1], right: [2, 4, 6, 8, 10, 12, -1, -1, -1, -1, -1, -1, 14, -1, -1] }, breaks: 'Looking a fixed number of huts ahead. Only the two outer huts of the level have a path down, and four stand between them.', catches: ['Gives up after two empty huts', 'Looks below one neighbour only'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Gaps of one hut nearly everywhere, and here and there some of three or more. One forgotten case is enough.', catches: ['Joins only huts below the same hut', 'Looks below one neighbour only', 'Gives up after two empty huts'] },
    { name: 'Largest size, wide gaps', size: 50000, make: (r, n) => plateau(r, n), breaks: 'Giving up after some empty huts. On a level with 8,192 huts only about every fiftieth has a path down.', catches: ['Gives up after two empty huts'] },
    { name: 'Largest size, 50,000 levels', size: 50000, make: (r, n) => slope(r, n, (k) => [k % 3 > 0, k % 3 === 0]), want: ({ left }) => left.map(() => -1), breaks: 'A recursion that goes down from hut to hut. 50,000 open calls are more than the stack holds.', catches: ['Joins the end of a level with the next level'] },
    { name: 'Largest size, two long edges', size: 50000, make: (r, n) => slope(r, n, (k) => (k ? [k % 2 === 1, k % 2 === 0] : [true, true])), breaks: 'Climbing up from a hut until a way leads down to its neighbour. Here every cable spans the whole slope, and the two have only hut 0 in common.', catches: ['Joins only huts below the same hut'] },
  ],
  random(r, n = r.chance(0.3) ? r.int(1, 6) : r.int(7, 9)) {
    const full = n > 9 ? 0.6 : r.pick([0.45, 0.6, 0.85])
    return slope(r, n, (k, made) => {
      const pair = [r.chance(full), r.chance(full)]
      // The last hut so far has to have one below it, or the slope would end here.
      if (made === k + 1 && !pair[0] && !pair[1]) pair[r.int(0, 1)] = true
      return pair
    })
  },
  worst: (n) => slope({ shuffle: (list) => list.reverse() }, n, () => [true, true]),
  approaches: [{ code: { js: `
function nextHuts(left, right) {
  const next = new Array(left.length).fill(-1);            //@ begin
  let first = 0;                                           //@ begin
  while (first !== -1) {
    let start = -1, end = -1;
    for (let hut = first; hut !== -1; hut = next[hut]) {   //@ enter walk
      for (const below of [left[hut], right[hut]]) {
        if (below === -1) continue;
        if (end === -1) start = below;                     //@ start
        else next[end] = below;                            //@ link
        end = below;                                       //@ end
      }
    }
    first = start;
  }
  return next;                                             //@ done
}
` } }],
}
