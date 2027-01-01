// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  call: {
    name: 'mostMoney',
    takes: {
      width: { type: 'int', label: 'Width of the sheet', min: 1, max: 200, most: 8 },
      height: { type: 'int', label: 'Height of the sheet', min: 1, max: 200, most: 8 },
      panes: { type: 'int[][]', label: 'Panes [width, height, price]', min: 1, max: 1000000, least: 1, upTo: 10000, most: 5, width: 3 },
    },
    gives: 'long',
    valid({ panes }) {
      if (panes.some((p) => p.length !== 3)) return 'Each pane needs three numbers: width, height and price.'
      if (panes.some(([w, h]) => w > 200 || h > 200)) return 'No pane is wider or higher than 200.'
      if (new Set(panes.map(([w, h]) => w * 1000 + h)).size < panes.length) return 'Each size may stand on the list only once.'
    },
  },
  examples: [
    { in: { width: 7, height: 6, panes: [[5, 4, 31], [3, 2, 5], [3, 4, 13]] }, out: 41, why: 'Cut across the whole width first, after 4 centimetres of the height. The upper part gives the pane for 31, and the strip below gives two panes for 5.' },
    { in: { width: 3, height: 5, panes: [[5, 3, 20], [2, 2, 3]] }, out: 6, why: 'The pane for 20 would only fit if it were turned. So two small ones are left, one above the other.' },
    { in: { width: 4, height: 3, panes: [[4, 3, 23], [2, 3, 12]] }, out: 24, why: 'Somebody would buy the whole sheet for 23. Two halves bring in one more.' },
  ],
  hidden: [
    { name: 'One square centimetre', in: { width: 1, height: 1, panes: [[1, 1, 8]] }, breaks: 'Looking only at cuts. This sheet cannot be cut, but it can be sold as it is.' },
    { name: 'Nothing fits', in: { width: 2, height: 3, panes: [[3, 3, 9], [2, 4, 8]] }, breaks: 'Writing the price of every pane into the table, or turning one. Both are too large for the sheet, so the answer is 0.' },
    { name: 'The whole sheet sells best', in: { width: 4, height: 3, panes: [[4, 3, 25], [2, 3, 12]] }, breaks: 'Comparing only the cuts with each other. Two halves for 12 each are less than 25 for the whole sheet.', catches: ['Forgets to sell a piece whole'] },
    { name: 'A price, but a low one', in: { width: 6, height: 2, panes: [[3, 2, 5], [1, 2, 2], [6, 2, 9]] }, breaks: 'Selling every piece as soon as its size has a price. Neither 6 by 2 nor 3 by 2 is worth it here, six narrow strips bring in 12.', catches: ['Sells as soon as there is a price'] },
    { name: 'A little is left over', in: { width: 5, height: 1, panes: [[2, 1, 4]] }, breaks: 'Asking for cuts that use up all the glass. Two panes leave one centimetre here, and that is fine.', catches: ['Allows nothing to be left over'] },
    { name: 'Upright only', in: { width: 4, height: 4, panes: [[1, 3, 5], [2, 2, 3]] }, breaks: 'Turning a pane to use the last row. Only four panes of 1 by 3 fit, and the row below them stays empty.', catches: ['Turns the panes'] },
    { name: 'Four around the middle', in: { width: 5, height: 5, panes: [[3, 2, 7], [2, 3, 7], [1, 1, 1]] }, breaks: 'Placing panes where no straight cut can set them free. Four large ones and a small one in the middle would fill the sheet, but the first cut would break one.', catches: ['Fills the area like a bag', 'Uses only one kind of pane'] },
    { name: 'Best for its size, but in the way', in: { width: 4, height: 4, panes: [[3, 3, 20], [2, 2, 8]] }, breaks: 'Beginning with the pane that brings in the most for its area. It stands in the way of four others, which bring in 32.', catches: ['Takes the best price for the area first'] },
    { name: 'Nothing left beside it', in: { width: 5, height: 2, panes: [[3, 2, 13], [5, 1, 10]] }, breaks: 'Cutting out the pane with the best price for its area. What is left beside it, 2 by 2, is worth nothing, while two long ones use all the glass.', catches: ['Takes the best price for the area first'] },
    { name: 'Largest size, small panes', size: 200, make: (r, n) => ({ width: n, height: n, panes: [[1, 1, 1000000]] }), want: ({ width, height }) => width * height * 1000000, breaks: 'Adding up in 32 bits. 40,000 panes for a million each are 40 billion.', catches: ['Adds up in 32 bits', 'every-cut'] },
    { name: 'Largest size, by chance', size: 200, make: 'random', breaks: 'Working out the same piece again for every way that leads to it. And with 10,000 panes nobody can try them all for each of the 40,000 sizes.', catches: ['every-cut'] },
    { name: 'Largest size, only large panes', size: 200, make: (r, n) => { const least = Math.max(1, n >> 2); return { width: n, height: n, panes: r.shuffle(upTo((n - least + 1) ** 2)).slice(0, 30).map((i) => { const w = least + (i % (n - least + 1)), h = least + Math.floor(i / (n - least + 1)); return [w, h, w * h * 20 + r.int(0, 5000)] }) } }, breaks: 'Asking for cuts without a rest. With thirty large panes there is always glass left over.', catches: ['Allows nothing to be left over', 'every-cut'] },
    { name: 'A long strip', size: 200, make: (r, n) => ({ width: n, height: 1, panes: upTo(Math.min(40, n)).map((i) => [i + 1, 1, 30 * (i + 1) + r.int(0, 60)]) }), breaks: 'Recursion without a memory. Even with a height of 1 the same lengths come up again more often than anybody can count.', catches: ['every-cut'] },
  ],
  random(r, n) {
    if (n) return { width: n, height: n, panes: r.shuffle(upTo(n * n)).slice(0, Math.max(1, Math.min(10000, (n * n) >> 2))).map((i) => { const w = (i % n) + 1, h = Math.floor(i / n) + 1; return [w, h, Math.min(1000000, w * h * 20 + r.int(1, 500))] }) }
    const width = r.int(1, 6), height = r.int(1, 5)
    return { width, height, panes: r.shuffle(upTo(36)).slice(0, r.int(1, 5)).map((i) => { const w = (i % 6) + 1, h = Math.floor(i / 6) + 1; return [w, h, r.int(1, 2 * w * h + 1)] }) }
  },
  approaches: [{ code: { js: `
function mostMoney(width, height, panes) {
  const across = sumsBelow(width, panes, 0);                  //@ widths
  const down = sumsBelow(height, panes, 1);                   //@ heights
  const most = Array.from({ length: height + 1 }, () => new Array(width + 1).fill(0));
  for (const [w, h, price] of panes) {
    if (w <= width && h <= height) most[h][w] = price;        //@ begin
  }
  for (let h = 1; h <= height; h++) {
    if (down[h] < h) continue;
    for (let w = 1; w <= width; w++) {
      if (across[w] < w) continue;
      let best = Math.max(most[h][w], most[h][across[w - 1]], most[down[h - 1]][w]);   //@ size
      for (let c = across[w >> 1]; c > 0; c = across[c - 1]) {
        best = Math.max(best, most[h][c] + most[h][across[w - c]]);   //@ right
      }
      for (let c = down[h >> 1]; c > 0; c = down[c - 1]) {
        best = Math.max(best, most[c][w] + most[down[h - c]][w]);     //@ down
      }
      most[h][w] = best;
    }
  }
  return most[down[height]][across[width]];                   //@ end
}

function sumsBelow(length, panes, side) {
  const below = new Array(length + 1).fill(0);
  for (let v = 1; v <= length; v++) {
    below[v] = below[v - 1];
    for (const pane of panes) {
      const rest = v - pane[side];
      if (rest >= 0 && below[rest] === rest) below[v] = v;
    }
  }
  return below;
}
` } }],
}
