// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[1, 2], [3, 0], [0, 1], [2, 0], [4, 5], [3, 2], [5, 4], [6, 6]]
export default {
  level: 'easy',
  sections: ['graph-search', 'advanced-graphs'],
  call: {
    name: 'trailsToClose',
    takes: {
      n: { type: 'int', label: 'Shelters', min: 1, max: 100000, most: 8 },
      trails: { type: 'int[][]', label: 'Trails', min: 0, max: 99999, least: 0, upTo: 200000, most: 10, width: 2 },
    },
    gives: 'int',
    valid({ n, trails }) {
      for (const [a, b] of trails) if (a >= n || b >= n) return `There is no shelter ${Math.max(a, b)}. The last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 7, trails: FIRST }, out: 4, why: 'Shelters 0 to 3 stay connected with three trails, for example 1-2, 3-0 and 0-1, so two can be closed. Between 4 and 5 one of the two trails is enough. And the round trail at shelter 6 is never needed.' },
    { in: { n: 4, trails: [[3, 1], [0, 3]] }, out: 0, why: 'Without 3-1 nobody gets to shelter 1, and without 0-3 nobody gets to shelter 0. Shelter 2 has no trail, and that stays so.' },
  ],
  hidden: [
    { name: 'Nothing there', in: { n: 1, trails: [] }, breaks: 'Going wrong with an empty list. There is nothing to close.' },
    { name: 'Three round trails', in: { n: 1, trails: [[0, 0], [0, 0], [0, 0]] }, breaks: 'Leaving out trails that lead back to their beginning. All three can be closed.', catches: ['Leaves out round trails', 'Closes only trails that are there twice'] },
    { name: 'A single ring', in: { n: 5, trails: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] }, breaks: 'Counting every trail that could be closed by itself. Each of the five can be spared, but only one of them.', catches: ['Counts every trail that is on a ring'] },
    { name: 'Two rings far apart', in: { n: 6, trails: [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]] }, breaks: 'Believing that `n - 1` trails have to stay. Two groups need one less, so 2 can be closed.', catches: ['Believes that all shelters are connected'] },
    { name: 'Lonely shelters', in: { n: 7, trails: [[2, 5], [5, 2]] }, breaks: 'Going below 0, or forgetting that a shelter without a trail is a group too. The answer is 1.', catches: ['Believes that all shelters are connected', 'Forgets lonely shelters'] },
    { name: 'Joined at the end', in: { n: 6, trails: [[0, 1], [2, 3], [4, 5], [3, 4], [1, 2], [5, 0]] }, breaks: 'Comparing numbers that were written down before two groups became one. Only the last trail closes the ring.', catches: ['Joins two shelters and not their groups'] },
    { name: 'All trails are needed', in: { n: 6, trails: [[5, 3], [3, 1], [1, 4], [4, 2], [2, 0]] }, breaks: 'Closing something in any case. These five trails are a single long way.' },
    { name: 'Ninety shelters', size: 90, make: (r, n) => ({ n, trails: r.list(n, () => [r.int(0, n - 1), r.int(0, n - 1)]) }), breaks: 'Being right only for one or two groups.', catches: ['Forgets lonely shelters', 'Believes that all shelters are connected'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Searching anew for each of 200,000 trails.', catches: ['one-by-one'] },
    { name: 'Largest size, one long way', size: 100000, make: 'worst', breaks: 'The same. Each trail of a long way is needed, and the search finds out only after it has seen half of the shelters.', catches: ['one-by-one'] },
    { name: 'Largest size, many small groups', size: 100000, make: (r, n) => ({ n, trails: r.shuffle(range(0, 2 * n).map((i) => { const at = (i % Math.floor(n / 4)) * 4; return [at + r.int(0, 3), at + r.int(0, 3)] })) }), breaks: 'Being slow when there are 25,000 groups, or losing some of them.', catches: ['Believes that all shelters are connected'] },
  ],
  random(r, n) {
    if (n) return { n, trails: r.list(2 * n, () => [r.int(0, n - 1), r.int(0, n - 1)]) }
    const size = r.int(1, 7), count = {}
    return { n: size, trails: r.list(r.int(0, 9), () => [r.int(0, size - 1), r.int(0, size - 1)]).filter(([a, b]) => { const key = Math.min(a, b) * 10 + Math.max(a, b); count[key] = (count[key] ?? 0) + 1; return count[key] <= 2 }) }
  },
  worst: (n) => ({ n, trails: [...range(1, n).map((v) => [v, v - 1]).reverse(), ...range(0, n).map((v) => [v, v])] }),
  approaches: [{ code: { js: `
function trailsToClose(n, trails) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b] of trails) {
    near[a].push(b);
    near[b].push(a);
  }
  const seen = Array(n).fill(false);                 //@ begin
  let groups = 0;                                    //@ begin
  for (let first = 0; first < n; first++) {
    if (seen[first]) continue;
    groups++;                                        //@ new
    seen[first] = true;                              //@ new
    const waiting = [first];
    for (const v of waiting) {
      for (const w of near[v]) {
        if (seen[w]) continue;
        seen[w] = true;                              //@ mark
        waiting.push(w);                             //@ mark
      }
    }
  }
  return trails.length - (n - groups);               //@ end
}
` } }],
}
