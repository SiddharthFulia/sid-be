// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function byMoments({ boxes, orders }) {
  const room = boxes.length + orders.length + 1, parent = new Int32Array(room).fill(-1), since = new Float64Array(room).fill(Infinity), size = new Int32Array(room), of = new Map()
  let groups = 0
  const row = boxes.map((colour) => { if (!of.has(colour)) of.set(colour, groups++); size[of.get(colour)]++; return of.get(colour) })
  orders.forEach(([a, b], t) => {
    if (a === b || !of.has(a)) return
    let x = of.get(a), y = of.get(b)
    of.delete(a)
    if (y === undefined) { of.set(b, x); return }
    if (size[x] > size[y]) [x, y] = [y, x]
    parent[x] = y; since[x] = t; size[y] += size[x]
    of.set(b, y)
  })
  const fewer = new Int32Array(orders.length + 1)
  let blocks = 1
  for (let i = 1; i < row.length; i++) {
    let x = row[i - 1], y = row[i], moment = -1
    if (x === y) continue
    blocks++
    while (x !== y) {
      if (since[x] > since[y]) [x, y] = [y, x]
      if (since[x] === Infinity) { moment = -1; break }
      moment = since[x]; x = parent[x]
    }
    if (moment >= 0) fewer[moment]++
  }
  return orders.map((_, t) => (blocks -= fewer[t]))
}
const LONG = 100000, TOP = 1000000000
export default {
  level: 'hard',
  sections: ['linked-lists', 'offline-methods'],
  call: {
    name: 'blocksAfterOrders',
    takes: {
      boxes: { type: 'int[]', label: 'Colours of the boxes', min: 1, max: TOP, least: 1, upTo: LONG, most: 8 },
      orders: { type: 'int[][]', label: 'Orders', min: 1, max: TOP, least: 1, upTo: LONG, most: 5 },
    },
    gives: 'int[]',
    valid: ({ orders }) => (orders.every((o) => o.length === 2) ? undefined : 'Each order has two colours, the old one and the new one.'),
  },
  examples: [
    { in: { boxes: [30, 50, 30, 30, 70, 50, 40], orders: [[30, 50], [50, 70], [60, 40], [40, 30]] }, out: [4, 2, 2, 2], why: 'At first there are 6 blocks. The first order makes the first four boxes one block. Then 50 becomes 70, and six boxes are equal. Nobody has a 60. The last order paints one box in 30, a colour that is free again.' },
    { in: { boxes: [5, 5, 5], orders: [[5, 5], [5, 8]] }, out: [1, 1], why: 'Painting 5 in 5 changes nothing, and after the second order all three boxes are 8. It is one block all the time.' },
    { in: { boxes: [2, 1, 2, 1, 2], orders: [[1, 2]] }, out: [1], why: 'Each painted box closes the gap between two others, so five blocks become one.' },
  ],
  hidden: [
    { name: 'One box', in: { boxes: [7], orders: [[7, 9]] }, breaks: 'Looking at a neighbour that is not there. One box is one block in any colour.' },
    { name: 'A colour in itself', in: { boxes: [4, 4, 6, 4], orders: [[4, 4], [4, 6]] }, breaks: 'Emptying the list of the old colour at the end. When 4 is painted in 4, this is the new list as well.', catches: ['Loses a colour painted in itself'] },
    { name: 'A new colour', in: { boxes: [3, 8, 3], orders: [[3, 5], [5, 8]] }, breaks: 'Doing nothing when no box has the new colour yet. The 3 has to be called 5 from now on.', catches: ['Skips a colour that nobody has yet', 'Forgets that the names change places'] },
    { name: 'Nobody has it', in: { boxes: [3, 8, 3], orders: [[5, 3], [9, 9], [5, 8], [8, 3]] }, breaks: 'Assuming that the old colour is in the row. No box has a 5 or a 9.' },
    { name: 'The large group is painted', in: { boxes: [1, 1, 1, 2, 3], orders: [[1, 2], [2, 3]] }, breaks: 'Moving the small list without changing the names. All four boxes are called 2 now, also those that did not move.', catches: ['Forgets that the names change places'] },
    { name: 'The old name again', in: { boxes: [1, 1, 1, 2, 3], orders: [[1, 2], [1, 3], [3, 1], [2, 1]] }, breaks: 'Leaving the old name on the group. After the first order nobody has colour 1, until the 3 is painted in it.', catches: ['Leaves the old name on the group'] },
    { name: 'Two sides at once', in: { boxes: [6, 9, 6, 9, 6], orders: [[9, 6]] }, breaks: 'Looking at one neighbour only. Each painted box meets the new colour on both sides.', catches: ['Looks only at the right neighbour'] },
    { name: 'Neighbours painted together', in: { boxes: [2, 2, 2, 5, 2, 2], orders: [[2, 5]] }, breaks: 'Counting while painting. The first 2 is a 5 already when its neighbour is painted, but they were one block before.', catches: ['Counts while it paints'] },
    { name: 'The largest colours', in: { boxes: [1000000000, 1, 999999999, 1000000000], orders: [[1, 999999999], [1000000000, 1], [1, 999999999]] }, breaks: 'Keeping a list with a place for each colour. A billion places do not fit into the memory.', catches: ['Counts colours instead of blocks', 'Skips a colour that nobody has yet'] },
    { name: 'Largest size, by chance', size: LONG, make: 'random', breaks: 'Walking along the whole row for each order.', catches: ['paint-and-count'] },
    { name: 'Largest size, back and forth', size: LONG, make: (r, n) => ({ boxes: r.list(n, () => (r.chance(0.9) ? 1 : r.int(1000, 2000))), orders: range(0, n).map((i) => (i % 10 === 9 ? [r.int(1000, 2000), r.int(1000, 2000)] : [1 + ((i - Math.floor(i / 10)) % 2), 2 - ((i - Math.floor(i / 10)) % 2)])) }), want: byMoments, breaks: 'Moving the painted boxes each time. Here 90,000 boxes are painted back and forth between two colours.', catches: ['paint-and-count', 'lists-of-places'] },
    { name: 'Largest size, one grows', size: LONG, make: (r, n) => ({ boxes: r.shuffle(range(1, n + 1)), orders: range(1, n + 1).map((c) => [c, c % n + 1]) }), want: byMoments, breaks: 'Moving the painted boxes each time. The growing group is always the one that is painted: 1, then 2, then 3 boxes, up to 100,000.', catches: ['paint-and-count', 'lists-of-places'] },
    { name: 'Largest size, always equal halves', size: LONG, make: (r, n) => {
      const orders = [], colour = range(0, n + 1)
      for (let gap = 1; gap < n; gap *= 2) for (let c = 1; c + gap <= n; c += 2 * gap) {
        const two = [colour[c], colour[c + gap]], order = r.chance(0.5) ? two : two.reverse()
        orders.push(order); colour[c] = order[1]
      }
      return { boxes: r.shuffle(range(1, n + 1)), orders }
    }, want: byMoments, breaks: 'Walking along the whole row for each order. Two groups of the same size join again and again, which is the most work that lists can have.', catches: ['paint-and-count: python, js, cpp'], near: ['paint-and-count: java'] },
    { name: 'Largest size, two colours in turn', size: LONG, make: (r, n) => ({ boxes: range(0, n).map((i) => (i % 2 ? 3 : 4)), orders: range(0, n).map((i) => (i === n >> 1 ? [3, 4] : i < n >> 1 ? [3, 3] : [4 + i - (n >> 1) - 1, 4 + i - (n >> 1)])) }), want: ({ boxes, orders }) => orders.map((_, i) => (i < orders.length >> 1 ? boxes.length : 1)), breaks: 'Counting wrongly where every second box is painted. 100,000 blocks become a single one with one order.', catches: ['paint-and-count', 'lists-of-places'] },
  ],
  random: (r, n = 0) => {
    if (n) { const colours = r.list(Math.max(2, n >> 4), () => r.int(1, TOP)); return { boxes: r.list(n, () => r.pick(colours)), orders: r.list(n, () => [r.pick(colours), r.pick(colours)]) } }
    const colours = r.pick([[1, 2], [3, 5, 8], [10, 20, 30, 40]])
    return { boxes: r.list(r.int(1, 8), () => r.pick(colours)), orders: r.list(r.int(1, 5), () => [r.pick(colours), r.chance(0.15) ? 60 : r.pick(colours)]) }
  },
  worst: (n) => ({ boxes: range(0, n).map((i) => 1 + (i % 2)), orders: range(0, n).map((i) => (i % 2 ? [3, 1] : [1, 3])) }),
  approaches: [{ code: { js: `
function blocksAfterOrders(boxes, orders) {
  const names = new Map(), places = [], row = [], answers = [];    //@ begin
  const group = (colour) => {
    if (!names.has(colour)) {
      names.set(colour, places.length);
      places.push([]);
    }
    return names.get(colour);
  };
  let blocks = 0;                                  //@ begin
  for (let i = 0; i < boxes.length; i++) {         //@ begin
    row.push(group(boxes[i]));                     //@ begin
    places[row[i]].push(i);                        //@ begin
    if (i === 0 || row[i] !== row[i - 1]) blocks++;        //@ begin
  }
  for (const [a, b] of orders) {
    let small = group(a), large = group(b);        //@ order
    if (places[small].length > places[large].length) {     //@ order
      [small, large] = [large, small];             //@ swap
      names.set(a, small);                         //@ swap
      names.set(b, large);                         //@ swap
    }
    if (a !== b) {
      for (const i of places[small]) {
        if (row[i - 1] === large) blocks--;        //@ join
        if (row[i + 1] === large) blocks--;        //@ join
      }
      for (const i of places[small]) {
        row[i] = large;                            //@ paint
        places[large].push(i);                     //@ paint
      }
      places[small] = [];
    }
    answers.push(blocks);                          //@ answer
  }
  return answers;                                  //@ end
}
` } }],
}
