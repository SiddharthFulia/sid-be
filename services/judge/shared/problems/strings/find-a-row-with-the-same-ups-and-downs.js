// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const byHeight = (heights) => range(0, heights.length).sort((a, b) => heights[a] - heights[b])
const twice = (xs) => { const seen = new Set(); return xs.find((x) => seen.has(x) || !seen.add(x)) }
export default {
  level: 'very hard',
  sections: ['sorting', 'linked-lists'],
  call: {
    name: 'placesOfSketch',
    takes: {
      towers: { type: 'int[]', label: 'Heights on the coast', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 10 },
      sketch: { type: 'int[]', label: 'Heights in the sketch', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'int[]',
    valid: ({ towers, sketch }) => (twice(towers) !== undefined ? `Towers: ${twice(towers)} occurs twice, and all heights have to be different.` : twice(sketch) !== undefined ? `Sketch: ${twice(sketch)} occurs twice, and all heights have to be different.` : undefined),
  },
  examples: [
    { in: { towers: [9, 3, 8, 5, 6, 2, 4, 1], sketch: [7, 4, 5, 2] }, out: [2, 4], why: 'From place 2 stand 8, 5, 6, 2 and from place 4 stand 6, 2, 4, 1. In both the first is the tallest, then come the third, the second and the last, as in the sketch.' },
    { in: { towers: [2, 4, 1, 5, 3], sketch: [1, 2, 4, 3] }, out: [], why: 'The coast has only two pieces of four towers. In 2, 4, 1, 5 the third is the lowest, in 4, 1, 5, 3 the second is.' },
    { in: { towers: [2, 5, 6, 9], sketch: [10, 200, 300] }, out: [0, 1], why: 'The sketch goes uphill, and so do 2, 5, 6 and 5, 6, 9. That its heights are far larger does not matter.' },
  ],
  hidden: [
    { name: 'One tower in the sketch', in: { towers: [5, 3, 8], sketch: [7] }, breaks: 'Going back after a fit when there is nothing to go back to. A single tower fits at every place.' },
    { name: 'More sketch than coast', in: { towers: [4], sketch: [2, 9, 5] }, breaks: 'Reading towers that do not exist. One tower cannot show three, so the list is empty.' },
    { name: 'Smallest and largest heights', in: { towers: [500000000, 1, 1000000000], sketch: [2, 1, 1000000000] }, breaks: 'Comparing how much taller a tower is. The steps are of very different size, the order is the same.', catches: ['Compares the differences in height'] },
    { name: 'The same steps, another order', in: { towers: [30, 40, 10, 20], sketch: [2, 1, 3] }, breaks: 'Looking only at up and down. From 40 it goes down and up as in the sketch, but 20 stays lower than 40.', catches: ['Compares only towers side by side'] },
    { name: 'Two fits share a tower', in: { towers: [4, 1, 2, 3], sketch: [5, 6] }, breaks: 'Beginning anew after a fit. The 2 ends the first one and begins the second one.', catches: ['Begins anew after a fit'] },
    { name: 'A fit begins in a failed one', in: { towers: [4, 2, 1, 3], sketch: [2, 1, 3] }, breaks: 'Dropping everything at a failure. After 4, 2 the 1 is too low, but 2, 1 is a beginning again.', catches: ['Drops everything at a failure'] },
    { name: 'Too tall for its place', in: { towers: [3, 1, 2], sketch: [9, 6, 4] }, breaks: 'Asking only whether a tower is tall enough. The 2 should be lower than the 1.', catches: ['Looks only at the next lower tower'] },
    { name: 'The next taller one comes later', in: { towers: [1, 5, 2, 4, 3], sketch: [1, 2, 4, 3] }, breaks: 'Taking neighbours from the whole sketch. There 3 is next to 2 and to 4 in height, but when the 4 is checked, the 3 has not been read.', catches: ['Takes neighbours that come later'] },
    { name: 'At the first and at the last place', in: { towers: [1, 9, 4, 3, 8, 5], sketch: [1, 3, 2] }, breaks: 'Loops that begin or end one place off. The sketch fits at 0 and with the very last three towers.' },
    { name: 'Largest size, uphill all the way', size: 200000, make: (r, n) => ({ towers: range(1, n + 1), sketch: range(1, (n >> 1) + 1) }), want: ({ towers, sketch }) => range(0, towers.length - sketch.length + 1), breaks: 'Checking each piece from the start. Every piece fits, so each of them is read to its end: 10 billion steps.', catches: ['sort-every-piece', 'sort-the-sketch-once', 'Begins anew after a fit'] },
    { name: 'Largest size, wrong only at the end', size: 200000, make: (r, n) => ({ towers: range(1, n + 1), sketch: [...range(1, (n >> 1) - 1), n >> 1, (n >> 1) - 1] }), want: () => [], breaks: 'Checking each piece from the start. All of them fail, but only with the two tallest towers.', catches: ['sort-every-piece', 'sort-the-sketch-once'] },
    { name: 'Long coast, short sketch', size: 200000, make: (r, n) => ({ towers: r.shuffle(range(1, n + 1)), sketch: [5, 1, 9, 7] }), breaks: 'Losing a fit at a failure or after another fit. The sketch fits at about 8,000 places, and some hundred of these share towers.', catches: ['Begins anew after a fit', 'Drops everything at a failure', 'Compares only towers side by side', 'Takes neighbours that come later'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Sorting every piece. 100,000 pieces with 100,000 towers each are far too many, although most of them fail at once.', catches: ['sort-every-piece'] },
  ],
  random(r, n = r.int(1, 10)) {
    const big = n > 10, size = r.int(1, 3), blocks = Math.ceil(n / size), shape = r.shuffle(range(1, size + 1)), up = r.chance(0.5)
    const towers = big ? r.shuffle(range(0, n).map((i) => i * 5000 + r.int(1, 5000))) : r.chance(0.5) ? r.shuffle(range(1, 31)).slice(0, n) : range(0, n).map((i) => size * (up ? Math.floor(i / size) : blocks - 1 - Math.floor(i / size)) + shape[i % size])
    const m = big ? n >> 1 : r.int(1, Math.min(n + 1, 5)), from = r.int(0, Math.max(0, n - m)), piece = towers.slice(from, from + m), sketch = []
    while (piece.length < m) piece.push(40 + piece.length)
    byHeight(piece).forEach((p, rank) => { sketch[p] = rank * 3 + r.int(1, 3) })
    if (!big && m > 1 && r.chance(0.3)) { const a = r.int(0, m - 2); [sketch[a], sketch[a + 1]] = [sketch[a + 1], sketch[a]] }
    return { towers, sketch }
  },
  worst: (n) => ({ towers: range(1, n + 1), sketch: range(1, Math.max(1, n >> 1) + 1) }),
  approaches: [{ code: { js: `
function neighbours(sketch) {
  const m = sketch.length, order = sketch.map((_, i) => i);
  const lower = new Array(m + 1).fill(m), higher = new Array(m + 1).fill(m);
  let last = m;
  for (const p of order.sort((a, b) => sketch[a] - sketch[b])) {   //@ sort
    higher[last] = p;                                //@ sort
    lower[p] = last;                                 //@ sort
    last = p;                                        //@ sort
  }
  higher[last] = m;                                  //@ sort
  lower[m] = last;                                   //@ sort
  for (let p = m - 1; p >= 0; p--) {                 //@ take
    higher[lower[p]] = higher[p];                    //@ take
    lower[higher[p]] = lower[p];                     //@ take
  }
  return [lower, higher];                            // m stands for no neighbour
}

function placesOfSketch(towers, sketch) {
  const m = sketch.length, [lower, higher] = neighbours(sketch);
  const fits = (row, at, k) => {
    const low = lower[k], high = higher[k], start = at - k;   //@ slot
    const tallEnough = low === m || row[start + low] < row[at];   //@ slot
    return tallEnough && (high === m || row[at] < row[start + high]);   //@ slot
  };
  const back = new Array(m).fill(0), places = [];
  for (let at = 1, k = 0; at < m; at++) {            //@ table
    while (!fits(sketch, at, k)) {                   //@ table
      k = back[k - 1];                               //@ shorter
    }
    back[at] = ++k;                                  //@ enter
  }
  for (let at = 0, k = 0; at < towers.length; at++) {   //@ next
    while (k === m || !fits(towers, at, k)) {        //@ next
      k = back[k - 1];                               //@ back
    }
    k++;                                             //@ grow
    if (k === m) {                                   //@ grow
      places.push(at - m + 1);                       //@ found
    }
  }
  return places;                                     //@ end
}
` } }],
}
