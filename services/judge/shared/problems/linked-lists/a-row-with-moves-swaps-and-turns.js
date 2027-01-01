// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const TURN = [1, 0, 0]
export default {
  level: 'hard',
  sections: ['design'],
  call: {
    name: 'rowAfterOrders',
    takes: {
      n: { type: 'int', label: 'Number of dancers', min: 1, max: 100000, most: 8 },
      orders: { type: 'int[][]', label: 'Orders (kind, x, y)', min: 0, max: 100000, least: 0, upTo: 100000, most: 10 },
    },
    gives: 'int[]',
    valid({ n, orders }) {
      for (const order of orders) {
        if (order.length !== 3) return 'Every order has three numbers: the kind, x and y.'
        const [kind, x, y] = order
        if (kind < 1 || kind > 4) return 'There are only the kinds 1, 2, 3 and 4.'
        if (kind === 1 ? x || y : x < 1 || y < 1 || x > n || y > n || x === y) return kind === 1 ? 'A turn is written 1, 0, 0.' : 'Kinds 2, 3 and 4 need two different dancers of the row.'
      }
    },
  },
  examples: [
    { in: { n: 5, orders: [[4, 5, 2], [1, 0, 0], [3, 4, 3], [2, 2, 5]] }, out: [3, 4, 5, 2, 1], why: '5 goes left of 2: 1, 5, 2, 3, 4. Turned round: 4, 3, 2, 5, 1. Then 4 goes right of 3, which gives 3, 4, 2, 5, 1. At last 2 and 5 change places.' },
    { in: { n: 4, orders: [[2, 1, 4], [3, 2, 3]] }, out: [4, 3, 2, 1], why: 'The two ends change places: 4, 2, 3, 1. Then 2 goes right of 3.' },
    { in: { n: 3, orders: [[3, 2, 1]] }, out: [1, 2, 3], why: 'Dancer 2 stands right of 1 already, so nothing changes.' },
  ],
  hidden: [
    { name: 'One dancer', in: { n: 1, orders: [[1, 0, 0]] }, breaks: 'Code that expects two different ends. The only dancer is the first and the last one, before the turn and after it.' },
    { name: 'No order at all', in: { n: 4, orders: [] }, breaks: 'Code that builds the row only while it works through the orders. Nothing happens, so the dancers stand as at the start.' },
    { name: 'Two neighbours change places', in: { n: 4, orders: [[2, 2, 3]] }, breaks: 'Setting four arrows as if the dancers stood apart. Dancer 3 is the right neighbour of 2, and it ends up as its own neighbour.', catches: ['Swaps neighbours as if they stood apart'] },
    { name: 'The same two, named the other way', in: { n: 4, orders: [[2, 3, 2]] }, breaks: 'Handling neighbours only when the first one named stands left. Here the right one comes first in the order.', catches: ['Swaps neighbours as if they stood apart'] },
    { name: 'Left of a dancer after a turn', in: { n: 4, orders: [[1, 0, 0], [4, 1, 4]] }, breaks: 'Remembering the turn but not swapping left and right. The row reads 4, 3, 2, 1, and the 1 has to go to the very front.', catches: ['Forgets that left and right change sides'] },
    { name: 'It stands there already', in: { n: 3, orders: [[4, 1, 2], [3, 3, 2]] }, breaks: 'Looking up the place of `y` first and taking `x` out afterwards. Everything behind `x` has moved up by one then.', catches: ['Looks for the place before the dancer is taken out'] },
    { name: 'From one end to the other', in: { n: 5, orders: [[4, 5, 1], [3, 1, 4], [2, 5, 1]] }, breaks: 'Dancers without a neighbour on one side. The last one goes to the front, the next one to the back, and then the two ends change places.', catches: ['Leaves the old arrows to the dancer that moved'] },
    { name: 'Turned at the very end', in: { n: 4, orders: [[2, 1, 2], [1, 0, 0]] }, breaks: 'Following the arrows from the old first dancer. The row is turned, so it has to be read from the other end: 4, 3, 1, 2.', catches: ['Reads a turned row from the old side'] },
    { name: 'Largest size, turned all the time', size: 100000, make: (r, m, n = m - (m % 4)) => ({ n, orders: range(0, n).map((i) => (i % 2 ? [i % 4 === 1 ? 3 : 4, (i + 1) / 2, n] : TURN)) }), want: ({ n }) => [...range(n / 2 + 1, n), ...range(1, n / 2 + 1), n], breaks: 'Really turning the row, or setting all arrows anew: 50,000 turns of 100,000 dancers are 5 billion steps.', catches: ['array', 'Forgets that left and right change sides'] },
    { name: 'Largest size, from the front to the back', size: 100000, make: 'worst', want: ({ n }) => range(1, n + 1), breaks: 'Searching for a dancer from the front and moving the rest up. Each order takes the first dancer and puts it beside the last one.', catches: ['array'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'An array: two searches and up to 100,000 dancers to shift for each order. And many swaps meet two dancers that still stand side by side.', catches: ['array', 'Swaps neighbours as if they stood apart', 'Forgets that left and right change sides'] },
  ],
  random(r, n = r.int(1, 8)) {
    const order = () => {
      const kind = r.int(1, 4), x = r.int(1, n), y = r.chance(0.3) ? x + r.pick([-1, 1]) : r.int(1, n)
      return kind === 1 || x === y || y < 1 || y > n ? TURN : [kind, x, y]
    }
    return { n, orders: r.list(n > 8 ? n : r.int(0, 6), order) }
  },
  worst: (n) => ({ n, orders: [...range(1, n).map((x) => [4, x, n]), ...(n > 1 ? [[3, n, n - 1]] : [])] }),
  approaches: [{ code: { js: `
function rowAfterOrders(n, orders) {
  const before = Array.from({ length: n + 2 }, (_, i) => i - 1);    //@ begin
  const after = Array.from({ length: n + 2 }, (_, i) => i + 1);     //@ begin
  let turned = false;                                               //@ begin
  const take = (x) => {
    after[before[x]] = after[x];
    before[after[x]] = before[x];
  };
  const put = (x, left) => {
    const right = after[left];
    before[x] = left;
    after[x] = right;
    after[left] = before[right] = x;
  };
  for (const [kind, x, y] of orders) {
    if (kind === 1) {
      turned = !turned;                                             //@ turn
      continue;
    }
    let left;
    if (kind === 2) {
      left = before[y] !== x ? before[y] : y;                       //@ swap
      take(y);                                                      //@ swap
      put(y, x);                                                    //@ swap
      take(x);                                                      //@ swap
    } else {
      take(x);                                                      //@ side
      left = (kind === 4) !== turned ? before[y] : y;               //@ side
    }
    put(x, left);                                                   //@ put
  }
  const row = [];                                                   //@ read
  let at = turned ? before[n + 1] : after[0];                       //@ read
  while (at >= 1 && at <= n) {                                      //@ read
    row.push(at);                                                   //@ read
    at = turned ? before[at] : after[at];                           //@ read
  }
  return row;                                                       //@ read
}
` } }],
}
