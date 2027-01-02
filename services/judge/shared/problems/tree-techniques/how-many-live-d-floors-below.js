// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const hill = (r, n, up, q, ask) => { const above = range(0, n).map((i) => (i ? up(i) : -1)); return { above, asks: range(0, q).map((i) => ask(i)) } }
export default {
  level: 'hard',
  sections: ['offline-methods', 'binary-search'],
  call: {
    name: 'countBelow',
    takes: {
      above: { type: 'int[]', label: 'Ladder comes from home', min: -1, max: 199998, least: 1, upTo: 200000, most: 8 },
      asks: { type: 'int[][]', label: 'Questions: home, d', min: 0, max: 199999, least: 1, upTo: 200000, most: 6 },
    },
    gives: 'int[]',
    valid({ above, asks }) {
      if (above[0] !== -1) return 'No ladder leads into home 0, so its entry is -1.'
      const odd = above.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `The ladder into home ${odd} has to come from one with a smaller number, 0 to ${odd - 1}.`
      if (asks.some((a) => a.length !== 2)) return 'Each question needs two numbers: a home and d.'
      return asks.some(([v]) => v >= above.length) ? `Questions: the last home is number ${above.length - 1}.` : undefined
    },
  },
  examples: [
    { in: { above: [-1, 0, 0, 2, 1, 2, 3, 4], asks: [[0, 2], [2, 1], [2, 2], [1, 3]] }, out: [3, 2, 1, 0], why: 'Two ladders below 0 are 3, 4 and 5. One below 2 are 3 and 5, and two below it is only 6. Home 7 is just as deep as 6, but it is not below 2. Below 1 there are only two more floors.' },
    { in: { above: [-1, 0, 0, 0], asks: [[2, 0], [0, 1]] }, out: [1, 3], why: 'Without a ladder you stay in home 2. From 0 you can take one of three ladders.' },
  ],
  hidden: [
    { name: 'One home', in: { above: [-1], asks: [[0, 0], [0, 1], [0, 199999]] }, breaks: 'Looking up a floor that does not exist, or saying 0 for the home itself.', catches: ['Does not count the home itself'] },
    { name: 'The neighbour next door', in: { above: [-1, 0, 0, 0], asks: [[1, 0], [2, 0], [3, 0]] }, breaks: 'Making the range one number too long. Then the next home on the same floor is counted as well.', catches: ['Makes the range one number too long'] },
    { name: 'The last one below', in: { above: [-1, 0, 1, 1, 1], asks: [[1, 1], [0, 2]] }, breaks: 'Making the range one number too short. The last home of the branch is lost.', catches: ['Loses the last home of the range'] },
    { name: 'Somewhere else on that floor', in: { above: [-1, 0, 0, 1, 1, 2], asks: [[2, 1]] }, breaks: 'Counting everybody who lives on the right floor, also those in the other branch.', catches: ['Counts everybody on that floor'] },
    { name: 'Exactly, not at most', in: { above: [-1, 0, 1, 2], asks: [[0, 3], [1, 2]] }, breaks: 'Counting also the homes that you pass on the way down.', catches: ['Counts all up to d floors below'] },
    { name: 'Floors from here', in: { above: [-1, 0, 1, 2, 3], asks: [[2, 1], [1, 2], [3, 1]] }, breaks: 'Taking d as the floor under the front door. It is counted from the home of the question.', catches: ['Counts d from the front door'] },
    { name: 'Numbers that jump', in: { above: [-1, 0, 0, 1, 2, 1, 2], asks: [[1, 1], [2, 1]] }, breaks: 'Believing that the homes below 1 have the next numbers after 1. Here 3 and 5 are below 1, and 4 and 6 are below 2.', catches: ['Takes the home numbers for the walk'] },
    { name: 'Two thousand by chance', size: 2000, make: (r, n) => hill(r, n, (i) => r.int(Math.max(0, i - 30), i - 1), n, () => [r.int(0, n - 1), r.int(0, 12)]), breaks: 'Any slip at the two ends of a range. Nearly every branch here has another one right beside it.', catches: ['Makes the range one number too long', 'Loses the last home of the range', 'Counts everybody on that floor', 'Counts all up to d floors below', 'Counts d from the front door', 'Takes the home numbers for the walk'] },
    { name: 'Largest size, many below one shaft', size: 200000, make: (r, n) => hill(r, n, (i) => Math.min(i - 1, n >> 1), n, () => { const v = r.int(0, n >> 6); return [v, (n >> 1) + 1 - v] }), breaks: 'Climbing down the whole shaft for each question. That is nearly 100,000 ladders every time.', catches: ['floor-by-floor'] },
    { name: 'Largest size, one long shaft', size: 200000, make: (r, n) => hill(r, n, (i) => i - 1, n, () => { const v = r.int(0, n >> 2); return [v, r.int(n >> 1, n - 1)] }), breaks: 'A function that calls itself from home to home, 200,000 calls deep. And climbing down anew for each question.', catches: ['floor-by-floor'] },
    { name: 'Largest size, two ladders everywhere', size: 200000, make: (r, n) => hill(r, n, (i) => (i - 1) >> 1, n, () => [r.int(0, 30), r.int(11, 17)]), breaks: 'Looking at each home on the way down. Here there are few floors, but tens of thousands of homes on the lower ones.', catches: ['floor-by-floor'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => hill(r, n, (i) => r.int(Math.max(0, i - 2000), i - 1), n, () => [r.int(0, n - 1), r.int(0, 9)]), breaks: 'Going through a whole floor for each question. Some floors have more than a thousand homes.' },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5)
    return hill(r, n, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1), n > 8 ? n : r.int(1, 5), () => [r.int(0, n - 1), r.int(0, 3)])
  },
  worst: (n) => ({ above: range(-1, n - 1), asks: range(0, n).map(() => [0, n - 1]) }),
  approaches: [{ code: { js: `
function countBelow(above, asks) {
  const n = above.length;
  const size = Array(n).fill(1), depth = Array(n).fill(0);
  for (let v = n - 1; v > 0; v--) size[above[v]] += size[v];
  const enter = Array(n).fill(0), free = Array(n).fill(1), order = Array(n).fill(0);
  for (let v = 1; v < n; v++) {
    const p = above[v];
    depth[v] = depth[p] + 1;
    enter[v] = free[p];
    free[p] += size[v];
    free[v] = enter[v] + 1;
    order[enter[v]] = v;
  }
  const asked = above.map(() => []);              //@ begin
  asks.forEach(([home, d], q) => {
    if (depth[home] + d < n) asked[home].push(q);
  });
  const seen = Array(n).fill(0);
  const answers = asks.map(() => 0);
  for (let i = 0; i < n; i++) {
    let v = order[i];
    for (const q of asked[v]) {
      answers[q] -= seen[depth[v] + asks[q][1]];  //@ before
    }
    seen[depth[v]]++;                             //@ see
    while (v >= 0 && enter[v] + size[v] - 1 === i) {
      for (const q of asked[v]) {
        answers[q] += seen[depth[v] + asks[q][1]]; //@ after
      }
      v = above[v];
    }
  }
  return answers;
}
` } }],
}
