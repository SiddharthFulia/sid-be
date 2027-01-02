// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const pair = (r, a, b, c, d) => [r.int(a, b), r.int(c, d)].sort((x, y) => x - y)
const half = (n) => Math.max(1, n >> 1)
const way = (r) => r.pick([1, -1])
export default {
  level: 'very hard',
  sections: ['sorting', 'binary-search'],
  call: {
    name: 'weightAtPlace',
    takes: {
      weights: { type: 'int[]', label: 'Weight of each parcel', min: 1, max: 1000000, least: 1, upTo: 100000, most: 8 },
      orders: { type: 'int[][]', label: 'Orders (first, last, way)', min: -1, max: 99999, least: 1, upTo: 50000, most: 5 },
      place: { type: 'int', label: 'Place of the scale', min: 0, max: 99999 },
    },
    gives: 'int',
    valid({ weights, orders, place }) {
      for (const order of orders) {
        if (order.length !== 3) return 'An order has three numbers: the first place, the last place and the way.'
        if (order[0] < 0 || order[0] > order[1]) return 'The first place of an order is 0 or more, and not behind the last one.'
        if (order[1] >= weights.length) return `The places go from 0 to ${weights.length - 1}.`
        if (order[2] !== 1 && order[2] !== -1) return 'The way is 1 for rising or -1 for falling.'
      }
      return place < weights.length ? undefined : `The scale is at one of the places 0 to ${weights.length - 1}.`
    },
  },
  time: 2000,
  examples: [
    { in: { weights: [5, 9, 2, 7, 4, 8, 3, 6], orders: [[1, 5, 1], [3, 7, -1], [0, 4, 1]], place: 3 }, out: 8, why: 'The row becomes 5 2 4 7 8 9 3 6, then 5 2 4 9 8 7 6 3, and at last 2 4 5 8 9 7 6 3. At place 3, counted from 0, lies the 8.' },
    { in: { weights: [10, 30, 20, 9], orders: [[0, 2, -1], [2, 3, 1]], place: 2 }, out: 9, why: 'After the first order the row is 30 20 10 9. The second one turns the last two round.' },
    { in: { weights: [6, 6, 1], orders: [[0, 1, 1]], place: 2 }, out: 1, why: 'The order does not reach the scale, and the 1 stays there.' },
  ],
  hidden: [
    { name: 'One parcel', in: { weights: [1000000], orders: [[0, 0, -1]], place: 0 }, breaks: 'A search with nothing to halve, and a tree that is a single leaf.' },
    { name: 'Falling, first place', in: { weights: [2, 8, 5], orders: [[0, 2, -1]], place: 0 }, breaks: 'Taking -1 for rising. The heaviest parcel has to come first here.', catches: ['Swaps rising and falling'] },
    { name: 'The heaviest goes to the end', in: { weights: [9, 3, 7, 1], orders: [[0, 3, 1]], place: 3 }, breaks: 'Leaving the last place of an order out. The 9 belongs exactly there.', catches: ['Leaves out the last place of an order'] },
    { name: 'An order that stops before the scale', in: { weights: [8, 2, 6, 4, 1], orders: [[0, 2, 1], [2, 4, 1]], place: 4 }, breaks: 'Skipping orders that do not contain the place of the scale. The first one brings the 8 to where the second one takes it.', catches: ['Skips orders that do not reach the scale'] },
    { name: 'Two orders, one over the scale', in: { weights: [3, 9, 1, 7, 5], orders: [[0, 3, -1], [2, 4, 1]], place: 4 }, breaks: 'Carrying out only the last order that contains the place, on the row from the start. By then the 7 is gone from there.', catches: ['Only the last order over the scale'] },
    { name: 'Weights of different length', in: { weights: [1000, 9, 20, 300], orders: [[0, 3, 1]], place: 0 }, breaks: 'Sorting numbers as if they were words. Then 1000 comes first, because 1 comes before 9.', catches: ['Sorts the weights as words'] },
    { name: 'All of one weight', in: { weights: [5, 5, 5, 5], orders: [[0, 3, -1], [1, 2, 1]], place: 2 }, breaks: 'A search that waits for a guess that is not reached. Each guess there is holds here.' },
    { name: 'Light ones pushed into a full stretch', in: { weights: [1, 1, 1, 1, 9, 9, 9, 9], orders: [[0, 7, 1], [0, 7, -1], [0, 5, -1], [3, 6, 1]], place: 3 }, breaks: 'A fill with zeros that is taken for no fill at all, because 0 looks like nothing.', catches: ['Takes a fill with zeros for no fill'] },
    { name: 'Three thousand parcels, by chance', size: 3000, make: 'random', breaks: 'Any slip at the ends of a stretch or in the search. 1,500 orders of every length.', catches: ['Leaves out the last place of an order', 'Skips orders that do not reach the scale'] },
    { name: 'Largest size, short orders', size: 100000, make: (r, n) => ({ weights: r.ints(n, 1, 1000000), orders: r.list(half(n), () => { const a = r.int(0, n - 1); return [a, Math.min(n - 1, a + r.int(1, 3)), way(r)] }), place: n >> 1 }), breaks: 'A way that gets slow when the row stays cut into very many sorted pieces.', near: ['guess-and-fill: python'] },
    { name: 'Largest size, nearly the whole row', size: 100000, make: (r, n) => ({ weights: r.ints(n, 1, 1000000), orders: r.list(half(n), () => [r.int(0, n >> 3), r.int(n - 1 - (n >> 3), n - 1), way(r)]), place: n >> 1 }), breaks: 'Sorting for real. About 87,500 parcels are put in order 50,000 times.', catches: ['sort-each-stretch', 'guess-and-fill: python'], near: ['guess-and-fill: js, cpp'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Sorting for real, and also a tree in which each guess carries out all orders again with a hundred steps each.', catches: ['sort-each-stretch: python, js, cpp', 'guess-and-fill: python'], near: ['sort-each-stretch: java', 'guess-and-fill: js, cpp'] },
    { name: 'Largest size, scale at the very end', size: 100000, make: (r, n) => ({ weights: r.ints(n, 1, 1000000), orders: [...r.list(half(n) - 1, () => [...pair(r, 0, n - 1, 0, n - 1), way(r)]), [0, n - 1, -1]], place: n - 1 }), want: ({ weights }) => weights.reduce((a, b) => Math.min(a, b)), breaks: 'A count that is off by one at the end of the row. The last order brings the lightest parcel onto the scale.', catches: ['sort-each-stretch: python, js, cpp', 'guess-and-fill: python'], near: ['sort-each-stretch: java', 'guess-and-fill: js, cpp'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 8)
    return { weights: r.ints(size, 1, n ? 1000000 : r.pick([9, 20])), orders: r.list(n ? half(n) : r.int(1, 5), () => [...pair(r, 0, size - 1, 0, size - 1), way(r)]), place: r.int(0, size - 1) }
  },
  worst: (n) => ({ weights: range(0, n).map((i) => ((i * 7919) % 1000003) % 1000000 + 1), orders: range(0, half(n)).map((i) => [i % (n >> 2 || 1), n - 1 - ((i * 7) % (n >> 2 || 1)), i % 2 ? 1 : -1]), place: n >> 1 }),
  approaches: [{ code: { js: `
function weightAtPlace(weights, orders, place) {
  const pieces = weights.map((_, i) => ({ begin: i, end: i + 1, rising: true }));  //@ pieces
  const startsAt = Int32Array.from(pieces.keys());   // which piece starts there        //@ pieces
  const starts = new Int32Array((weights.length >> 5) + 1).fill(-1);   // as bits
  // The piece that holds a place begins right there or at the nearest start before it
  const holder = (at) => {
    let word = at >> 5, bits = starts[word] & ((2 << (at & 31)) - 1);
    while (bits === 0) bits = starts[--word];
    return startsAt[word * 32 + 31 - Math.clz32(bits)];
  };
  const put = (piece) => {
    const at = pieces[piece].begin;
    startsAt[at] = piece;
    starts[at >> 5] |= 1 << (at & 31);
  };

  // A new piece gets the ones of its parts, less those that spill into its neighbour
  const add = (begin, end, rising, parts, spill) =>
    pieces.push({ begin, end, rising, parts, spill }) - 1;
  const cut = (piece, at) => {
    const { begin, end, rising } = pieces[piece];
    return [add(begin, at, rising, [piece], rising ? end - at : 0),        //@ cut
      add(at, end, rising, [piece], rising ? 0 : at - begin)];             //@ cut
  };

  for (const [first, last, way] of orders) {
    const inside = [];                                                     //@ find
    for (let at = pieces[holder(first)].begin; at <= last; at = pieces[startsAt[at]].end) {  //@ find
      inside.push(startsAt[at]);                                           //@ find
      starts[at >> 5] &= ~(1 << (at & 31));                                //@ find
    }
    if (pieces[inside.at(-1)].end > last + 1) {
      const [left, right] = cut(inside.pop(), last + 1);                   //@ behind
      inside.push(left);                                                   //@ behind
      put(right);                                                          //@ behind
    }
    if (pieces[inside[0]].begin < first) {
      const [left, right] = cut(inside[0], first);                         //@ front
      put(left);                                                           //@ front
      inside[0] = right;                                                   //@ front
    }
    put(add(first, last + 1, way > 0, inside, 0));                         //@ join
  }

  const target = holder(place), { begin, end, rising } = pieces[target];  //@ needed
  const needed = rising ? end - place : place - begin + 1;                 //@ needed
  const ones = new Int32Array(pieces.length);
  const reaches = (x) => {
    weights.forEach((w, i) => { ones[i] = w >= x ? 1 : 0; });              //@ start
    for (let k = weights.length; k < pieces.length; k++) {                 //@ count
      const { begin: from, end: to, parts, spill } = pieces[k];            //@ count
      let sum = -spill;                                                    //@ count
      for (const p of parts) sum += ones[p];                               //@ count
      ones[k] = Math.max(0, Math.min(to - from, sum));                     //@ count
    }
    return ones[target] >= needed;                                         //@ enough
  };

  const values = [...new Set(weights)].sort((a, b) => a - b);
  let low = 0, high = values.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;                                  //@ guess
    if (reaches(values[middle])) low = middle;                             //@ guess up
    else high = middle - 1;                                                //@ down
  }
  return values[low];                                                      //@ answer
}
` } }],
}
