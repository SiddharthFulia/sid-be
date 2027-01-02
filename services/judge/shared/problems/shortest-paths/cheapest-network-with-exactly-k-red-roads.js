// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[2, 3, 8, 1], [0, 1, 3, 1], [2, 5, 5, 0], [1, 3, 8, 1], [4, 5, 7, 1], [1, 2, 1, 0], [3, 5, 9, 0], [0, 2, 2, 1], [2, 4, 5, 0]]
function town(r, n, m, price, red) {
  const name = r.shuffle(range(0, n)), roads = range(1, n).map((v) => [name[r.int(0, v - 1)], name[v]])
  while (roads.length < m) { const a = r.int(0, n - 1); roads.push([a, (a + r.int(1, n - 1)) % n]) }
  return r.shuffle(roads.map(([a, b], i) => [a, b, price(i), red(i)]))
}
export default {
  level: 'very hard',
  sections: ['dp-advanced', 'greedy'],
  call: {
    name: 'cheapestWithRed',
    takes: {
      n: { type: 'int', label: 'Squares', min: 1, max: 20000, most: 7 },
      roads: { type: 'int[][]', label: 'Roads (squares, cost, 1 = red)', min: 0, max: 1000000, least: 0, upTo: 60000, most: 10 },
      k: { type: 'int', label: 'Red roads wanted', min: 0, max: 20000, most: 7 },
    },
    gives: 'long',
    valid({ n, roads }) {
      for (const road of roads) {
        if (road.length !== 4) return 'Each road needs two squares, a cost and 1 for red or 0 for blue, such as [0, 2, 15, 1].'
        if (road[0] >= n || road[1] >= n) return `There is no square ${Math.max(road[0], road[1])}. With ${n} squares the last one is ${n - 1}.`
        if (road[0] === road[1]) return `A road leads from square ${road[0]} to itself.`
        if (road[2] < 1) return 'Each road costs at least 1.'
        if (road[3] > 1) return 'The last number of a road is 1 for red or 0 for blue.'
      }
    },
  },
  examples: [
    { in: { n: 6, roads: FIRST, k: 3 }, out: 23, why: 'The cheapest network of all costs 21, but it has only two red roads, for 2 and 8. To get a third one, take the red 4-5 for 7 in place of the blue 2-5 for 5. That makes 2 + 8 + 7 + 1 + 5 = 23.' },
    { in: { n: 3, roads: [[0, 1, 4, 1], [1, 2, 6, 1], [1, 2, 9, 0]], k: 0 }, out: -1, why: 'Square 0 has one road only, and it is red.' },
    { in: { n: 4, roads: [[0, 1, 5, 0], [1, 0, 5, 1], [1, 2, 5, 0], [2, 1, 5, 1], [2, 3, 5, 0], [3, 2, 5, 1]], k: 2 }, out: 15, why: 'Everything costs the same. Two of the three pairs get the red road, whichever they are.' },
  ],
  hidden: [
    { name: 'One square', in: { n: 1, roads: [], k: 0 }, breaks: 'Going wrong without any road. Nothing has to be built, so the price is 0.' },
    { name: 'More paint than roads', in: { n: 3, roads: [[0, 1, 2, 1], [1, 2, 3, 1], [0, 2, 4, 1]], k: 3 }, breaks: 'Building a ring to use up the paint. Three squares need two roads, never three.', catches: ['Forgets to ask whether k is possible'] },
    { name: 'Red roads in a ring', in: { n: 5, roads: [[0, 1, 2, 1], [1, 2, 3, 1], [2, 0, 4, 1], [2, 3, 1, 0], [3, 4, 1, 0], [0, 4, 1, 0]], k: 3 }, breaks: 'Counting the red offers. There are three, but together they close a ring, so a network can have two at most.', catches: ['Forgets to ask whether k is possible'] },
    { name: 'Too much red needed', in: { n: 4, roads: [[0, 1, 3, 1], [2, 3, 5, 1], [1, 2, 4, 0], [1, 2, 2, 1]], k: 1 }, breaks: 'Returning a network with more red roads than allowed. 0 and 3 can be reached only on red.', catches: ['Forgets to ask whether k is possible'] },
    { name: 'The town falls apart', in: { n: 5, roads: [[0, 1, 6, 0], [1, 2, 4, 0], [1, 0, 5, 1], [2, 0, 1, 1], [3, 4, 2, 1]], k: 2 }, breaks: 'Adding up the roads of two separate parts. There are enough roads of each colour, but none leads from 2 to 3.' },
    { name: 'Red has to be made cheaper', in: { n: 4, roads: [[0, 1, 9, 1], [0, 1, 1, 0], [1, 2, 8, 1], [1, 2, 2, 0], [2, 3, 7, 1], [2, 3, 3, 0]], k: 2 }, breaks: 'Trying extra prices from 0 upwards only. Nobody would take a red road here, so red needs a discount. 7 + 8 + 1 = 16.', catches: ['Makes red dearer but never cheaper'] },
    { name: 'The cheap red ones are a trap', in: { n: 4, roads: [[0, 1, 1, 1], [1, 2, 2, 1], [0, 3, 30, 0], [2, 3, 4, 1], [0, 2, 3, 0], [1, 2, 3, 0]], k: 2 }, breaks: 'Taking the red roads for 1 and 2 first. Then only the blue road for 30 leads to square 3. With 1, 4 and the blue 3 it costs 8.', catches: ['Takes the k cheapest red roads first'] },
    { name: 'The count jumps over k', in: { n: 5, roads: [[0, 1, 6, 1], [1, 2, 6, 1], [2, 3, 6, 1], [3, 4, 6, 1], [0, 1, 4, 0], [1, 2, 4, 0], [2, 3, 4, 0], [3, 4, 4, 0]], k: 1 }, breaks: 'Looking for an extra price that gives exactly one red road. At −2 there are four, at −1 none. All swaps cost the same, so one red road costs 6 + 3 · 4 = 18.', catches: ['Waits for an extra price with exactly k red roads', 'Takes the extra off once for each red road found'] },
    { name: 'Two jumps', in: { n: 6, roads: [[0, 1, 3, 0], [0, 1, 8, 1], [1, 2, 3, 0], [1, 2, 8, 1], [2, 3, 5, 0], [2, 3, 5, 1], [3, 4, 9, 0], [3, 4, 2, 1], [4, 5, 9, 0], [5, 4, 2, 1]], k: 4 }, breaks: 'Taking the wrong side of a jump. Three red roads are there without any discount, the fourth and the fifth cost 5 more each.', catches: ['Lets blue go first at the same price', 'Waits for an extra price with exactly k red roads'] },
    { name: 'Largest paint order', in: { n: 2, roads: [[0, 1, 1, 1], [0, 1, 1000000, 0]], k: 20000 }, breaks: 'Halving for an extra price before asking whether `k` roads fit in at all.', catches: ['Forgets to ask whether k is possible'] },
    { name: 'Forty squares', size: 160, make: (r, m) => { const n = Math.min(40, Math.max(3, m >> 2)); return { n, roads: town(r, n, m, () => r.int(1, 12), (i) => i % 2), k: n >> 2 } }, breaks: 'Mixing up equal prices. With costs from 1 to 12 nearly every extra price has some.' },
    { name: 'Largest size, by chance', size: 60000, make: 'random', breaks: 'Swapping one road at a time. Each swap asks for all red roads and their rings.', catches: ['one-more'] },
    { name: 'Largest size, one price for all', size: 60000, make: (r, m) => { const n = Math.min(20000, Math.max(3, m >> 2)); return { n, roads: town(r, n, m, () => 1000, (i) => i % 2), k: n >> 1 } }, want: ({ n }) => (n - 1) * 1000, breaks: 'Waiting for the number of red roads to fit. At the extra price 0 it jumps by many thousands at once.', catches: ['one-more'] },
    { name: 'Largest size, all red', size: 60000, make: (r, m) => { const n = Math.min(20000, Math.max(3, m >> 2)); return { n, roads: [...range(1, n).map((v) => [v, v - 1, 1000000, 1]).reverse(), ...range(0, m - n + 1).map((i) => [i % (n - 1), n - 1, 1, 0])], k: n - 1 } }, want: ({ n }) => (n - 1) * 1000000, breaks: 'Adding up in 32 bits. The price is 14,999,000,000, and every cheap blue road has to be left aside.', catches: ['one-more'] },
    { name: 'Largest size, one long row', size: 60000, make: 'worst', want: ({ n, k }) => 5 * (n - 1) + k * (k - 1) + 5 * k, breaks: 'Asking a ring of thousands of squares for its dearest blue road, for each red road and each swap.', catches: ['one-more'] },
  ],
  random(r, n) {
    if (n) { const size = Math.min(20000, Math.max(3, Math.floor(n / 3))); return { n: size, roads: town(r, size, n, () => r.int(1, 1000000), (i) => i % 2), k: Math.floor(size / 3) } }
    const size = r.int(2, 5), most = r.pick([2, 5, 12]), alike = ([a, b], [x, y]) => a + b === x + y && a * b === x * y
    return { n: size, roads: r.list(r.int(size - 1, 9), (i) => { const a = i && i < size ? i : r.int(0, size - 1); return [a, (a + r.int(1, size - 1)) % size, r.int(1, most), r.int(0, 1)] }).filter((x, i, all) => all.slice(0, i).filter((y) => alike(x, y)).length < 2), k: r.int(0, size - 1) }
  },
  worst(m) {
    const n = Math.min(20000, Math.max(3, Math.floor(m / 3))), links = range(0, n - 1).reverse()
    return { n, roads: [...links.map((v) => [v, v + 1, 2 * v + 10, 1]), ...links.map((v) => [v, v + 1, 5, 0]), ...range(0, m - 2 * n + 2).map((i) => [i % (n - 2), n - 1, 1000000, 1])], k: n >> 1 }
  },
  approaches: [{ code: { js: `
// The roads of the list that close no ring
function grow(n, order) {
  const group = Array.from({ length: n }, (_, v) => v), chosen = [];
  const find = (v) => {
    while (group[v] !== v) v = group[v] = group[group[v]];
    return v;
  };
  for (const road of order) {
    const a = find(road[0]), b = find(road[1]);
    if (a === b) continue;
    group[a] = b;
    chosen.push(road);
  }
  return chosen;
}

function cheapestWithRed(n, roads, k) {
  roads = [...roads].sort((x, y) => x[2] - y[2]);
  const blue = grow(n, roads.filter((road) => road[3] === 0)); //@ split
  const red = grow(n, roads.filter((road) => road[3] === 1));  //@ split
  if (grow(n, blue.concat(red)).length < n - 1) return -1;     //@ apart
  if (k < n - 1 - blue.length || k > red.length) return -1;    //@ possible

  function plan(extra) {                             //@ plan
    const order = [];
    let s = 0;
    for (const road of red) { // red goes first at the same price
      while (s < blue.length && blue[s][2] < road[2] + extra) order.push(blue[s++]);
      order.push(road);
    }
    while (s < blue.length) order.push(blue[s++]);
    let total = 0, reds = 0;
    for (const road of grow(n, order)) {             //@ plan
      total += road[2] + road[3] * extra;            //@ plan
      reds += road[3];                               //@ plan
    }
    return [total, reds];
  }

  let high = roads.length ? roads[roads.length - 1][2] : 0, low = -high;         //@ range
  while (low < high) {
    const mid = low + Math.ceil((high - low) / 2);   //@ middle
    if (plan(mid)[1] >= k) low = mid;                //@ enough
    else high = mid - 1;                             //@ fewer
  }
  return plan(low)[0] - low * k;                     //@ end
}
` } }],
}
