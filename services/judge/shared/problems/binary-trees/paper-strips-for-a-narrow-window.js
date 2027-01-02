// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function listed(kids, length) {
  const cells = [], line = [0]
  for (const v of line) { if (v < 0) { cells.push(null); continue } cells.push(length(v)); line.push(kids[v][0], kids[v][1]) }
  while (cells.at(-1) === null) cells.pop()
  return cells
}
const grow = (n) => ({ kids: Array.from({ length: n }, () => [-1, -1]) })
function shape(r, n, late) {
  const { kids } = grow(n), open = [[0, 0], [0, 1]]
  for (let v = 1; v < n; v++) {
    const at = r.chance(late) ? open.length - 1 - r.int(0, Math.min(3, open.length - 1)) : r.int(0, open.length - 1), [to, side] = open[at]
    open[at] = open.at(-1); open.pop()
    kids[to][side] = v
    open.push([v, 0], [v, 1])
  }
  return kids
}
function twoLines(r, n, length) {
  const { kids } = grow(n), half = (n - 1) >> 1
  kids[0] = [1, half + 1 < n ? half + 1 : -1]
  for (let v = 1; v < n - 1; v++) if (v !== half) kids[v][r.int(0, 1)] = v + 1
  return listed(kids, length)
}
function curtain(n) {
  const k = Math.max(1, n >> 2), line = n - k, { kids } = grow(n)
  for (let v = 0; v < line - 1; v++) kids[v][v < k ? 0 : v % 2] = v + 1
  for (let v = 0; v < k; v++) kids[v][1] = line + v
  // Strip v ends in row v + 1, the one at its right in row 2k - v.
  return listed(kids, (v) => (v < line ? 1 : 2 * (k - (v - line)) - 1))
}
export default {
  level: 'very hard',
  sections: ['linked-lists', 'two-pointers'],
  call: {
    name: 'stripPlaces',
    takes: { root: { type: 'tree', label: 'Lengths, level by level', min: 1, max: 100000, least: 1, upTo: 200000, most: 10 } },
    gives: 'int[]',
  },
  examples: [
    { in: { root: [2, 2, 2, 4, 1, null, 1, null, null, null, null, 1, 3, 3, 1] }, out: [0, -2, 2, -3, -1, 3, 1, 5, 0, 2], why: 'Call the strips 0 to 9 by their place in the answer. Strips 9 and 7 share a row and have to be 2 apart, so 6 and 7 need a distance of 3. It has to be even, so it is 4. For the branches of 1 and 2 the tightest spot is in row 7, between strips 3 and 8.' },
    { in: { root: [1, 1, 1, null, 1, 1] }, out: [0, -2, 2, -1, 1], why: 'The left child has only a right child, and the right child only a left one. These two reach towards each other, so their parents have to be 4 apart.' },
  ],
  hidden: [
    { name: 'A single strip', in: { root: [3] }, breaks: 'Looking for children where there are none. The only strip is at place 0.' },
    { name: 'Only children', in: { root: [1, null, 2, 1, null, null, 3, 1] }, breaks: 'Gluing an only child right below its parent. Here they go right, left, right and left, so places 0 and 1 take turns.' },
    { name: 'Hidden behind a short branch', in: { root: [1, 2, 2, 3, null, 1, 3, null, 2, null, null, 1, null, null, null, 3] }, breaks: 'Forgetting the rest of a longer branch once a shorter one stands before it. Strip 8 sticks out further down.', catches: ['Forgets the longer branch behind the shorter one', 'Forgets that the branches have moved', 'Goes down strip by strip on both sides'] },
    { name: 'The long strip is not over yet', in: { root: [2, 3, 2, null, 1, 1, 3, 2, 1, null, null, 3, null, null, null, 2] }, breaks: 'Going on with the strip below, though the long one still hangs there for some rows.', catches: ['Lays the arrow to the strip after the right one', 'Rounds an odd distance down'] },
    { name: 'Long beside short', in: { root: [1, 6, 1, null, null, 1, null, 1, null, 1] }, breaks: 'Comparing strips of the same level. The long strip 1 hangs beside four short ones, which come closer row by row.', catches: ['Goes down strip by strip on both sides', 'Looks only at the first row of both branches'] },
    { name: 'One below the other', in: { root: [1, 1, 1, 1, 1, 1, 1, null, 3, null, null, null, null, 3] }, breaks: 'Keeping the whole widths of two branches apart. They may reach over each other where no row has both.', catches: ['Keeps the whole widths apart'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Small mistakes at the outlines. Strips of all lengths hang in branches of all sizes.', catches: ['Forgets the longer branch behind the shorter one', 'Lays the arrow to the strip after the right one', 'Keeps the whole widths apart'] },
    { name: 'Largest size, two long branches', size: 200000, make: (r, n) => ({ root: twoLines(r, n, () => 1) }), breaks: 'Looking for the outermost strip from the top again in each row. With 100,000 rows that makes 10 billion steps.', catches: ['from-the-top'] },
    { name: 'Largest size, each reaches further', size: 200000, make: (r, n) => ({ root: curtain(n) }), breaks: 'Searching the longer branch again and again. The 50,000 long strips at the right each uncover one more row of it.', catches: ['from-the-top', 'Goes down strip by strip on both sides'] },
    { name: 'Largest size, 9 billion rows', size: 200000, make: (r, n) => ({ root: twoLines(r, n, () => r.int(90000, 100000)) }), breaks: 'Going row by row, or counting the rows in 32 bits. Each of the two branches reaches down more than 9 billion rows.', catches: ['from-the-top', 'Counts the rows in 32 bits'] },
    { name: 'Largest size, one line', size: 200000, make: (r, n) => { const { kids } = grow(n); for (let v = 0; v < n - 1; v++) kids[v][0] = v + 1; return { root: listed(kids, () => r.int(1, 100000)) } }, want: ({ root }) => range(0, root.filter((v) => v !== null).length).map((v) => (v ? -v : 0)), breaks: 'Recursion that goes 200,000 calls deep. Every strip is a left child, so the last one is at place -199,999.' },
  ],
  random(r, n) {
    if (n !== undefined) return { root: listed(shape(r, n, 0.5), () => r.int(1, 100000)) }
    const most = r.pick([1, 2, 3, 5])
    return { root: listed(shape(r, r.int(1, 10), r.pick([0, 0.4, 0.8])), () => r.int(1, most)) }
  },
  worst: (n) => ({ root: curtain(n) }),
  approaches: [{ code: { js: `
function stripPlaces(root) {
  const strips = [root], left = [], right = [], bottom = [root.value];
  const number = (child, v) => {
    if (!child) return -1;
    bottom.push(bottom[v] + child.value);
    return strips.push(child) - 1;
  };
  for (let v = 0; v < strips.length; v++) {                      //@ number
    left.push(number(strips[v].left, v));
    right.push(number(strips[v].right, v));
  }
  const n = strips.length, zeros = () => new Int32Array(n), shift = zeros();
  // Left and right outline of the branch below v. low: the strip that follows v,
  // step: how far to the side that is. end: the last strip, far: how far that is from v.
  const lowL = zeros().fill(-1), lowR = zeros().fill(-1), stepL = zeros(), stepR = zeros();
  const endL = zeros().map((_, v) => v), endR = endL.slice();
  const farL = zeros(), farR = zeros();

  for (let v = n - 1; v >= 0; v--) {
    const l = left[v], r = right[v];
    if (l < 0 && r < 0) continue;
    let half = 1, deepL = l < 0 ? r : l, deepR = r < 0 ? l : r;
    if (l >= 0 && r >= 0) {
      let a = l, b = r, xa = 0, xb = 0, need = 2, c, d;          //@ start
      for (;;) {
        need = Math.max(need, xa - xb + 2);                      //@ need
        const row = Math.min(bottom[a], bottom[b]);
        c = bottom[a] > row ? a : lowR[a];
        d = bottom[b] > row ? b : lowL[b];
        if (c < 0 || d < 0) break;
        if (c !== a) xa += stepR[a];                             //@ down
        if (d !== b) xb += stepL[b];                             //@ down
        a = c;                                                   //@ down
        b = d;                                                   //@ down
      }
      half = (need + 1) >> 1;                                    //@ half
      if (c >= 0) {
        const last = endR[r];
        lowR[last] = c;                                          //@ left-longer
        if (c !== a) xa += stepR[a];
        stepR[last] = xa - half - (farR[r] + half);              //@ left-longer
        deepR = l;
      } else if (d >= 0) {
        const last = endL[l];
        lowL[last] = d;                                          //@ right-longer
        if (d !== b) xb += stepL[b];
        stepL[last] = xb + half - (farL[l] - half);              //@ right-longer
        deepL = r;
      }
    }
    if (l >= 0) shift[l] = -half;                                //@ glue-left
    if (r >= 0) shift[r] = half;                                 //@ glue-right
    lowL[v] = l < 0 ? r : l;                                     //@ outline
    lowR[v] = r < 0 ? l : r;                                     //@ outline
    stepL[v] = shift[lowL[v]];                                   //@ outline
    stepR[v] = shift[lowR[v]];                                   //@ outline
    endL[v] = endL[deepL];                                       //@ outline
    endR[v] = endR[deepR];                                       //@ outline
    farL[v] = farL[deepL] + shift[deepL];                        //@ outline
    farR[v] = farR[deepR] + shift[deepR];                        //@ outline
  }

  for (let v = 0; v < n; v++) {
    for (const child of [left[v], right[v]]) if (child >= 0) shift[child] += shift[v];   //@ add
  }
  return Array.from(shift);
}
` } }],
}
