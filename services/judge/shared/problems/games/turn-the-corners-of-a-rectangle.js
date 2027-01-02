// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const TOP = 4294967295
const full = (v) => { let x = 0xAAAAAAAA; for (let j = 0; j < 16; j++) if ((v >>> j) & 1) x |= 1 << (2 * j); return x >>> 0 }
const only = (rows, places) => { const seen = new Set(), keep = rows.map((x, i) => !seen.has(`${x},${places[i]}`) && !!seen.add(`${x},${places[i]}`)); return { rows: rows.filter((_, i) => keep[i]), places: places.filter((_, i) => keep[i]) } }
export default {
  level: 'very hard',
  sections: ['bits', 'number-theory'],
  call: {
    name: 'press',
    takes: {
      rows: { type: 'long[]', label: 'Rows of the open umbrellas', min: 0, max: TOP, least: 1, upTo: 300000, most: 6 },
      places: { type: 'long[]', label: 'Their places in the row', min: 0, max: TOP, least: 1, upTo: 300000, most: 6 },
    },
    gives: 'long',
    valid: ({ rows, places }) => (rows.length !== places.length ? 'Each open umbrella needs a row and a place in it.' : only(rows, places).rows.length < rows.length ? 'Each open umbrella stands in the lists only once.' : undefined),
  },
  examples: [
    { in: { rows: [2], places: [2] }, out: 3, why: 'You open the one at place 3 in row 1. Now two umbrellas are open, and for each move of the other player with one of them you have an answer. With any other umbrella the other player wins.' },
    { in: { rows: [2, 1, 3], places: [2, 3, 1] }, out: 3, why: 'This umbrella is open already, so you close it. Place 2 in row 2 and place 1 in row 3 are left, and they balance each other.' },
    { in: { rows: [0, 5], places: [4, 0] }, out: 0, why: 'Nothing is nearer to the water than row 0, and nothing nearer to the pier than place 0. So nobody can move, and place 0 in row 1 does not change that.' },
    { in: { rows: [4, 2], places: [4, 5] }, out: 12, why: 'The umbrella in row 4 is worth as much as place 6 in row 1, the one in row 2 as much as place 10. 6 and 10 joined with XOR are 12.' },
  ],
  hidden: [
    { name: 'At the edge', in: { rows: [0, 7, 0], places: [0, 0, 3] }, breaks: 'Counting rows and places from 1. In row 0 and at place 0 no umbrella is worth anything, so the answer is 0.', catches: ['Counts rows and places from 1'] },
    { name: 'All in row 1', in: { rows: [1, 1, 1], places: [5, 12, 9] }, breaks: 'A wrong worth for row 1. There each umbrella is worth the number of its place, so they are joined with XOR.' },
    { name: 'The same square twice as large', in: { rows: [8], places: [8] }, breaks: 'Stopping the cutting too early. 8 is 4 times 2 in this product, so 8 · 8 is 6 · 3 and not 64.', catches: ['Takes the usual product'] },
    { name: 'A small corner of the beach', in: { rows: [3, 6, 5, 7, 2], places: [7, 6, 3, 1, 6] }, breaks: 'Learning the table for numbers up to 3 and guessing the rest. From 4 on the next larger square begins.', catches: ['Takes the usual product', 'Joins the row and the place', 'Multiplies bits without folding back'] },
    { name: 'Two that balance', in: { rows: [4, 1, 9, 11], places: [4, 6, 11, 9] }, breaks: 'Losing one of two equal worths. Row and place may be exchanged, so these pairs cancel out.' },
    { name: 'The highest bit twice', size: 1, make: () => ({ rows: [2147483648], places: [2147483648] }), breaks: 'Calculating with a sign. The highest bit has to be folded back five times, at 65536, 256, 16, 4 and 2.', catches: ['worth-of-each-umbrella', 'Takes the usual product', 'Forgets the half at F times F'] },
    { name: 'The largest numbers', size: 1, make: () => ({ rows: [TOP, TOP - 1, 65536], places: [TOP, 65535, 65536] }), breaks: 'Numbers that do not fit. Here every bit is set, and the result has 32 bits as well.', catches: ['worth-of-each-umbrella'] },
    { name: 'A thousand umbrellas, by chance', size: 1000, make: 'random', breaks: 'A table of the beach. The umbrellas stand anywhere among billions of rows.', catches: ['worth-of-each-umbrella', 'Multiplies bits without folding back'] },
    { name: 'Most umbrellas, all far out', size: 300000, make: 'worst', breaks: 'Multiplying for each umbrella. Every pair of bits is 2 or 3 here, so each product is cut into small ones down to the last bit.', catches: ['worth-of-each-umbrella', 'cut-into-halves: python'], near: ['cut-into-halves: js, java, cpp'] },
  ],
  random: (r, n) => (n ? only(r.ints(n, 0, TOP), r.ints(n, 0, TOP)) : only(...((k) => [r.ints(k, 0, 7), r.ints(k, 0, 7)])(r.int(1, 5)))),
  worst: (n) => ({ rows: upTo(n).map((i) => full(i & 65535)), places: upTo(n).map((i) => full((i * 40503 + (i >>> 16)) & 65535)) }),
  approaches: [{ code: { js: `
function product(a, b, half) {
  if (a < 2 || b < 2) return a * b;
  const rest = (1 << half) - 1, h = half >> 1;
  const a1 = a >>> half, a0 = a & rest, b1 = b >>> half, b0 = b & rest;
  const top = product(a1, b1, h);
  const low = product(a0, b0, h);
  const both = product(a1 ^ a0, b1 ^ b0, h);
  const down = low ^ product(top, 1 << (half - 1), h);
  return (((both ^ low) << half) | down) >>> 0;
}

function press(rows, places) {
  const joined = new Uint32Array(32);                //@ begin
  for (let i = 0; i < rows.length; i++) {
    for (let bit = 0; bit < 32; bit++) {
      if ((rows[i] >>> bit) & 1) joined[bit] ^= places[i];   //@ gather
    }
  }
  let total = 0;
  for (let bit = 0; bit < 32; bit++) {
    total ^= product((1 << bit) >>> 0, joined[bit], 16);   //@ join
  }
  return total >>> 0;                                //@ end
}
` } }],
}
