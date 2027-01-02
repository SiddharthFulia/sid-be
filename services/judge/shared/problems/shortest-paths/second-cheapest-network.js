// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[2, 3, 3], [1, 2, 6], [4, 2, 10], [0, 1, 2], [2, 0, 6], [3, 4, 5], [0, 4, 12]]
function farms(r, m, { row = false, chain, other, size = m >> 1 }) {
  const n = Math.min(30000, Math.max(3, size)), name = r.shuffle(range(0, n)), cables = range(1, n).map((v) => [name[row ? v - 1 : r.int(0, v - 1)], name[v], chain(v)])
  while (cables.length < m) { const a = r.int(0, n - 1); cables.push([a, (a + r.int(1, n - 1)) % n, other(cables.length)]) }
  return { n, cables: r.shuffle(cables) }
}
export default {
  level: 'hard',
  sections: ['tree-techniques', 'advanced-graphs'],
  call: {
    name: 'secondCheapest',
    takes: {
      n: { type: 'int', label: 'Farms', min: 1, max: 30000, most: 7 },
      cables: { type: 'int[][]', label: 'Cables (two farms, cost)', min: 0, max: 1000000000, least: 0, upTo: 60000, most: 8 },
    },
    gives: 'long',
    valid({ n, cables }) {
      for (const cable of cables) {
        if (cable.length !== 3) return 'Each cable needs two farms and a cost, such as [0, 2, 15].'
        if (cable[0] >= n || cable[1] >= n) return `There is no farm ${Math.max(cable[0], cable[1])}. With ${n} farms the last one is ${n - 1}.`
        if (cable[0] === cable[1]) return `A cable leads from farm ${cable[0]} to itself.`
        if (cable[2] < 1) return 'Each cable costs at least 1.'
      }
    },
  },
  examples: [
    { in: { n: 5, cables: FIRST }, out: 20, why: 'The cheapest plan costs 2 + 3 + 5 + 6 = 16. Lay the cable 0-2 for 6 and leave out 0-1 for 2: that makes 20. Leaving out 1-2 for it would change nothing, because both cost 6.' },
    { in: { n: 2, cables: [[0, 1, 4], [1, 0, 4], [0, 1, 9]] }, out: 9, why: 'There are three plans with one cable each. Two of them cost 4, so the next price is 9.' },
    { in: { n: 3, cables: [[0, 1, 7], [1, 2, 7], [2, 0, 7]] }, out: -1, why: 'Each plan leaves out one of the three cables, and each costs 14. There is no second price.' },
  ],
  hidden: [
    { name: 'One farm', in: { n: 1, cables: [] }, breaks: 'Returning 0. The only plan has no cable and costs 0, and there is no other one.', catches: ['Gives back the cheapest price again'] },
    { name: 'One farm stays alone', in: { n: 4, cables: [[0, 1, 2], [1, 2, 3], [2, 0, 6]] }, breaks: 'Returning 9 for a plan that leaves farm 3 in the dark.', catches: ['Forgets to ask whether all are connected'] },
    { name: 'Just enough cables', in: { n: 4, cables: [[3, 1, 8], [0, 1, 5], [1, 2, 8]] }, breaks: 'Going wrong when nothing is left over. There is a single plan, so no second price exists.', catches: ['Gives back the cheapest price again'] },
    { name: 'The same price twice', in: { n: 3, cables: [[0, 1, 5], [1, 2, 8], [0, 2, 8]] }, breaks: 'Taking another plan for a dearer one. Two plans cost 13, the next one 16.', catches: ['Accepts a plan with the same price', 'Looks only at the dearest cable of the ring'] },
    { name: 'The 4 before the 3', in: { n: 5, cables: [[0, 1, 5], [1, 2, 4], [2, 3, 5], [3, 4, 3], [4, 0, 5]] }, breaks: 'Joining two jumps whose highest price is 5 each, and keeping the next price of the wrong one. The ring holds 5, 4, 5, 3, and the 4 has to go: 18.', catches: ['Looks only at the dearest cable of the ring'] },
    { name: 'Twins everywhere', in: { n: 4, cables: [[0, 1, 3], [1, 0, 3], [1, 2, 5], [2, 1, 5], [3, 2, 4], [2, 3, 4], [3, 0, 9]] }, breaks: 'Searching anew without one cable. Each of them has a twin, so the price is always 12. Only 0-3 raises it, to 16.', catches: ['Leaves out one cable and builds anew'] },
    { name: 'The 3 before the 4', in: { n: 5, cables: [[0, 1, 5], [1, 2, 3], [2, 3, 5], [3, 4, 4], [4, 0, 5]] }, breaks: 'The same the other way round: 5, 3, 5, 4. Now the better second price lies in the other jump, and the answer is 18 again.', catches: ['Looks only at the dearest cable of the ring'] },
    { name: 'Two valleys', in: { n: 5, cables: [[0, 1, 4], [1, 2, 5], [2, 0, 8], [3, 4, 1], [3, 4, 6]] }, breaks: 'Counting swaps inside two separate groups. No plan connects all five farms.', catches: ['Forgets to ask whether all are connected'] },
    { name: 'The cheap one is no help', in: { n: 5, cables: [[0, 1, 1], [1, 2, 1], [0, 2, 6], [2, 3, 5], [3, 4, 5], [2, 4, 7]] }, breaks: 'Laying the cheapest cable left over. 0-2 costs 6, but it can replace only a cable for 1. With 2-4 for 7 the price rises by 2.', catches: ['Swaps the dearest for the cheapest left over'] },
    { name: 'The ring hangs in the middle', in: { n: 6, cables: [[0, 1, 9], [1, 2, 4], [2, 1, 4], [1, 3, 2], [3, 4, 3], [2, 5, 1], [5, 4, 6]] }, breaks: 'Searching the way up to farm 0. The ring turns back at farm 1, and the 9 above it is not part of it. The 4 on the ring has a twin.', catches: ['Leaves out one cable and builds anew'] },
    { name: 'Two hundred farms', size: 400, make: (r, m) => farms(r, m, { row: true, chain: () => r.int(8, 9), other: () => 9 }), breaks: 'Counting a swap between equal prices. Each cable left over costs 9, and so does the dearest one of nearly every ring.', catches: ['Accepts a plan with the same price'] },
    { name: 'Largest size, by chance', size: 60000, make: 'random', breaks: 'Looking at all 60,000 cables for each of the 29,999 that are chosen.', catches: ['halves'] },
    { name: 'Largest size, one long row', size: 60000, make: (r, m) => farms(r, m, { row: true, chain: (v) => (v === 2 ? 1 : 999999999), other: () => 1000000000 }), want: ({ n }) => (n - 2) * 999999999 + 2, breaks: 'Adding up in 32 bits. The row costs nearly 30,000 billion, and every ring goes through thousands of farms.', catches: ['halves'] },
    { name: 'Largest size, one cable on no ring', size: 60000, make: (r, m) => { const n = Math.min(30000, Math.max(12, m >> 1)); return { n, cables: [...range(1, n).map((v) => [v - 1, v, v === 1 ? 999 : v === n - 3 ? 5 : 1000]), ...range(0, m - n + 1).map(() => [n - 1, r.int(1, n - 10), 1000])] } }, want: ({ n }) => (n - 1) * 1000 - 1, breaks: 'A table with too few rows. The lift then stops below the top, and the walk takes in 0-1 for 999, which lies on no ring. The 5 has to go, and that raises the price by 995.', catches: ['halves'] },
    { name: 'Largest size, every price the same', size: 60000, make: (r, m) => farms(r, m, { chain: () => 1, other: () => 1 }), want: () => -1, breaks: 'Returning the cheapest price although no plan costs more. There are countless plans, and all cost 29,999.', catches: ['halves'] },
  ],
  random(r, n) {
    if (n) return farms(r, n, { chain: () => r.int(1, 1000000000), other: () => r.int(1, 1000000000) })
    const size = r.int(2, 5), most = r.pick([2, 3, 9]), alike = ([a, b], [x, y]) => a + b === x + y && a * b === x * y
    return { n: size, cables: r.list(r.int(size - 1, 8), (i) => { const a = i && i < size ? i : r.int(0, size - 1); return [a, (a + r.int(1, size - 1)) % size, r.int(1, most)] }).filter((x, i, all) => all.slice(0, i).filter((y) => alike(x, y)).length < 2) }
  },
  worst: (m) => { const n = Math.max(2, m >> 1); return { n, cables: [...range(1, n).map((v) => [v - 1, v, 1 + (v % 50)]), ...range(0, m - n + 1).map((i) => [i % (n - 1), n - 1, 100 + (i % 7)])] } },
  approaches: [{ code: { js: `
function secondCheapest(n, cables) {
  const group = Array.from({ length: n }, (_, v) => v);
  const find = (v) => {
    while (group[v] !== v) v = group[v] = group[group[v]];
    return v;
  };

  const near = Array.from({ length: n }, () => []), left = [];
  let total = 0, chosen = 0;
  for (const [a, b, cost] of [...cables].sort((x, y) => x[2] - y[2])) {          //@ plan
    const one = find(a), two = find(b);              //@ plan
    if (one === two) {
      left.push([a, b, cost]);
      continue;
    }
    group[one] = two;                                //@ plan
    near[a].push([b, cost]);                         //@ plan
    near[b].push([a, cost]);                         //@ plan
    total += cost;                                   //@ plan
    chosen++;
  }
  if (chosen < n - 1) return -1;                     //@ apart

  const fill = (x) => Array(n).fill(x);
  const up = [fill(0)], most = [fill(-1)], less = [fill(-1)], depth = fill(-1);
  const order = [0];
  depth[0] = 0;
  for (const v of order) {                           //@ hang
    for (const [w, cost] of near[v]) {               //@ hang
      if (depth[w] >= 0) continue;                   //@ hang
      depth[w] = depth[v] + 1;
      up[0][w] = v;                                  //@ hang
      most[0][w] = cost;                             //@ hang
      order.push(w);
    }
  }
  for (let k = 1; 1 << k < n; k++) {                // jumps of 2, 4, 8 and so on
    const far = up[k - 1], high = most[k - 1], low = less[k - 1];
    up.push(fill(0));
    most.push(fill(-1));
    less.push(fill(-1));
    for (let v = 0; v < n; v++) {                    //@ double
      const mid = far[v], a = high[v], b = high[mid];          //@ double
      up[k][v] = far[mid];                           //@ double
      most[k][v] = Math.max(a, b);                   //@ double
      less[k][v] = Math.max(low[v], low[mid], a === b ? -1 : Math.min(a, b));    //@ double
    }
  }

  let more = Infinity;
  for (let [a, b, cost] of left) {                   //@ ring
    const jump = (v, k) => {
      const price = most[k][v] < cost ? most[k][v] : less[k][v];       //@ ring
      if (price >= 0 && cost - price < more) {       //@ ring
        more = cost - price;                         //@ rise
      }
      return up[k][v];                               //@ ring
    };
    if (depth[a] < depth[b]) [a, b] = [b, a];
    for (let k = up.length - 1; k >= 0; k--) {       //@ ring
      if (depth[a] - depth[b] >= 1 << k) a = jump(a, k);       //@ ring
    }
    if (a === b) continue;
    for (let k = up.length - 1; k >= 0; k--) {
      if (up[k][a] === up[k][b]) continue;
      a = jump(a, k);
      b = jump(b, k);
    }
    jump(a, 0);
    jump(b, 0);
  }
  return more < Infinity ? total + more : -1;        //@ end
}
` } }],
}
