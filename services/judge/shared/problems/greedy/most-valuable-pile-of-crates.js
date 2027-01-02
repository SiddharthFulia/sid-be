// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const bySum = (crates) => range(0, crates.length).sort((a, b) => crates[a][0] + crates[a][1] - crates[b][0] - crates[b][1])
function fromTheGround(crates) {
  const order = bySum(crates).reverse().map((i) => crates[i]), best = Array(10001).fill(-1)
  for (const [w, s, v] of order) {
    for (let r = w; r <= 10000; r++) if (best[r] >= 0) { const q = Math.min(s, r - w); if (best[r] + v > best[q]) best[q] = best[r] + v }
    if (v > best[s]) best[s] = v
  }
  return best.reduce((a, b) => Math.max(a, b))
}
export default {
  level: 'hard',
  sections: ['dp-grids', 'sorting'],
  call: {
    name: 'bestPile',
    takes: { crates: { type: 'int[][]', label: 'Crates: weight, carries, value', min: 0, max: 1000000000, least: 1, upTo: 1000, most: 6 } },
    gives: 'long',
    valid({ crates }) {
      const odd = crates.find((c) => c.length !== 3 || c[0] < 1 || c[0] > 10000 || c[1] > 10000 || c[2] < 1)
      if (odd) return `[${odd.join(', ')}] is no crate. Write a weight from 1 to 10,000, a load from 0 to 10,000 and a value of 1 or more.`
    },
  },
  examples: [
    { in: { crates: [[3, 5, 7], [2, 0, 6], [3, 4, 9], [1, 6, 6], [1, 2, 4]] }, out: 26, why: 'From the top down: the last crate, then the third, the fourth and the first. The weight above them is 0, 1, 4 and 5, and that is just what the first one carries. The values are 4 + 9 + 6 + 7.' },
    { in: { crates: [[4, 2, 5], [6, 3, 8]] }, out: 8, why: 'Neither of the two carries the other one. So only the better one goes on the lorry.' },
    { in: { crates: [[9, 3, 2], [2, 5, 2]] }, out: 4, why: 'The crate that carries less lies below. The other way round it would need to carry 9.' },
  ],
  hidden: [
    { name: 'A single crate', in: { crates: [[10000, 0, 1]] }, breaks: 'A row that is too short, or a crate that carries nothing and is thrown away. On its own it has nothing to carry.' },
    { name: 'It carries just that much', in: { crates: [[4, 0, 5], [6, 4, 7]] }, breaks: 'Counting the weight of the crate itself as part of the load, or asking for less than it carries. 4 kilos on a crate for 4 kilos hold.', catches: ['Counts the crate itself as a load'] },
    { name: 'A weak one below', in: { crates: [[20, 6, 3], [5, 9, 4], [1, 2, 1]] }, breaks: 'Putting the strongest crate at the bottom. The one that carries 9 has to lie above the heavy one, which carries only 6.', catches: ['The strongest crate at the bottom'] },
    { name: 'A light one below', in: { crates: [[2, 9, 3], [5, 1, 4], [1, 3, 2]] }, breaks: 'Putting the heaviest crate at the bottom. The one of 5 kilos carries almost nothing, and the one of 2 kilos carries it.', catches: ['The heaviest crate at the bottom'] },
    { name: 'The dearest crate alone', in: { crates: [[8, 0, 10], [2, 3, 6], [3, 2, 6]] }, breaks: 'Taking the most valuable crate first. It carries nothing and nothing carries it, and the two others are worth 12 together.', catches: ['Takes the most valuable crates first'] },
    { name: 'One that carries a lot', in: { crates: [[1, 50, 5]] }, breaks: 'Filling the row of weights upwards. Then the crate finds itself in the cells on the left and is put on itself 51 times.', catches: ['Puts a crate on itself'] },
    { name: 'As heavy and as strong as allowed', in: { crates: [[10000, 10000, 5], [10000, 10000, 7], [10000, 10000, 6]] }, breaks: 'A row that ends at the largest load. With the crate itself a pile can weigh 20,000, and two of these three hold.' },
    { name: 'Three of the same kind', in: { crates: [[3, 3, 4], [3, 3, 4], [3, 3, 4]] }, breaks: 'Looking only at the crate directly above. The lowest of three would have 6 kilos on it and not 3.', catches: ['Looks only at the crate right above'] },
    { name: 'The last crate is a poor one', in: { crates: [[8, 1, 1], [5, 3, 9]] }, breaks: 'Returning the cell of the largest weight. The best pile is only 5 kilos, and the cell for 9 belongs to the poor crate.', catches: ['Reads only the last cell'] },
    { name: 'All sums are equal', in: { crates: [[2, 5, 4], [5, 2, 7], [3, 4, 5], [6, 1, 8]] }, breaks: 'An order that only holds when all sums differ. Here any order is as good as another one, and only the weight decides.' },
    { name: 'Forty crates', size: 40, make: (r, n) => ({ crates: range(0, n).map(() => [r.int(1, 40), r.int(0, 120), r.int(1, 60)]) }), want: ({ crates }) => fromTheGround(crates), breaks: 'Trying all piles. Already with 40 crates there are more of them than a computer can go through.', catches: ['try-every-pile', 'The strongest crate at the bottom', 'The heaviest crate at the bottom', 'Counts the crate itself as a load'] },
    { name: 'Largest size, by chance', size: 1000, make: 'random', want: ({ crates }) => fromTheGround(crates), breaks: 'Whatever needs a step for each pile. Weights, loads and values go over the whole range here.', catches: ['try-every-pile'] },
    { name: 'Largest size, light and strong', size: 1000, make: (r, n) => ({ crates: range(0, n).map(() => [r.int(1, 60), r.int(9000, 10000), r.int(1, 1000)]) }), want: ({ crates }) => fromTheGround(crates), breaks: 'Going through the piles again. Hundreds of crates fit on each other, and every cell of the row is used.', catches: ['try-every-pile'] },
    { name: 'Largest size, all on one pile', size: 1000, make: (r, n) => ({ crates: range(0, n).map(() => [r.int(1, 10), 10000, 1000000000]) }), want: ({ crates }) => crates.length * 1000000000, breaks: 'Sums in 32 bits. All crates fit, and together they are worth 10 to the power of 12.', catches: ['try-every-pile'] },
  ],
  random(r, n = r.int(1, 6)) {
    if (n > 6) return { crates: range(0, n).map(() => [r.int(1, 10000), r.int(0, 10000), r.int(1, 1000000000)]) }
    return { crates: range(0, n).map(() => [r.int(1, 6), r.int(0, 9), r.int(1, 9)]) }
  },
  worst: (n) => ({ crates: range(0, n).map((i) => [1, 10000, 1 + (i % 7)]) }),
  approaches: [{ code: { js: `
function bestPile(crates) {
  const order = [...crates].sort((a, b) => a[0] + a[1] - b[0] - b[1]);   //@ sort
  const last = order[order.length - 1];
  const best = Array(last[0] + last[1] + 1).fill(0);   //@ sort
  for (const [weight, carries, value] of order) {
    for (let load = carries; load >= 0; load--) {      //@ put
      const sum = best[load] + value;                  //@ put
      if (sum > best[load + weight]) best[load + weight] = sum;   //@ put
    }
  }
  return best.reduce((a, b) => Math.max(a, b));        //@ end
}
` } }],
}
