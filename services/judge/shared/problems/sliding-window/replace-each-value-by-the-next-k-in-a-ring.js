// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const stopsOf = (n) => `${n} ${n === 1 ? 'stop' : 'stops'}`
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'nextStops',
    takes: {
      waiting: { type: 'int[]', label: 'People waiting at each stop', min: 0, max: 10000, least: 2, upTo: 150000, most: 8 },
      k: { type: 'int', label: 'Stops ahead k', min: 1, max: 149999, most: 7 },
    },
    gives: 'int[]',
    valid: ({ waiting, k }) => (k >= waiting.length ? `Stops ahead k: the ring has ${stopsOf(waiting.length)}, so k can be ${waiting.length - 1} at most.` : undefined),
  },
  examples: [
    { in: { waiting: [3, 0, 7, 2, 6, 1, 4], k: 3 }, out: [9, 15, 9, 11, 8, 7, 10], why: 'The first sign says 0 + 7 + 2 = 9. The third stop from the end has 6 people itself, and its sign says 1 + 4 + 3 = 8: behind the last stop the first one follows.' },
    { in: { waiting: [8, 5, 1, 2, 6], k: 4 }, out: [14, 17, 21, 20, 16], why: 'With `k` = 4 each sign counts all stops except its own. All together there are 22 people.' },
    { in: { waiting: [7, 0], k: 1 }, out: [0, 7], why: 'The only other stop is the next one, for both.' },
  ],
  hidden: [
    { name: 'Two stops', in: { waiting: [4, 9], k: 1 }, breaks: 'Counting the stop itself instead of the next one. The two numbers change places.', catches: ['Counts the stop itself'] },
    { name: 'Everybody at the first stop', in: { waiting: [10000, 0, 0, 0, 0], k: 2 }, breaks: 'Ending at the end of the list. Only the last two signs see the 10,000 people, and both look over the end.', catches: ['Ends at the last stop', 'Goes on with the second stop'] },
    { name: 'All but one', in: { waiting: [1, 2, 4, 8, 16], k: 4 }, breaks: 'Going round once too often or not far enough. Each sign has to miss exactly its own stop.', catches: ['Counts the stop itself', 'Goes on with the second stop'] },
    { name: 'The old numbers are still needed', in: { waiting: [1, 2, 4, 8], k: 2 }, breaks: 'Writing the signs into the list that is still read. The third sign needs the 1 that stood at the front.', catches: ['Writes into the list it still reads'] },
    { name: 'One stop ahead', in: { waiting: [5, 6, 7, 8, 9], k: 1 }, breaks: 'Looking back instead of ahead. The sums would be those of the stop before.', catches: ['Looks back instead of ahead'] },
    { name: 'The stop where you are leaves', in: { waiting: [9, 1, 1, 1, 1, 1], k: 2 }, breaks: 'Taking the wrong stop out of the moving sum. At stop 1 the people of stop 1 have to go, not those of stop 0.', catches: ['Takes out the stop before'] },
    { name: 'Nobody waits', in: { waiting: [0, 0, 0, 0], k: 2 }, breaks: 'Skipping stops where nobody waits and looking for k others. There are none, and such a walk never ends.' },
    { name: 'Nobody but one', in: { waiting: [0, 0, 0, 0, 0, 3], k: 3 }, breaks: 'A sum that is not taken back. The 3 people at the last stop are on three signs, then they have to disappear.', catches: ['Takes out the stop before'] },
    { name: 'Largest size, three stops ahead', size: 150000, make: (r, n) => ({ waiting: r.ints(n, 0, 10000), k: 3 }), breaks: 'A seam that is forgotten: among 150,000 signs only the last three look over the end of the list.', catches: ['Ends at the last stop', 'Goes on with the second stop', 'Writes into the list it still reads'] },
    { name: 'Largest size, by chance', size: 150000, make: 'random', breaks: 'Adding up 75,000 stops anew for each of the 150,000 signs.', catches: ['add-the-next-k', 'Takes out the stop before', 'Counts the stop itself'] },
    { name: 'Largest size, everywhere full', size: 150000, make: (r, n) => ({ waiting: Array(n).fill(10000), k: n - 1 }), want: ({ waiting, k }) => waiting.map(() => k * 10000), breaks: 'Going round the whole ring for each sign. Each one says 1,499,990,000, the most there can be.', catches: ['add-the-next-k', 'Ends at the last stop'] },
  ],
  random: (r, n = r.int(2, 8)) => (n > 10 ? { waiting: r.ints(n, 0, 10000), k: n >> 1 } : { waiting: r.ints(n, 0, r.pick([3, 9, 50])), k: r.int(1, n - 1) }),
  worst: (n) => ({ waiting: Array.from({ length: n }, (_, i) => (i * 7919) % 10001), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function nextStops(waiting, k) {
  const n = waiting.length;                          //@ first
  let total = 0;                                     //@ first
  for (let i = 1; i <= k; i++) total += waiting[i];  //@ first
  const signs = [total];                             //@ first
  for (let i = 1; i < n; i++) {
    total += waiting[(i + k) % n] - waiting[i];      //@ move
    signs.push(total);                               //@ move
  }
  return signs;                                      //@ end
}
` } }],
}
