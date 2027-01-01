// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'very hard',
  sections: ['heaps', 'range-queries'],
  call: {
    name: 'pointsInCatalogue',
    takes: {
      legs: { type: 'int[]', label: 'Points of each leg', min: -100000, max: 100000, least: 1, upTo: 100000, most: 8 },
      shortest: { type: 'int', label: 'Legs of a tour at least', min: 1, max: 100000 },
      longest: { type: 'int', label: 'Legs of a tour at most', min: 1, max: 100000 },
      tours: { type: 'int', label: 'Tours in the catalogue', min: 1, max: 100000, most: 12 },
    },
    gives: 'long',
    valid: ({ legs, shortest, longest }) => (shortest > longest ? 'The smallest number of legs must not be above the largest.' : longest > legs.length ? `The path has only ${legs.length} legs, so a tour cannot have more.` : undefined),
  },
  examples: [
    { in: { legs: [7, -1, 6, -3, -4, 3, 4], shortest: 2, longest: 4, tours: 5 }, out: 39, why: 'The five best tours have 12, 9, 7, 6 and 5 points. Three of them begin at the first hut: 7 − 1 + 6, then 7 − 1 + 6 − 3, and 7 − 1.' },
    { in: { legs: [-2, 3, -4], shortest: 1, longest: 2, tours: 9 }, out: -3, why: 'There are only five tours, with −2, 3, −4, 1 and −1 points. All of them are in the catalogue, also the dull ones.' },
    { in: { legs: [5, 1, 5, 2], shortest: 1, longest: 1, tours: 3 }, out: 12, why: 'Only single legs are allowed. The first and the third have the same points and are two different tours: 5 + 5 + 2.' },
  ],
  hidden: [
    { name: 'A single dull leg', in: { legs: [-4], shortest: 1, longest: 1, tours: 3 }, breaks: 'Leaving out tours with points below 0. There is one tour, and the catalogue holds it, so the answer is −4.', catches: ['Leaves out tours with points below 0'] },
    { name: 'Only the best one', in: { legs: [4, -1, 5, -2, 6], shortest: 2, longest: 3, tours: 1 }, breaks: 'Forgetting that a tour can be too long. The whole path has 12 points, but of three legs at most the best have 9.' },
    { name: 'The best all begin at the same hut', in: { legs: [9, -2, 1, -3, -9], shortest: 1, longest: 4, tours: 4 }, breaks: 'Taking only the best tour of each beginning. Here all four begin at the first hut, with 9, 8, 7 and 5 points.', catches: ['Takes one tour for each beginning', 'Offers the taken tour again'] },
    { name: 'The next best ends earlier', in: { legs: [5, 1, 4, -8, 1], shortest: 1, longest: 3, tours: 3 }, breaks: 'Going on only with the ends behind the one that was taken. After 5 + 1 + 4 come 5 + 1 and 5, which end in front of it.', catches: ['Goes on only behind the taken end', 'Takes one tour for each beginning'] },
    { name: 'The best legs are the last ones', in: { legs: [-6, -5, -7, 2, 8], shortest: 1, longest: 4, tours: 3 }, breaks: 'Letting only those beginnings take part from which the longest tour fits. Near the end of the path shorter ones are still allowed.', catches: ['Leaves out beginnings near the end'] },
    { name: 'All legs alike', in: { legs: [3, 3, 3, 3, 3], shortest: 2, longest: 3, tours: 6 }, breaks: 'Taking tours with equal points for the same one, or offering one of them twice. Three have 9 points and four have 6.', catches: ['Offers the taken tour again'] },
    { name: 'Only dull legs', in: { legs: [-3, -1, -4, -2], shortest: 2, longest: 3, tours: 3 }, breaks: 'Stopping as soon as the best tour has points below 0. Three tours are wanted, and they have −4, −5 and −6.', catches: ['Leaves out tours with points below 0'] },
    { name: 'More than 32 bits hold', size: 400, make: (r, n) => ({ legs: Array(n).fill(100000), shortest: 1, longest: n, tours: n }), breaks: 'Keeping the points in 32 bits. A tour has up to 40,000,000 here, and 400 of them are more than 2,147,483,647.', catches: ['Keeps the points in 32 bits'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Going through all tours. Billions are allowed here, and only 100,000 are wanted.', catches: ['every-tour'] },
    { name: 'Largest size, all legs at their best', size: 100000, make: (r, n) => ({ legs: Array(n).fill(100000), shortest: 1, longest: n, tours: n }), breaks: 'Going through all tours. And a single tour reaches 10 billion points, the whole catalogue almost 10^15.', catches: ['every-tour', 'Keeps the points in 32 bits'] },
    { name: 'Largest size, tours of middle length', size: 100000, make: (r, n) => ({ legs: r.ints(n, -100000, 100000), shortest: Math.max(1, Math.floor(n * 0.3)), longest: Math.max(1, Math.floor(n * 0.6)), tours: n }), breaks: 'Looking at 30,000 ends for each beginning to find the best one, or even for each tour that is taken.', catches: ['every-tour'] },
    { name: 'Largest size, short tours', size: 100000, make: (r, n) => ({ legs: r.ints(n, -100000, 100000), shortest: 1, longest: 2, tours: n }), breaks: 'Sorting the kept tours again for each beginning. Half of all tours are wanted here, so the list is always long.', catches: ['every-tour'] },
    { name: 'Largest size, nothing but zeros', size: 100000, make: (r, n) => ({ legs: Array(n).fill(0), shortest: 1, longest: n, tours: n }), want: () => 0, breaks: 'Going through all tours. All have the same points, so no tour can be left out as too bad.', catches: ['every-tour'] },
  ],
  random: (r, n = r.int(1, 8)) => {
    const shortest = n > 8 ? 1 : r.int(1, n)
    return { legs: r.ints(n, n > 8 ? -100000 : -7, n > 8 ? 100000 : 8), shortest, longest: n > 8 ? n : r.int(shortest, n), tours: n > 8 ? n : r.int(1, 12) }
  },
  worst: (n) => ({ legs: Array(n).fill(100000), shortest: 1, longest: n, tours: n }),
  approaches: [{ code: { js: `
function push(heap, entry) {
  let at = heap.length;
  while (at > 0) {
    const up = (at - 1) >> 1;
    if (heap[up].points >= entry.points) break;
    heap[at] = heap[up];
    at = up;
  }
  heap[at] = entry;
}

function pop(heap) {
  const top = heap[0], entry = heap.pop();
  if (!heap.length) return top;
  let at = 0;
  for (let kid = 1; kid < heap.length; kid = 2 * at + 1) {
    if (kid + 1 < heap.length && heap[kid + 1].points > heap[kid].points) kid++;
    if (heap[kid].points <= entry.points) break;
    heap[at] = heap[kid];
    at = kid;
  }
  heap[at] = entry;
  return top;
}

function pointsInCatalogue(legs, shortest, longest, tours) {
  const n = legs.length, sums = [0];                      //@ sums
  for (const leg of legs) sums.push(sums[sums.length - 1] + leg);  //@ sums
  const table = [Int32Array.from(sums, (_, i) => i)];     //@ sums
  for (let half = 1; 2 * half <= n + 1; half *= 2) {      //@ sums
    const row = table[table.length - 1], next = new Int32Array(n + 2 - 2 * half);  //@ sums
    for (let i = 0; i < next.length; i++) {               //@ sums
      next[i] = sums[row[i]] >= sums[row[i + half]] ? row[i] : row[i + half];  //@ sums
    }
    table.push(next);                                     //@ sums
  }

  function offer(start, low, high) {
    const level = 31 - Math.clz32(high - low + 1);        //@ offer
    const a = table[level][low], b = table[level][high - (1 << level) + 1];  //@ offer
    const end = sums[a] >= sums[b] ? a : b;               //@ offer
    return { points: sums[end] - sums[start], start, low, end, high };  //@ offer
  }

  const heap = [];
  for (let i = 0; i + shortest <= n; i++) {               //@ fill
    push(heap, offer(i, i + shortest, Math.min(i + longest, n)));  //@ fill
  }
  let total = 0;
  while (heap.length && tours > 0) {
    const { points, start, low, end, high } = pop(heap);  //@ take
    total += points;                                      //@ take
    tours--;                                              //@ take
    if (low < end) {
      push(heap, offer(start, low, end - 1));             //@ front
    }
    if (end < high) {
      push(heap, offer(start, end + 1, high));            //@ back
    }
  }
  return total;                                           //@ end
}
` } }],
}
