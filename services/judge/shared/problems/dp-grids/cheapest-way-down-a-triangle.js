// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'cheapestTrip',
    takes: { tolls: { type: 'int[][]', label: 'Tolls, row by row', min: 0, max: 100, least: 1, upTo: 300, most: 5 } },
    gives: 'int',
    valid: ({ tolls }) => (tolls.some((row, r) => row.length !== r + 1) ? 'Tolls: the first row has 1 number, the second 2, the third 3, and so on.' : undefined),
  },
  examples: [
    { in: { tolls: [[4], [2, 6], [7, 8, 1], [5, 9, 3, 8]] }, out: 14, why: '4 + 6 + 1 + 3 = 14. The way over the 2 looks cheaper at first, but it cannot get to the 1.' },
    { in: { tolls: [[3], [1, 1], [9, 9, 9], [9, 0, 9, 9]] }, out: 13, why: '3 + 1 + 9 + 0 = 13. All locks of the third row cost the same, so what counts is what lies below them.' },
    { in: { tolls: [[7]] }, out: 7, why: 'There is only one lock, and it has to be paid.' },
  ],
  hidden: [
    { name: 'Two rows', in: { tolls: [[1], [5, 2]] }, breaks: 'Code that lets a boat come in from outside the edge for nothing.', catches: ['Lets a boat come in from outside the edge for nothing'] },
    { name: 'Always to the left', in: { tolls: [[2], [1, 9], [1, 9, 9], [1, 9, 9, 9]] }, breaks: 'Code that reads the answer at the last lock of the last row.', catches: ['Lets a boat come in from outside the edge for nothing', 'Reads the answer at the last lock of the last row'] },
    { name: 'Always to the right', in: { tolls: [[2], [9, 1], [9, 9, 1], [9, 9, 9, 1]] }, breaks: 'Code that lets a boat come in from outside the edge for nothing.', catches: ['Lets a boat come in from outside the edge for nothing'] },
    { name: 'All locks cost the same', in: { tolls: [[5], [5, 5], [5, 5, 5]] }, breaks: 'Code that lets a boat come in from outside the edge for nothing.', catches: ['Lets a boat come in from outside the edge for nothing'] },
    { name: 'Nothing costs anything', in: { tolls: [[0], [0, 0], [0, 0, 0]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A free lock at the far end', in: { tolls: [[1], [2, 7], [2, 7, 7], [9, 9, 9, 0]] }, breaks: 'Code that adds the smallest toll of every row.', catches: ['Adds the smallest toll of every row', 'Lets a boat come in from outside the edge for nothing', 'Reads the answer at the last lock of the last row'] },
    { name: 'Cheap locks that do not touch', in: { tolls: [[1], [1, 8], [8, 8, 1], [1, 8, 8, 1]] }, breaks: 'Code that adds the smallest toll of every row, or that lets a boat come in from outside the edge for nothing.', catches: ['Adds the smallest toll of every row', 'Lets a boat come in from outside the edge for nothing'] },
    { name: 'Left, then right, then left', in: { tolls: [[1], [1, 9], [9, 1, 9], [9, 1, 9, 9], [9, 9, 1, 9, 9]] }, breaks: 'Code that reads the answer at the last lock of the last row, or that lets a boat come in from outside the edge for nothing.', catches: ['Lets a boat come in from outside the edge for nothing', 'Reads the answer at the last lock of the last row'] },
    { name: 'A dear start of the cheap way', in: { tolls: [[3], [20, 4], [0, 9, 9], [0, 9, 9, 9]] }, breaks: 'Code that always takes the cheaper of the next two locks.', catches: ['Always takes the cheaper of the next two locks', 'Adds the smallest toll of every row', 'Lets a boat come in from outside the edge for nothing', 'Reads the answer at the last lock of the last row'] },
    { name: 'Random, size 300', size: 300, make: 'random', breaks: 'Ways that are right but too slow. “Follow every trip to the end” runs out of time here.', catches: ['follow-every-trip', 'Always takes the cheaper of the next two locks', 'Adds the smallest toll of every row', 'Lets a boat come in from outside the edge for nothing', 'Reads the answer at the last lock of the last row'] },
    { name: 'Hardest, size 300', size: 300, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Follow every trip to the end” runs out of time here.', catches: ['follow-every-trip', 'Always takes the cheaper of the next two locks', 'Adds the smallest toll of every row', 'Lets a boat come in from outside the edge for nothing', 'Reads the answer at the last lock of the last row'] },
  ],
  random: (r, n) => { const most = n ? 100 : r.pick([3, 9, 19]); return { tolls: upTo(n ?? r.int(1, 5)).map((i) => r.ints(i + 1, 0, most)) } },
  worst: (n) => ({ tolls: upTo(n).map((r) => upTo(r + 1).map((c) => (r * 37 + c * 53 + r * c * 7) % 101)) }),
  approaches: [{ code: { js: `
function cheapestTrip(tolls) {
  const best = [...tolls[tolls.length - 1]];         //@ begin
  for (let r = tolls.length - 2; r >= 0; r--) {
    for (let c = 0; c <= r; c++) {
      best[c] = tolls[r][c] + Math.min(best[c], best[c + 1]);   //@ fold
    }
  }
  return best[0];                                    //@ end
}
` } }],
}
