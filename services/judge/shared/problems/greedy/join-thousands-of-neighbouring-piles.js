// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function anyTwoInOrder(piles) {
  const a = [...piles].sort((x, y) => x - y), b = []
  let i = 0, j = 0, fuel = 0
  const least = () => (i < a.length && (j >= b.length || a[i] <= b[j]) ? a[i++] : b[j++])
  for (let k = 1; k < a.length; k++) { const x = least() + least(); b.push(x); fuel += x }
  return fuel
}
export default {
  level: 'very hard',
  sections: ['binary-trees', 'linked-lists'],
  call: {
    name: 'leastFuel',
    takes: { piles: { type: 'int[]', label: 'Tons in each pile', min: 1, max: 1000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { piles: [9, 5, 8, 10, 3, 7, 11] }, out: 148, why: 'On the left 9 + 5 = 14, 8 + 10 = 18 and 14 + 18 = 32. On the right 3 + 7 = 10 and 10 + 11 = 21. At last 32 + 21 = 53. Together 14 + 18 + 32 + 10 + 21 + 53.' },
    { in: { piles: [4, 6, 1] }, out: 18, why: '6 + 1 = 7, then 4 + 7 = 11. The two lightest piles, 4 and 1, are no neighbours.' },
    { in: { piles: [8] }, out: 0, why: 'There is nothing to join.' },
  ],
  hidden: [
    { name: 'The lightest two are far apart', in: { piles: [2, 9, 1, 7] }, breaks: 'Joining the two lightest piles wherever they stand. 2 and 1 have a pile of 9 tons between them.', catches: ['Joins the two lightest piles anywhere'] },
    { name: 'A cheap start that costs later', in: { piles: [6, 6, 5, 6] }, breaks: 'Joining the two neighbours that weigh the least. 6 + 5 in the middle leaves two lonely piles, and each of them is joined with a heavy one.', catches: ['Always the two lightest neighbours'] },
    { name: 'Not in the middle', in: { piles: [7, 3, 3, 5] }, breaks: 'Cutting the row where both sides weigh nearly the same. 10 and 8 look fair, but 7 alone against 11 takes less fuel.', catches: ['Cuts where both sides weigh about the same'] },
    { name: 'It has to hop further', in: { piles: [4, 6, 3, 4] }, breaks: 'Carrying the new pile over one neighbour only. 3 + 4 = 7 has to pass the 6 and the 4 as well.', catches: ['Carries the new pile one place only'] },
    { name: 'Carried, and something changes there', in: { piles: [4, 7, 3, 4] }, breaks: 'Carrying the pile and going on at the end of the row. Where it lands, 4 and 7 stand before it, and now these two are due.', catches: ['Leaves the new pile where it is', 'Does not look at the place where it lands'] },
    { name: 'All of the same weight', in: { piles: [5, 5, 5, 5, 5, 5, 5] }, breaks: 'A comparison that never ends with equal weights, or an uneven tree. Three of the seven are moved one time less than the others at most.' },
    { name: 'From light to heavy', in: { piles: [1, 2, 4, 9, 11, 30] }, breaks: 'A table that begins at the wrong end. Here the piles are joined one after the other, and the first is moved five times.' },
    { name: 'A light one between heavy ones', in: { piles: [1000000, 1, 1000000, 1, 1000000, 1, 1000000] }, breaks: 'A rule that only compares neighbours. Each light pile has two heavy ones beside it, and all heavy ones weigh the same.' },
    { name: 'A hundred piles', size: 100, make: (r, n) => ({ piles: r.ints(n, 1, 60) }), breaks: 'Whatever is right only for short rows. The table, the row and the heap have to agree here.', catches: ['Always the two lightest neighbours', 'Joins the two lightest piles anywhere', 'Leaves the new pile where it is', 'Carries the new pile one place only'] },
    { name: 'Largest size, a few heavy ones between', size: 100000, make: (r, n) => ({ piles: range(0, n).map(() => (r.chance(0.02) ? r.int(500000, 1000000) : r.int(1, 2000))) }), breaks: 'A table with a cell for every stretch of the row. It would need 5 billion cells.', catches: ['every-stretch'] },
    { name: 'Largest size, slowly falling', size: 100000, make: (r, n) => ({ piles: range(0, n).map((i) => 1000000 - Math.floor((i * 499999) / n)) }), want: ({ piles }) => anyTwoInOrder(piles), breaks: 'Carrying each new pile step by step. All weigh between 500,000 and a million, so each new one passes the whole row.', catches: ['every-stretch', 'join-and-carry'] },
    { name: 'Largest size, all equal and heavy', size: 100000, make: (r, n) => ({ piles: Array(n).fill(1000000) }), want: ({ piles }) => { const n = piles.length, k = Math.floor(Math.log2(n)); return 1000000 * (n * k + 2 * (n - 2 ** k)) }, breaks: 'Sums in 32 bits. The fuel is more than 1,600 billion litres.', catches: ['every-stretch'] },
    { name: 'Largest size, slowly rising', size: 100000, make: (r, n) => ({ piles: range(0, n).map((i) => 1 + Math.floor((i * 999999) / n)) }), want: ({ piles }) => anyTwoInOrder(piles), breaks: 'Waiting for the end of the row before anything is joined, or a search that begins at the left each time.', catches: ['every-stretch'], near: ['join-and-carry'] },
  ],
  random(r, n = r.int(1, 8)) { return { piles: r.ints(n, 1, n > 8 ? 1000000 : r.pick([9, 30])) } },
  worst: (n) => ({ piles: range(0, n).map((i) => 1000000 - Math.floor((i * 499999) / n)) }),
  approaches: [{ code: { js: `
function leastFuel(piles) {
  const n = piles.length, heap = [];                   //@ begin
  const weights = new Float64Array(2 * n + 2), lights = new Float64Array(2 * n + 2);   //@ begin
  let fuel = 0, age = 0, weight = piles[0], light = 0;   //@ begin
  for (let i = 1; i <= n; i++) {
    const pile = i < n ? piles[i] : Infinity;
    while (true) {
      const top = heap.length > 0 ? heap[0] : -1;
      let joined, other = 0, stays = false;
      if (light > 0) {
        if (light > pile) break;
        joined = light + weight;                       //@ light
      } else if (top >= 0 && lights[top] > 0 && lights[top] <= weight) {
        take(heap, weights);
        joined = weights[top] + lights[top];           //@ due
        stays = true;                                  //@ due
      } else if (top >= 0 && weights[top] <= pile) {
        take(heap, weights);
        joined = weights[top] + weight;                //@ join
        other = lights[top];                           //@ join
      } else {
        break;
      }
      fuel += joined;                                  //@ put
      weights[++age] = joined;                         //@ put
      add(heap, weights, age);                         //@ put
      if (stays) continue;
      if (other > 0) {
        weight = other;
        light = 0;
      } else {
        const last = take(heap, weights);
        weight = weights[last];
        light = lights[last];
      }
    }
    if (light === 0 && pile >= weight) {
      light = weight;                                  //@ pair
    } else {
      weights[++age] = weight;                         //@ behind
      lights[age] = light;                             //@ behind
      add(heap, weights, age);                         //@ behind
      light = 0;
    }
    weight = pile;
  }
  return fuel;                                         //@ end
}

function add(heap, weights, id) {
  let i = heap.length;
  heap.push(id);
  while (i > 0) {
    const up = (i - 1) >> 1, b = heap[up];
    if (weights[b] < weights[id]) break;
    heap[i] = b;
    i = up;
  }
  heap[i] = id;
}

function take(heap, weights) {
  const top = heap[0], last = heap.pop(), n = heap.length;
  if (n === 0) return top;
  let i = 0;
  while (2 * i + 1 < n) {
    let kid = 2 * i + 1;
    const a = weights[heap[kid]], b = kid + 1 < n ? weights[heap[kid + 1]] : Infinity;
    if (b < a || (b === a && heap[kid + 1] > heap[kid])) kid++;
    const id = heap[kid], low = weights[last];
    if (weights[id] > low || (weights[id] === low && id < last)) break;
    heap[i] = id;
    i = kid;
  }
  heap[i] = last;
  return top;
}
` } }],
}
