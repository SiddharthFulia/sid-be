// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'feedJars',
    takes: {
      grams: { type: 'int[]', label: 'Grams in each jar', min: 1, max: 1000, least: 1, upTo: 50000, most: 8 },
      evenings: { type: 'int', label: 'Number of evenings', min: 1, max: 500000, most: 12 },
    },
    gives: 'int[]',
    valid: ({ grams, evenings }) => (evenings > 10 * grams.length ? 'There may be at most 10 evenings for each jar.' : undefined),
  },
  examples: [
    { in: { grams: [6, 4, 7, 4], evenings: 5 }, out: [12, 16, 14, 8], why: 'The left 4 doubles, then the right 4, then 6 and 7. On the fifth evening two jars have the least, 8 grams, and the left one of them is fed again.' },
    { in: { grams: [9, 1], evenings: 3 }, out: [9, 8], why: 'The same jar three times: 1, 2, 4, 8. It still holds less than the other one.' },
    { in: { grams: [3, 3, 3], evenings: 2 }, out: [6, 6, 3], why: 'All are equal, so the baker begins on the left. On the second evening the jar in the middle is the first of the two with 3 grams.' },
  ],
  hidden: [
    { name: 'One jar', in: { grams: [7], evenings: 10 }, breaks: 'Comparing with a second jar that is not there. 7 grams double ten times.', catches: ['Doubles each of the smallest jars once'] },
    { name: 'Two equal jars', in: { grams: [5, 5], evenings: 1 }, breaks: 'Feeding the jar on the right. With equal grams the left one comes first.', catches: ['Takes the last of equal jars'] },
    { name: 'Made equal by feeding', in: { grams: [8, 4, 9], evenings: 2 }, breaks: 'Feeding again the jar that was fed last. After one evening two jars have 8 grams, and the left one has its turn.', catches: ['Takes the last of equal jars'] },
    { name: 'Fed long ago does not count', in: { grams: [2, 4, 4], evenings: 2 }, breaks: 'Giving the turn to the jar that has waited longer. After one evening all have 4 grams, and the left one is fed again.', catches: ['Lets the jar wait that was fed last'] },
    { name: 'The jar in the middle again', in: { grams: [6, 3, 6, 7], evenings: 3 }, breaks: 'Passing over a jar because it had its turn two evenings ago. Only the grams and the place count.', catches: ['Lets the jar wait that was fed last'] },
    { name: 'All three at the same weight', in: { grams: [4, 8, 2], evenings: 4 }, breaks: 'Feeding the jar that has had nothing so far. After three evenings each one holds 8 grams, and the left one is fed for the second time.', catches: ['Lets the jar wait that was fed last', 'Takes the last of equal jars'] },
    { name: 'One tiny jar', in: { grams: [500, 1, 700, 300], evenings: 8 }, breaks: 'Doubling each jar only once. The 1 needs all eight evenings and still has the least.', catches: ['Doubles each of the smallest jars once'] },
    { name: 'From heavy to light', in: { grams: [9, 7, 5, 3], evenings: 3 }, breaks: 'Returning the jars by weight. The baker never moves them.', catches: ['Returns the jars in sorted order'] },
    { name: 'Twenty evenings for two jars', in: { grams: [1000, 1000], evenings: 20 }, breaks: 'A start value for the least that is too small. Both jars end with 1,024,000 grams.', catches: ['Doubles each of the smallest jars once', 'Forgets to put the new weight into the heap'] },
    { name: 'Largest size, all jars equal', size: 50000, make: 'worst', want: ({ grams }) => grams.map(() => 1024), breaks: 'Searching all jars every evening. 500,000 evenings with 50,000 jars each are 25 billion looks.', catches: ['search-every-evening'] },
    { name: 'Largest size, by chance', size: 50000, make: (r, n) => ({ grams: r.ints(n, 1, 1000), evenings: 5 * n + (n >> 1) }), breaks: 'Searching all jars again, or losing track of who stands where. With so many jars there are equal ones all the time.', catches: ['search-every-evening', 'Takes the last of equal jars', 'Returns the jars in sorted order'] },
  ],
  random(r, n = r.int(1, 7)) { return { grams: r.ints(n, 1, n > 8 ? 1000 : r.pick([4, 12, 90])), evenings: r.int(1, n > 8 ? 10 * n : Math.min(10 * n, 12)) } },
  worst: (n) => ({ grams: Array(n).fill(1), evenings: 10 * n }),
  approaches: [{ code: { js: `
function feedJars(grams, evenings) {
  const heap = grams.map((amount, place) => [amount, place]);   //@ build
  for (let i = (heap.length >> 1) - 1; i >= 0; i--) sink(heap, i);   //@ build
  for (let evening = 0; evening < evenings; evening++) {
    const place = heap[0][1];                            //@ top
    grams[place] *= 2;                                   //@ double
    heap[0][0] = grams[place];                           //@ sink
    sink(heap, 0);                                       //@ sink
  }
  return grams;                                          //@ end
}

const before = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);

function sink(heap, i) {
  const jar = heap[i];
  while (2 * i + 1 < heap.length) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && before(heap[child + 1], heap[child])) child++;
    if (before(jar, heap[child])) break;
    heap[i] = heap[child];
    i = child;
  }
  heap[i] = jar;
}
` } }],
}
