// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['greedy'],
  call: {
    name: 'mostMoney',
    takes: {
      money: { type: 'int', label: 'Money at the start', min: 0, max: 1000000, most: 9999 },
      k: { type: 'int', label: 'Orders at most', min: 0, max: 20000, most: 9 },
      orders: { type: 'int[][]', label: 'Need and gain of each order', min: 0, max: 1000000, least: 0, upTo: 20000, most: 8 },
    },
    gives: 'int',
    valid({ orders }) {
      const odd = orders.findIndex((o) => o.length !== 2), high = orders.findIndex((o) => o[1] > 10000)
      if (odd >= 0) return `Order ${odd} has to be two numbers, need and gain.`
      return high >= 0 ? `Order ${high} brings a gain of ${orders[high][1]}. At most 10,000 are allowed.` : undefined
    },
  },
  examples: [
    { in: { money: 2, k: 3, orders: [[5, 4], [0, 1], [9, 9], [2, 3], [12, 10], [3, 2]] }, out: 18, why: 'First the order with gain 3, then the till holds 5. Then gain 4, that makes 9, and with 9 the order with gain 9 is in reach: 18.' },
    { in: { money: 1, k: 5, orders: [[4, 9], [1, 1], [1, 2]] }, out: 13, why: 'The gain of 1 looks small, but without it the till stays at 3 and the order that needs 4 is out of reach.' },
    { in: { money: 3, k: 2, orders: [[4, 50], [5, 60]] }, out: 3, why: 'For both orders the money is missing. So nothing can be done, and the till keeps its 3.' },
  ],
  cases: [
    { name: 'There are no orders', in: { money: 7, k: 3, orders: [] } },
    { name: 'No order may be done', in: { money: 5, k: 0, orders: [[1, 4]] } },
    { name: 'All in reach from the start', in: { money: 20, k: 3, orders: [[8, 8], [1, 9], [3, 6], [15, 1], [4, 2], [16, 3]] } },
    { name: 'Just enough money', in: { money: 4, k: 2, orders: [[4, 3], [7, 5], [8, 50]] } },
    { name: 'k larger than the number of orders', in: { money: 0, k: 9, orders: [[0, 2], [2, 2], [4, 2]] } },
    { name: 'Each one opens the next', in: { money: 1, k: 4, orders: [[4, 1], [1, 1], [3, 1], [2, 1], [5, 1]] } },
    { name: 'An order without a gain', in: { money: 2, k: 2, orders: [[2, 0], [2, 0], [3, 8]] } },
    { name: 'Many come into reach at once', in: { money: 1, k: 3, orders: [[1, 9], [2, 4], [4, 6], [6, 8], [10, 5], [11, 20]] } },
    { name: 'All need the same', in: { money: 3, k: 4, orders: [[3, 6], [3, 3], [3, 8], [3, 4], [3, 9], [3, 2]] } },
    { name: 'Largest numbers', in: { money: 1000000, k: 1, orders: [[1000000, 10000], [0, 9999], [7, 0]] } },
  ],
  large: [1000, 20000],
  random(r, n) {
    if (n) return { money: r.int(0, 100), k: Math.max(1, n >> 1), orders: r.list(n, () => [r.int(0, Math.min(1000000, 40 * n)), r.int(0, 400)]) }
    const high = r.pick([6, 14])
    return { money: r.int(0, 4), k: r.int(0, 5), orders: r.list(r.int(0, 8), () => [r.int(0, high), r.int(0, 9)]) }
  },
  worst: (n) => ({ money: 0, k: n, orders: range(0, n).map((i) => [n - 1 - i, 1 + (i % 7)]) }),
  approaches: [{ code: { js: `
function mostMoney(money, k, orders) {
  const sorted = [...orders].sort((a, b) => a[0] - b[0]);     //@ sort
  const reach = [];       // gains, the largest on top
  let i = 0;
  for (let round = 0; round < k; round++) {
    while (i < sorted.length && sorted[i][0] <= money) {      //@ open
      add(reach, sorted[i++][1]);                   //@ open
    }
    if (reach.length === 0) break;                  //@ stop
    money += takeLargest(reach);                    //@ take
  }
  return money;                                     //@ end
}

function add(heap, x) {
  let i = heap.push(x) - 1;
  while (i > 0 && heap[i] > heap[(i - 1) >> 1]) {
    const up = (i - 1) >> 1;
    [heap[i], heap[up]] = [heap[up], heap[i]];
    i = up;
  }
}

function takeLargest(heap) {
  const top = heap[0], last = heap.pop();
  if (heap.length === 0) return top;
  heap[0] = last;
  let i = 0;
  while (true) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1] > heap[child]) child++;
    if (child >= heap.length || heap[child] <= heap[i]) return top;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
