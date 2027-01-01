// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'longestRide',
    takes: {
      zones: { type: 'int[]', label: 'Zone of each stop', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 10 },
      k: { type: 'int', label: 'Zones on the ticket k', min: 1, max: 100000, most: 10 },
    },
    gives: 'int',
  },
  examples: [
    { in: { zones: [1, 2, 1, 3, 1, 3, 3, 4, 3], k: 2 }, out: 5, why: 'The stops at the places 2 to 6 lie in the zones 1 and 3. That the tram changes between them three times does not matter.' },
    { in: { zones: [6, 6, 8, 6], k: 3 }, out: 4, why: 'The whole line has only two zones. A ticket for three covers it, and one zone stays unused.' },
    { in: { zones: [5, 4, 4, 9, 9, 9, 4], k: 1 }, out: 3, why: 'With a single zone, the longest run of equal numbers counts: the three stops in zone 9.' },
  ],
  cases: [
    { name: 'One stop', in: { zones: [7], k: 1 } },
    { name: 'One zone and a ticket for two', in: { zones: [5, 5, 5, 5], k: 2 } },
    { name: 'Each stop in a zone of its own', in: { zones: [1, 2, 3, 4, 5, 6], k: 3 } },
    { name: 'To and fro between two zones', in: { zones: [1, 2, 1, 2, 1, 2, 3], k: 2 } },
    { name: 'The first zone comes back later', in: { zones: [1, 2, 2, 1, 3, 1, 3, 3], k: 2 } },
    { name: 'Seen again just before a new zone', in: { zones: [2, 3, 2, 1, 1, 1], k: 2 } },
    { name: 'The best ride is the last one', in: { zones: [1, 2, 3, 4, 4, 3, 4, 4], k: 2 } },
    { name: 'Two stops of the zone that has to go', in: { zones: [2, 2, 1, 3, 1, 4, 1], k: 2 } },
    { name: 'A ticket for everything', in: { zones: [3, 1, 2, 1], k: 100000 } },
    { name: 'Very large zone numbers', in: { zones: [1000000000, 0, 1000000000, 999999999], k: 2 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 10)) => (n > 10 ? { zones: r.ints(n, 0, n >> 3), k: Math.max(1, n >> 4) } : { zones: r.ints(n, 1, r.pick([2, 3, 4, 5])), k: r.int(1, 3) }),
  worst: (n) => ({ zones: Array.from({ length: n }, (_, i) => i % ((n >> 1) + 1)), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function longestRide(zones, k) {
  const last = new Map();                          //@ begin
  const front = last.entries();   // goes on to the oldest entry that is still there
  let left = 0, best = 0;                          //@ begin
  for (let right = 0; right < zones.length; right++) {
    last.delete(zones[right]);                     //@ move
    last.set(zones[right], right);                 //@ move
    if (last.size > k) {
      const [zone, place] = front.next().value;    //@ jump
      last.delete(zone);                           //@ jump
      left = place + 1;                            //@ jump
    }
    best = Math.max(best, right - left + 1);       //@ best
  }
  return best;                                     //@ end
}
` } }],
}
