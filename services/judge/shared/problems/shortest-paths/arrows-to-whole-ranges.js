// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function anyOffers(r, n, count, most, wide = n) {
  return r.list(count, () => { const a = r.int(0, n - 1), b = Math.min(n - 1, a + r.int(0, wide - 1)); return [r.int(0, n - 1), a, b, r.int(1, most)] })
}
const half = (m) => Math.max(1, Math.floor(m / 2))
export default {
  level: 'very hard',
  sections: ['range-queries', 'graph-search'],
  call: {
    name: 'cheapestRides',
    takes: {
      n: { type: 'int', label: 'Landing stages', min: 1, max: 40000, most: 8 },
      start: { type: 'int', label: 'You start at', min: 0, max: 39999, most: 7 },
      outward: { type: 'int[][]', label: 'From one to a stretch', min: 0, max: 1000000000, least: 0, upTo: 20000, most: 4 },
      inward: { type: 'int[][]', label: 'From a stretch to one', min: 0, max: 1000000000, least: 0, upTo: 20000, most: 4 },
    },
    gives: 'long[]',
    valid({ n, start, outward, inward }) {
      if (start >= n) return `There is no stage ${start}. With ${n} stages the last one is ${n - 1}.`
      for (const ticket of [...outward, ...inward]) {
        if (ticket.length !== 4) return 'Each ticket needs a stage, the two ends of the stretch and a price, such as [2, 0, 4, 15].'
        const [v, left, right, price] = ticket
        if (v >= n || right >= n) return `There is no stage ${Math.max(v, right)}. With ${n} stages the last one is ${n - 1}.`
        if (left > right) return `The stretch from ${left} to ${right} runs backwards. Name its lower end first.`
        if (price < 1) return 'Each ticket costs at least 1.'
      }
    },
  },
  examples: [
    { in: { n: 8, start: 3, outward: [[3, 4, 7, 9], [5, 0, 2, 1]], inward: [[5, 2, 6, 2], [7, 0, 1, 3]] }, out: [3, 3, 3, 0, 9, 2, 9, 6], why: 'Stage 3 lies in the stretch from 2 to 6, so stage 5 costs 2. From there 0, 1 and 2 cost 1 more. From 0 or 1 you reach stage 7 for 3 more, 6 in all. The ticket for 9 is the best one only for 4 and 6.' },
    { in: { n: 5, start: 1, outward: [[1, 0, 1, 9]], inward: [[3, 0, 3, 2], [2, 4, 4, 1]] }, out: [9, 0, -1, 2, -1], why: 'Stage 2 can only be reached from stage 4, and no ticket leads to 4.' },
    { in: { n: 4, start: 0, outward: [[0, 1, 3, 6]], inward: [[2, 0, 1, 4], [3, 2, 2, 1]] }, out: [0, 6, 4, 5], why: 'The ticket for 6 leads to 1, 2 and 3. But stage 2 is cheaper for 4, and from there stage 3 costs 1 more.' },
  ],
  hidden: [
    { name: 'A single stage', in: { n: 1, start: 0, outward: [], inward: [] }, breaks: 'Building a tree for one stage. The answer is a list with one 0.' },
    { name: 'A ticket to the own stretch', in: { n: 3, start: 1, outward: [[1, 0, 2, 5]], inward: [[1, 0, 2, 4]] }, breaks: 'Paying for the start. You are there already, although two tickets lead back to it.' },
    { name: 'The last stage of the stretch', in: { n: 6, start: 0, outward: [[0, 2, 4, 3]], inward: [[5, 1, 4, 2]] }, breaks: 'Leaving out the right end. Stage 4 belongs to both stretches.', catches: ['Leaves out the right end'] },
    { name: 'The middle of the stretch', in: { n: 7, start: 6, outward: [[6, 1, 5, 2]], inward: [[0, 2, 4, 1]] }, breaks: 'Looking at the two ends only. The stages 2, 3 and 4 in the middle can be reached and used as well.', catches: ['Uses the ends of a stretch only'] },
    { name: 'No way back', in: { n: 4, start: 2, outward: [[0, 1, 2, 1]], inward: [[3, 0, 1, 1]] }, breaks: 'Using a ticket against its direction. Both lead somewhere, but none can be boarded at stage 2.', catches: ['Uses tickets in both directions'] },
    { name: 'Dear tickets', in: { n: 4, start: 0, outward: [[0, 1, 1, 1000000000], [2, 3, 3, 1000000000]], inward: [[2, 1, 1, 1000000000]] }, breaks: 'Sums in 32 bits. Stage 3 costs 3,000,000,000.', catches: ['Counts in 32 bits'] },
    { name: 'The first ticket comes last', in: { n: 4, start: 0, outward: [[1, 2, 3, 1]], inward: [[1, 0, 0, 2]] }, breaks: 'Going through the tickets only once. The outward ticket is of use only after the inward one.', catches: ['Goes over the tickets once'] },
    { name: 'A branch is no gift', in: { n: 8, start: 4, outward: [[4, 0, 0, 8]], inward: [[7, 6, 6, 1]] }, breaks: 'Free arrows up and down in the same tree. Then every stage would be free from everywhere.', catches: ['One tree for both directions'] },
    { name: 'Largest size, by chance', size: 40000, make: 'random', breaks: 'Going over each stretch stage by stage. A stretch has more than 10,000 stages on the average.', catches: ['rounds: js, python, java', 'Uses the ends of a stretch only'], near: ['rounds: cpp'] },
    { name: 'Largest size, the whole river', size: 40000, make: (r, m) => { const n = Math.min(40000, Math.max(2, m)); return { n, start: r.int(0, n - 1), outward: r.list(half(m), () => [r.int(0, n - 1), 0, n - 1, r.int(1, 1000000000)]), inward: r.list(half(m), () => [r.int(0, n - 1), 0, n - 1, r.int(1, 1000000000)]) } }, breaks: 'Writing out the arrows. Each ticket is good for all stages, so there are 1.6 billion of them.', catches: ['rounds'] },
    { name: 'Largest size, step by step', size: 40000, make: (r, m) => { const n = Math.min(40000, Math.max(3, m)), price = () => r.int(1, 1000); return { n, start: 0, outward: range(0, half(m)).map((i) => n - 2 - 2 * i).filter((a) => a >= 0).map((a) => [a, a + 1, Math.min(n - 1, a + 3), price()]), inward: range(0, half(m)).map((i) => n - 1 - 2 * i).filter((a) => a >= 1).map((a) => [a, Math.max(0, a - 3), a - 1, price()]) } }, breaks: 'Going over all tickets in rounds. They are listed from the far end, and each stretch is short, so thousands of rounds are needed.', catches: ['rounds'] },
    { name: 'Largest size, half is cut off', size: 40000, make: (r, m) => { const n = Math.min(40000, Math.max(4, m)), cut = Math.floor(n / 2); return { n, start: 0, outward: range(0, half(m)).map((i) => cut - 2 - (i % (cut - 1))).map((a) => [a, a + 1, Math.min(cut - 1, a + 3), r.int(1, 1000000000)]), inward: anyOffers(r, n - cut, half(m), 1000000000).map(([v, a, b, p]) => [v + cut, a + cut, b + cut, p]) } }, breaks: 'Giving back 0 or a large number for stages out of reach. The upper half of the river has tickets only within itself.', catches: ['rounds', 'Says 0 for stages out of reach'] },
    { name: 'Largest cost', size: 40000, make: (r, m) => { const n = Math.min(40000, Math.max(3, m)); return { n, start: 0, outward: range(0, n - 1).filter((a) => a % 2 === 0).map((a) => [a, a + 1, a + 1, 1000000000]), inward: range(1, n).filter((a) => a % 2 === 0).map((a) => [a, a - 1, a - 1, 1000000000]) } }, want: ({ n }) => range(0, n).map((v) => v * 1000000000), breaks: 'Sums in 32 bits. Each stage can only be reached over the one before, and the last costs 39,999,000,000,000.', catches: ['rounds: js, python', 'Counts in 32 bits'], near: ['rounds: java, cpp'] },
  ],
  random(r, n) {
    if (n) { const m = half(n), outward = anyOffers(r, n, m, 1000000000), start = r.int(0, n - 1); outward[0] = [start, 0, n - 1, 1000000000]; return { n, start, outward, inward: anyOffers(r, n, m, 1000000000) } }
    const few = r.int(4, 8), start = r.int(0, few - 1), outward = anyOffers(r, few, r.int(1, 4), 9), inward = anyOffers(r, few, r.int(1, 4), 9)
    if (r.chance(0.6)) outward[0][0] = start
    return { n: few, start, outward, inward }
  },
  worst: (n) => ({ n, start: 0, outward: range(0, half(n)).map((i) => [(i * 7) % n, Math.floor((i * n) / (2 * half(n))), n - 1 - (i % Math.max(1, Math.floor(n / 3))), 1 + (i % 50)]).map(([v, a, b, p]) => [v, Math.min(a, b), Math.max(a, b), p]), inward: range(0, half(n)).map((i) => [(i * 5) % n, 1 + (i % Math.max(1, Math.floor(n / 3))), n - 1, 1 + (i % 30)]).map(([v, a, b, p]) => [v, Math.min(a, b), b, p]) }),
  approaches: [{ code: { js: `
// A small heap of pairs, the lowest price on top
function add(heap, item) {
  let i = heap.push(item) - 1;
  for (let up; i > 0 && heap[(up = (i - 1) >> 1)][0] > item[0]; i = up) heap[i] = heap[up];
  heap[i] = item;
}
function takeCheapest(heap) {
  const top = heap[0], last = heap.pop(), size = heap.length;
  if (!size) return top;
  let i = 0;
  for (let kid; (kid = 2 * i + 1) < size; i = kid) {
    if (kid + 1 < size && heap[kid + 1][0] < heap[kid][0]) kid++;
    if (heap[kid][0] >= last[0]) break;
    heap[i] = heap[kid];
  }
  heap[i] = last;
  return top;
}

function cheapestRides(n, start, outward, inward) {
  let size = 1;                                      //@ build
  while (size < n) size *= 2;                        //@ build
  // For each place where its arrows lead, and behind each one its price
  const near = Array.from({ length: 3 * size }, () => []);     //@ build
  // The same branch in the other tree, the stages are shared
  const up = (i) => (i >= size ? i : i + 2 * size);

  for (let i = 1; i < size; i++) {                   //@ build
    for (const kid of [2 * i, 2 * i + 1]) {
      near[i].push(kid, 0);
      near[up(kid)].push(up(i), 0);
    }
  }
  // The fewest branches that make up the stretch
  const parts = (left, right) => {
    const found = [];
    for (let lo = left + size, hi = right + size + 1; lo < hi; lo >>= 1, hi >>= 1) {
      if (lo & 1) found.push(lo++);
      if (hi & 1) found.push(--hi);
    }
    return found;
  };

  for (const [v, left, right, price] of outward) {   //@ fan
    for (const i of parts(left, right)) near[size + v].push(i, price);             //@ fan
  }
  for (const [v, left, right, price] of inward) {    //@ funnel
    for (const i of parts(left, right)) near[up(i)].push(size + v, price);         //@ funnel
  }

  const cost = Array(3 * size).fill(Infinity);       //@ start
  cost[size + start] = 0;                            //@ start
  const heap = [[0, size + start]];                  //@ start
  while (heap.length) {
    const [paid, a] = takeCheapest(heap);            //@ take
    if (paid > cost[a]) continue;                    //@ old
    const ways = near[a];
    for (let k = 0; k < ways.length; k += 2) {
      const b = ways[k], total = paid + ways[k + 1];
      if (total >= cost[b]) continue;
      cost[b] = total;                               //@ better
      add(heap, [total, b]);                         //@ better
    }
  }
  return cost.slice(size, size + n).map((x) => (x < Infinity ? x : -1));           //@ end
}
` } }],
}
