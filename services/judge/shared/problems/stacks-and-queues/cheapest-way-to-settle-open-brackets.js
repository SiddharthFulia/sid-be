// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const gapsOf = (row) => [...row].filter((c) => c === '?').length
function torn(r, n, lost) {
  let row = '', open = 0
  for (let left = n; left > 0; left--) {
    const up = !open || (left > open && r.chance(0.5))
    open += up ? 1 : -1
    row += r.chance(lost) ? '?' : up ? '(' : ')'
  }
  return row
}
export default {
  level: 'hard',
  sections: ['greedy', 'heaps'],
  call: {
    name: 'cheapestFill',
    takes: {
      row: { type: 'string', label: 'Row with gaps', letters: '()?', lettersSay: 'only round brackets and ?', least: 1, upTo: 200000, most: 8 },
      opening: { type: 'int[]', label: 'Prices for (', min: 0, max: 1000000, least: 0, upTo: 200000, most: 8 },
      closing: { type: 'int[]', label: 'Prices for )', min: 0, max: 1000000, least: 0, upTo: 200000, most: 8 },
    },
    gives: 'long',
    valid: ({ row, opening, closing }) => {
      const gaps = gapsOf(row)
      if (opening.length !== gaps || closing.length !== gaps) return `The row has ${gaps} ${gaps === 1 ? 'gap' : 'gaps'}, so both lists need ${gaps} ${gaps === 1 ? 'price' : 'prices'}.`
    },
  },
  examples: [
    { in: { row: '??(??)', opening: [2, 5, 7, 3], closing: [6, 4, 3, 1] }, out: 11, why: 'The row becomes ((())) for 2 + 5 + 3 + 1. The cheaper bracket in every gap would cost only 10, but it gives ()())) and there the last bracket has no partner.' },
    { in: { row: '????', opening: [5, 2, 3, 9], closing: [3, 4, 4, 2] }, out: 13, why: 'Two rows are valid. (()) costs 5 + 2 + 4 + 2 = 13 and ()() costs 5 + 4 + 3 + 2 = 14.' },
    { in: { row: '())?', opening: [1], closing: [1] }, out: -1, why: 'The third bracket closes something that was never opened. The gap comes too late to help.' },
  ],
  hidden: [
    { name: 'One gap', in: { row: '?', opening: [0], closing: [0] }, breaks: 'Forgetting that a bracket needs a partner. One sign alone is never valid, whatever it costs.', catches: ['Takes the cheaper one in every gap', 'Does not look at what is open at the end'] },
    { name: 'No gap at all', in: { row: '(())', opening: [], closing: [] }, breaks: 'Code that needs a first price. The row is valid as it is and costs 0.' },
    { name: 'Too many open', in: { row: '(((?', opening: [2], closing: [7] }, breaks: 'Looking only at closing brackets that come too early. Here none does, but two brackets stay open at the end.', catches: ['Does not look at what is open at the end'] },
    { name: 'First the dear ones', in: { row: '??', opening: [9, 1], closing: [1, 9] }, breaks: 'Going by the prices only. The first gap has to be opened and the last one closed, here for 18.', catches: ['Takes the cheaper one in every gap', 'Only makes both kinds equally many'] },
    { name: 'The cheapest opening bracket is not it', in: { row: '(??())', opening: [5, 4], closing: [4, 1] }, breaks: 'Opening the gap where that costs least. What counts is how much more it costs than closing: 1 more in the first gap, 3 more in the second.', catches: ['Opens where opening is cheapest'] },
    { name: 'The earlier gap is better', in: { row: '(??())', opening: [2, 9], closing: [1, 1] }, breaks: 'Opening the gap where the trouble shows. The one before it can be turned for 1 instead of 8.', catches: ['Opens the gap where it gets stuck'] },
    { name: 'A fixed bracket is too much', in: { row: '(?))??', opening: [7, 6, 1], closing: [2, 3, 2] }, breaks: 'Checking only at gaps whether something is open. Here the trouble shows at a bracket that was there before.', catches: ['Takes the cheaper one in every gap'] },
    { name: 'Nothing to open so far', in: { row: '))??', opening: [1, 2], closing: [3, 4] }, breaks: 'Going on when no gap is there to turn. Two gaps could be opened later, and then both kinds are equally many, but the row begins with a closing bracket.', catches: ['Only makes both kinds equally many', 'Takes the cheaper one in every gap'] },
    { name: 'The cheap one comes too late', in: { row: '??)(??', opening: [8, 9, 1, 1], closing: [1, 1, 5, 5] }, breaks: 'Choosing the cheapest gaps of the whole row. One of the first two has to be open before the third sign, for 7 or 8 more.', catches: ['Only makes both kinds equally many', 'Takes the cheaper one in every gap'] },
    { name: 'Opening is cheaper everywhere', in: { row: '(?????', opening: [0, 1, 0, 2, 1], closing: [4, 9, 6, 8, 5] }, breaks: 'Code that throws away a difference below 0. Opening saves money in all gaps here, but only two can be opened.', catches: ['Takes the cheaper one in every gap'] },
    { name: 'Largest size, later ones cheaper', size: 200000, make: 'worst', want: ({ opening, closing }) => opening.reduce((sum, x, i) => sum + (i % 2 ? closing[i] : x), 0), breaks: 'A table of all depths. Each gap is opened as soon as it has to be, which gives ()()() and so on.', catches: ['one-price-for-each-depth', 'Adds in 32 bits'] },
    { name: 'Largest size, earlier ones cheaper', size: 200000, make: (r, n) => ({ row: '??'.repeat(n >> 1), opening: range(0, 2 * (n >> 1)).map((i) => 800000 + i), closing: Array(2 * (n >> 1)).fill(1000000) }), want: ({ opening }) => opening.reduce((sum, x, i) => sum + (2 * i < opening.length ? x : 1000000), 0), breaks: 'Searching all gaps so far for the cheapest one each time. Up to 50,000 of them wait here.', catches: ['one-price-for-each-depth', 'Opens the gap where it gets stuck', 'Adds in 32 bits'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Every rule that looks at one gap only, and a total in 32 bits, which ends at about 2 billion.', catches: ['one-price-for-each-depth', 'Opens the gap where it gets stuck', 'Opens where opening is cheapest', 'Adds in 32 bits'] },
  ],
  random(r, n = r.pick([1, 2, 4, 4, 6, 6, 6, 8, 8])) {
    let row = torn(r, n, r.pick([0.4, 0.7, 1]))
    if (n <= 8 && r.chance(0.2)) row = row.replace(r.pick(['(', ')', '?']), r.pick(['(', ')', '?']))
    const gaps = gapsOf(row), top = n > 8 ? 1000000 : 9
    return { row, opening: r.ints(gaps, 0, top), closing: r.ints(gaps, 0, top) }
  },
  worst: (n) => ({ row: '?'.repeat(n - (n % 2)), opening: range(0, n - (n % 2)).map((i) => 1000000 - i), closing: Array(n - (n % 2)).fill(500000) }),
  approaches: [{ code: { js: `
function cheapestFill(row, opening, closing) {
  const extras = [];
  let total = 0, depth = 0, k = 0;                   //@ begin
  for (const sign of row) {
    if (sign === "(") {
      depth++;                                       //@ opens
    } else {
      depth--;                                       //@ closes
      if (sign === "?") {
        total += closing[k];                         //@ gap
        push(extras, opening[k] - closing[k]);       //@ gap
        k++;                                         //@ gap
      }
    }
    if (depth < 0) {
      if (!extras.length) return -1;                 //@ stuck
      total += pop(extras);                          //@ turn
      depth += 2;                                    //@ turn
    }
  }
  return depth === 0 ? total : -1;                   //@ end
}

function push(heap, value) {
  let i = heap.length;
  heap.push(value);
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (heap[parent] <= value) break;
    heap[i] = heap[parent];
    i = parent;
  }
  heap[i] = value;
}

function pop(heap) {
  const top = heap[0], last = heap.pop(), n = heap.length;
  if (!n) return top;
  let i = 0;
  for (let kid = 1; kid < n; kid = 2 * i + 1) {
    if (kid + 1 < n && heap[kid + 1] < heap[kid]) kid++;
    if (heap[kid] >= last) break;
    heap[i] = heap[kid];
    i = kid;
  }
  heap[i] = last;
  return top;
}
` } }],
}
