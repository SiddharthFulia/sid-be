// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'mostGuests',
    takes: { guests: { type: 'int[]', label: 'Guests on each site', min: 0, max: 1000, least: 1, upTo: 100000, most: 7 } },
    gives: 'int',
  },
  examples: [
    { in: { guests: [9, 3, 2, 8, 1, 5] }, out: 17, why: '9 + 8 = 17. Adding site 5 would make 22, but it lies next to site 0.' },
    { in: { guests: [6, 9, 5] }, out: 9, why: 'Of three sites around a lake each is a neighbour of both others, so there can be only one fire.' },
    { in: { guests: [2, 5, 6, 5, 1] }, out: 10, why: '5 + 5 beats the 6 between them, which could only go with the 2 or the 1.' },
  ],
  cases: [
    { name: 'One site', in: { guests: [8] } },
    { name: 'Two sites', in: { guests: [4, 7] } },
    { name: 'Nobody there', in: { guests: [0, 0, 0, 0] } },
    { name: 'All equal, an odd number of sites', in: { guests: [3, 3, 3, 3, 3] } },
    { name: 'All equal, an even number of sites', in: { guests: [3, 3, 3, 3, 3, 3] } },
    { name: 'Both ends are large', in: { guests: [10, 1, 1, 9] } },
    { name: 'Best without site 0 and the last one', in: { guests: [1, 9, 2, 9, 1] } },
    { name: 'The last site has the most', in: { guests: [5, 2, 3, 20] } },
    { name: 'Two dark sites side by side', in: { guests: [7, 1, 1, 7, 1, 2, 1] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 7)) => ({ guests: r.ints(n, 0, n > 7 ? 1000 : r.pick([4, 9, 20])) }),
  worst: (n) => ({ guests: range(0, n).map((i) => (i * 7919) % 1001) }),
  approaches: [{ code: { js: `
function mostGuests(guests) {
  const n = guests.length;
  if (n === 1) return guests[0];                     //@ single
  let a2 = 0, a = 0, b2 = 0, b = 0;                  //@ begin
  for (let i = 0; i < n; i++) {
    if (i < n - 1) [a2, a] = [a, Math.max(a, a2 + guests[i])];   //@ rowa
    if (i > 0) [b2, b] = [b, Math.max(b, b2 + guests[i])];       //@ rowb
  }
  return Math.max(a, b);                             //@ end
}
` } }],
}
