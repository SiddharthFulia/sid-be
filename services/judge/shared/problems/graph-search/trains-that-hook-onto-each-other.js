// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'hard',
  sections: ['offline-methods', 'linked-lists'],
  call: {
    name: 'wagonsBetween',
    takes: {
      n: { type: 'int', label: 'Wagons', min: 1, max: 100000, most: 6 },
      orders: { type: 'int[][]', label: 'Orders (1 move or 0 ask, a, b)', min: 0, max: 99999, least: 0, upTo: 200000, most: 8 },
    },
    gives: 'int[]',
    valid({ n, orders }) {
      if (orders.some((x) => x.length !== 3)) return 'Each order needs a 1 or 0 and two wagons, such as [1, 3, 0].'
      if (orders.some((x) => x[0] > 1)) return 'An order begins with 1 for a move or 0 for a question.'
      const far = orders.flatMap(([, a, b]) => [a, b]).find((x) => x >= n)
      if (far !== undefined) return `There is no wagon ${far}. With ${n} wagons the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 5, orders: [[1, 0, 3], [1, 1, 4], [1, 2, 1], [0, 4, 2], [0, 0, 2], [1, 2, 3], [0, 0, 2], [0, 2, 3]] }, out: [1, -1, 2, 3], why: 'After three moves the trains are 3 0 and 4 1 2. Only wagon 1 stands between 4 and 2, and 0 and 2 are in different trains. Then the train of 2 goes behind that of 3, which gives 3 0 4 1 2.' },
    { in: { n: 3, orders: [[1, 0, 1], [0, 1, 0], [0, 2, 2]] }, out: [0, 0], why: 'In the train 1 0 the two wagons touch. And there is nothing between wagon 2 and itself.' },
    { in: { n: 4, orders: [[1, 2, 0], [1, 1, 2], [1, 3, 0], [1, 0, 3], [0, 0, 3]] }, out: [2], why: 'Each train goes to the very end: 0 2, then 0 2 1, then 0 2 1 3. The fourth move changes nothing, as 0 and 3 stand together already.' },
  ],
  hidden: [
    { name: 'No orders at all', in: { n: 1, orders: [] }, breaks: 'Code that reads a first order without asking whether there is one. The answer is an empty list.' },
    { name: 'Nobody has moved yet', in: { n: 3, orders: [[0, 0, 2], [0, 1, 1]] }, breaks: 'Comparing places without asking for the train. 0 and 2 are both at the front of their own trains, so their distance looks like 0.', catches: ['Forgets to compare the trains'] },
    { name: 'A wagon and itself', in: { n: 2, orders: [[1, 0, 1], [0, 0, 0], [0, 1, 1]] }, breaks: 'Taking one away from the distance without a second thought. From a wagon to itself it is 0, and −1 would mean different trains.', catches: ['Takes 1 away even from a distance of 0'] },
    { name: 'The order names the front wagon', in: { n: 4, orders: [[1, 1, 0], [1, 2, 1], [1, 3, 0], [0, 3, 0]] }, breaks: 'Hanging the train directly behind wagon `b`. Wagon 0 has 1 and 2 behind it, so 3 goes behind those.', catches: ['Hangs the train directly behind wagon b'] },
    { name: 'A train is hung behind itself', in: { n: 4, orders: [[1, 1, 0], [1, 0, 1], [1, 2, 1], [0, 1, 2]] }, breaks: 'Moving a train that is already there. The second order must not change the length of the train, or 2 lands too far back.', catches: ['Hangs a train behind itself'] },
    { name: 'Two long trains', in: { n: 6, orders: [[1, 1, 0], [1, 3, 2], [1, 3, 1], [1, 4, 0], [0, 0, 4], [0, 2, 4]] }, breaks: 'Counting a train as one wagon longer after a move, although two wagons came along. So 4 is put on a taken place.', catches: ['Counts only one wagon more after each move'] },
    { name: 'The same question twice', in: { n: 4, orders: [[1, 3, 2], [1, 2, 1], [1, 1, 0], [0, 3, 0], [0, 3, 0]] }, breaks: 'Shortening the way to the front without adding up the distances. Wagon 3 is asked for twice, and the sum is lost.', catches: ['Shortens the ways without adding them up'] },
    { name: 'Front and last wagon', in: { n: 5, orders: [[1, 1, 0], [1, 2, 0], [1, 3, 0], [1, 4, 0], [0, 4, 0], [0, 0, 1]] }, breaks: 'Giving the distance as the answer. From 0 to 4 it is four places, but only three wagons stand between them.', catches: ['Gives the distance, not the wagons between'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Forgetting to add up the distances on shortened ways. Trains are joined from parts here, so nearly every wagon has a way of two pieces.', catches: ['Shortens the ways without adding them up', 'Takes the length after the move, not before'] },
    { name: 'Largest size, always the whole train', size: 200000, make: 'worst', want: ({ orders }) => orders.filter((o) => !o[0]).map(([, a, b]) => Math.max(0, Math.abs(a - b) - 1)), breaks: 'Giving every moved wagon a new place. The growing train is moved 99,999 times, which makes 5 billion new places.', catches: ['move-every-wagon'] },
    { name: 'Largest size, halves join and join again', size: 200000, make: (r, n) => { const all = 2 ** Math.floor(Math.log2(n / 2)), orders = []; for (let w = 1; w < all; w *= 2) for (let s = 0; s < all; s += 2 * w) orders.push([1, s + w, s], [1, s, s + 2 * w - 1]); while (orders.length < n) orders.push([0, r.int(0, all - 1), r.int(0, all - 1)]); return { n: all, orders } }, want: ({ orders }) => orders.filter((o) => !o[0]).map(([, a, b]) => Math.max(0, Math.abs(a - b) - 1)), breaks: 'Doing something when both wagons are in one train already. Every second order here is such a move, and each would double a length.', catches: ['Hangs a train behind itself', 'Counts only one wagon more after each move'] },
    { name: 'Largest size, only questions', size: 200000, make: (r, n) => ({ n: n >> 1, orders: r.list(n, () => [0, r.int(0, (n >> 1) - 1), r.int(0, (n >> 1) - 1)]) }), want: ({ orders }) => orders.map(([, a, b]) => (a === b ? 0 : -1)), breaks: 'Comparing places alone. All 100,000 wagons stand at the front of a train of their own, so every answer would be 0.', catches: ['Forgets to compare the trains'] },
  ],
  random(r, n) {
    if (!n) {
      const few = r.int(1, 6)
      return { n: few, orders: r.list(r.int(1, 8), () => [r.int(0, 1), r.int(0, few - 1), r.int(0, few - 1)]) }
    }
    // Parts of up to 40 wagons first, then the parts behind each other, and questions all the time
    const all = Math.max(1, n >> 1), part = 40, mix = r.shuffle(range(0, all)), orders = [], ask = (top) => orders.push([0, mix[r.int(0, top)], mix[r.int(0, top)]])
    for (let i = 0; i < all && orders.length < n; i++) { if (i % part) orders.push([1, mix[i], mix[i - 1 - r.int(0, (i % part) - 1)]]); else ask(i) }
    for (let i = part; i < all && orders.length < n; i += part) { orders.push([1, mix[i + r.int(0, Math.min(part, all - i) - 1)], mix[r.int(0, i - 1)]]); if (orders.length < n) ask(i) }
    while (orders.length < n) ask(all - 1)
    return { n: all, orders }
  },
  worst(n) {
    const all = Math.max(2, n >> 1)
    return { n: all, orders: range(0, n).map((i) => (i < all - 1 ? [1, i, i + 1] : [0, 0, all - 1 - ((i * 7919) % all)])) }
  },
  approaches: [{ code: { js: `
function wagonsBetween(n, orders) {
  const parent = Array.from({ length: n }, (_, x) => x);    //@ begin
  const behind = Array(n).fill(0);                          //@ begin
  const size = Array(n).fill(1);                            //@ begin

  function top(x) {
    let front = x, total = 0;
    while (parent[front] !== front) {
      total += behind[front];                               //@ climb
      front = parent[front];
    }
    while (x !== front) {
      const above = parent[x], rest = total - behind[x];
      parent[x] = front;                                    //@ climb
      behind[x] = total;                                    //@ climb
      x = above;
      total = rest;
    }
    return front;
  }

  const answers = [];
  for (const [hook, a, b] of orders) {
    const p = top(a), q = top(b);                           //@ find
    if (!hook) {
      const between = Math.max(0, Math.abs(behind[a] - behind[b]) - 1);
      answers.push(p === q ? between : -1);                 //@ ask
    } else if (p !== q) {
      parent[p] = q;                                        //@ hook
      behind[p] = size[q];                                  //@ hook
      size[q] += size[p];                                   //@ hook
    }
  }
  return answers;                                           //@ end
}
` } }],
}
