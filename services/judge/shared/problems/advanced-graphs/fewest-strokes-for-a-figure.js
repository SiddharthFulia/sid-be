// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function row(n) {
  return { points: n, lines: upTo(n - 1).map((i) => [n - 1 - i, n - 2 - i]) }
}
function rings(n) {
  const k = Math.floor(n / 3)
  return { points: n, lines: upTo(k).flatMap((i) => [[3 * i, 3 * i + 1], [3 * i + 1, 3 * i + 2], [3 * i + 2, 3 * i]]) }
}
export default {
  level: 'medium',
  sections: ['graph-search'],
  call: {
    name: 'fewestWires',
    takes: {
      points: { type: 'int', label: 'Points', min: 1, max: 100000, most: 11 },
      lines: { type: 'int[][]', label: 'Lines (from, to)', min: 0, max: 99999, least: 0, upTo: 100000, most: 12 },
    },
    gives: 'int',
    valid({ points, lines }) {
      if (lines.some((l) => l.length !== 2)) return 'Each line needs two points, such as [0, 3].'
      for (const [a, b] of lines) {
        if (a >= points || b >= points) return `There is no point ${Math.max(a, b)}. With ${points} ${points === 1 ? 'point' : 'points'} the last one is ${points - 1}.`
        if (a === b) return 'A line has to join two different points.'
      }
    },
  },
  examples: [
    { in: { points: 11, lines: [[0, 1], [1, 2], [8, 9], [4, 1], [1, 6], [4, 3], [10, 8], [6, 7], [5, 4], [9, 10], [7, 1]] }, out: 4, why: 'The man takes three pieces, such as 0–1–6–7–1–2, 1–4–3 and 4–5. The kite is a fourth one that closes to a ring.' },
    { in: { points: 6, lines: [[0, 2], [2, 3], [3, 0], [2, 4], [4, 5], [5, 2]] }, out: 1, why: 'The wire can run 2, 0, 3, 2, 4, 5, 2. Point 1 has no line and needs no wire.' },
    { in: { points: 4, lines: [[3, 0], [0, 3], [1, 3], [3, 2]] }, out: 1, why: 'Between 3 and 0 there are two lines. So the wire can go 1, 3, 0, 3, 2.' },
  ],
  hidden: [
    { name: 'An empty sketch', in: { points: 1, lines: [] }, breaks: 'Asking for one piece of wire at least. No line, no wire: the answer is 0.', catches: ['Halves the odd points of the whole figure', 'Counts points without lines as parts'] },
    { name: 'Two rings', in: { points: 6, lines: [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]] }, breaks: 'Looking at the whole figure only. No point is odd, but one piece of wire cannot jump from ring to ring.', catches: ['Halves the odd points of the whole figure'] },
    { name: 'A star', in: { points: 6, lines: [[5, 0], [5, 1], [5, 2], [5, 3], [5, 4]] }, breaks: 'Taking one piece of wire for each part. Six points are odd here, so there are six ends, and that makes three pieces.', catches: ['Takes one piece for each part'] },
    { name: 'A bow in the middle of a stick', in: { points: 5, lines: [[1, 0], [1, 2], [2, 3], [3, 1], [1, 4]] }, breaks: 'Beginning at a point with an even number of lines left. From 0 to 4 one piece is enough, with the ring in between.', catches: ['Begins at any point that has a line left'] },
    { name: 'From the middle to both sides', in: { points: 3, lines: [[0, 1], [2, 0]] }, breaks: 'Beginning at point 0, in the middle. Then the wire ends at 1 and the other half needs a second piece.', catches: ['Begins at any point that has a line left'] },
    { name: 'Two lines side by side', in: { points: 4, lines: [[0, 1], [1, 0], [2, 1], [1, 3]] }, breaks: 'Keeping neighbours in a set. Two lines between 0 and 1 become one there, and 0 and 1 turn odd.', catches: ['Takes two lines between the same points for one'] },
    { name: 'The same line, written twice', in: { points: 5, lines: [[2, 4], [2, 4], [2, 0], [2, 3]] }, breaks: 'Putting the lines into a set as they are written. Two equal entries are two lines here, and with one of them gone, 2 and 4 turn odd.', catches: ['Takes two lines between the same points for one'] },
    { name: 'Single points everywhere', in: { points: 7, lines: [[4, 2]] }, breaks: 'Counting a point without lines as a part of the figure. Five of them lie around a single line.', catches: ['Counts points without lines as parts'] },
    { name: 'Three lines between two points', in: { points: 5, lines: [[1, 3], [3, 1], [1, 3], [0, 4], [4, 0]] }, breaks: 'Throwing away lines that stand there already. 0 and 4 form a ring of two lines, and 1 and 3 are odd.', catches: ['Halves the odd points of the whole figure'] },
    { name: 'One long row, listed from its end', size: 100000, make: (r, n) => row(n), want: () => 1, breaks: 'Passing on the number of a part line by line until nothing changes. It moves on by one point per round, 99,999 times.', catches: ['pass-on-the-numbers'] },
    { name: 'As many rings as possible', size: 100000, make: (r, n) => rings(n), want: ({ points }) => Math.floor(points / 3), breaks: 'Halving the odd points of the whole figure. There is not one, and 33,333 rings want a piece of wire each.', catches: ['Halves the odd points of the whole figure'] },
    { name: 'One huge star', size: 100000, make: (r, n) => ({ points: n, lines: r.shuffle(upTo(n - 1)).map((i) => [n - 1, i]) }), want: ({ points }) => points >> 1, breaks: 'One piece of wire for each part. And searching the whole list for the next line of the point in the middle.', catches: ['Takes one piece for each part'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Whatever goes wrong only when odd points, rings and single points come together.', catches: ['Takes one piece for each part', 'Counts points without lines as parts', 'Begins at any point that has a line left'] },
  ],
  random(r, n) {
    const points = n ?? r.int(1, 7), lines = []
    if (points > 1) for (let k = n ?? r.int(0, r.pick([4, 9])); k > 0; k--) { const a = r.int(0, points - 1), c = r.int(0, points - 2), b = c < a ? c : c + 1; if (n || lines.filter((l) => l.includes(a) && l.includes(b)).length < 3) lines.push([a, b]) }
    return { points, lines }
  },
  worst: (n) => row(n),
  approaches: [{ code: { js: `
function fewestWires(points, lines) {
  const near = Array.from({ length: points }, () => []);
  for (const [a, b] of lines) {
    near[a].push(b);
    near[b].push(a);
  }
  const seen = Array(points).fill(false);
  let wires = 0;                            //@ begin
  for (let start = 0; start < points; start++) {
    if (seen[start] || near[start].length === 0) continue;
    seen[start] = true;                     //@ start
    const todo = [start];
    let odd = 0;
    while (todo.length > 0) {
      const x = todo.pop();                 //@ walk
      odd += near[x].length % 2;            //@ odd
      for (const y of near[x]) {
        if (!seen[y]) {                     //@ walk
          seen[y] = true;                   //@ walk
          todo.push(y);                     //@ walk
        }
      }
    }
    wires += Math.max(1, odd / 2);          //@ count
  }
  return wires;                             //@ end
}
` } }],
}
