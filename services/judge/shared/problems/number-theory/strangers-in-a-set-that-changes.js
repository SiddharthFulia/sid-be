// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const primesOf = (number) => { const out = []; for (let p = 2, m = number; m > 1; p++) { if (p * p > m) p = m; if (m % p === 0) { out.push(p); while (m % p === 0) m /= p } } return out }
const drawersOf = (x) => primesOf(x).reduce((all, p) => [...all, ...all.map(([d, sign]) => [d * p, -sign])], [[1, 1]]).sort((a, b) => a[0] - b[0])
const upTo = (n) => {
  const phi = range(0, n + 1), sums = [0, 0]
  for (let p = 2; p <= n; p++) if (phi[p] === p) for (let k = p; k <= n; k += p) phi[k] -= phi[k] / p
  for (let k = 2; k <= n; k++) sums.push(sums[k - 1] + phi[k])
  return sums
}
const allStay = (door) => { const held = new Map(); let total = 0; return door.map((x) => { for (const [d, sign] of drawersOf(x)) { const there = held.get(d) ?? 0; total += sign * there; held.set(d, there + 1) } return total }) }
const aloof = (r, n) => { const all = new Set([1]); while (all.size < n) { const x = r.int(1, 1000000); if ([2, 3, 5, 7, 11, 13, 17, 19, 23].every((p) => x % p)) all.add(x) } return [...all] }
const SEVEN = [510510, 570570, 690690, 746130, 870870, 881790, 903210, 930930, 985530]
export default {
  level: 'very hard',
  sections: ['numbers', 'offline-methods'],
  call: {
    name: 'strangersInside',
    takes: { door: { type: 'int[]', label: 'Reports of the door', min: 1, max: 1000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'long[]',
  },
  examples: [
    { in: { door: [6, 35, 10, 6, 1, 9] }, out: [0, 1, 1, 0, 2, 5], why: '35 is a stranger to 6, and 10 knows both. When 6 comes up again, it leaves, and its pair is gone. To 1 everybody is a stranger, and 9 finds three of them.' },
    { in: { door: [12, 18, 25, 30] }, out: [0, 0, 2, 2], why: '25 shares nothing with 12 and 18. The 30 shares 6 with 12 and 18, and 5 with 25, so no pair is added.' },
    { in: { door: [1, 7, 1, 1] }, out: [0, 1, 0, 1], why: 'The guest with the 1 comes, goes and comes back. Each time it is one pair with the 7.' },
  ],
  hidden: [
    { name: 'Only the guest with the 1', in: { door: [1] }, breaks: 'Making a pair of the guest with itself. 1 and 1 share no factor either, but it is one guest.' },
    { name: 'The 1 goes out', in: { door: [1, 5, 8, 1] }, breaks: 'Counting the strangers of a guest who is still in the counters. 1 shares no factor with 1, so it would be a stranger to itself.', catches: ['Counts while the guest is still inside'] },
    { name: 'Powers of primes', in: { door: [4, 8, 9, 27, 16] }, breaks: 'Using a prime as often as it is in the number. For 8 only the drawers 1 and 2 matter.', catches: ['Takes a prime more than once'] },
    { name: 'Everybody knows the thirty', in: { door: [6, 10, 15, 30, 7] }, breaks: 'Taking guests away twice. 6 shares the 2 and the 3 with the 30, but it is only one guest.', catches: ['Takes away for each prime only', 'Gives every product a minus'] },
    { name: 'All three primes shared', in: { door: [60, 90, 30, 77, 90] }, breaks: 'Giving the product of three primes the sign of a pair. It gets a minus again.', catches: ['Takes away for each prime only', 'Gives every product a minus'] },
    { name: 'All of them go home', in: { door: [3, 4, 5, 3, 4, 5] }, breaks: 'Treating each report as a guest who comes in, or leaving the counters as they are when somebody goes.', catches: ['Takes every report for a new guest', 'Leaves the drawers as they are'] },
    { name: 'Out and in again', in: { door: [8, 9, 8, 25, 8, 9, 9] }, breaks: 'Forgetting that a guest may come back. What a number means depends on how often it came up before.', catches: ['Takes every report for a new guest', 'Leaves the drawers as they are'] },
    { name: 'The largest numbers', in: { door: [1000000, 999999, 999998, 999983, 510510, 999999] }, breaks: 'A list that ends one place too early, or a number with seven different primes.' },
    { name: 'Three thousand reports', size: 3000, make: (r, n) => { const door = []; while (door.length < n) door.push(door.length && r.chance(0.3) ? r.pick(door) : r.int(1, 1000000)); return { door } }, breaks: 'Anything that is right only for small numbers or for few guests.', catches: ['Takes a prime more than once', 'Takes away for each prime only', 'Gives every product a minus', 'Leaves the drawers as they are'] },
    { name: 'Only numbers with seven primes', size: 40000, make: (r, n) => ({ door: Array.from({ length: n }, () => r.pick(SEVEN)) }), breaks: 'Going through all products of the primes too slowly. Each of these numbers has 128 of them.', catches: ['Takes away for each prime only', 'Gives every product a minus'] },
    { name: 'Largest size, almost all are strangers', size: 100000, make: (r, n) => ({ door: aloof(r, n) }), want: ({ door }) => allStay(door), breaks: 'Asking everybody inside, or counting in 32 bits. In the end there are more than 4.9 billion pairs, which is too much even without a sign.', catches: ['every-guest-inside'] },
    { name: 'Largest size, the half goes home', size: 100000, make: (r, n) => { const come = Math.ceil(n / 2); return { door: [...range(1, come + 1), ...range(0, n - come).map((i) => come - i)] } }, want: ({ door }) => { const come = Math.ceil(door.length / 2), sums = upTo(come); return door.map((x, i) => (i < come ? sums[x] : sums[x - 1])) }, breaks: 'Asking everybody inside, also for those who leave.', catches: ['every-guest-inside', 'Counts while the guest is still inside'] },
    { name: 'Largest size, one stranger to all', size: 100000, make: (r, n) => ({ door: [...range(0, n - 1).map((i) => 10 * (i + 2)), 999983] }), want: ({ door }) => door.map((x) => (x === 999983 ? door.length - 1 : 0)), breaks: 'Asking everybody inside. All of them know each other, until the last guest comes.', catches: ['every-guest-inside'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ door: Array.from({ length: n }, () => r.int(1, r.pick([12, 36, Math.max(40, 3 * n)]))) }),
  approaches: [{ code: { js: `
function strangersInside(door) {
  const top = door.reduce((a, b) => Math.max(a, b), 1);
  const prime = new Int32Array(top + 1);         // one prime divisor of each number
  for (let k = 0; k <= top; k++) prime[k] = k;
  for (let p = 2; p * p <= top; p++) {
    if (prime[p] === p) {
      for (let k = p * p; k <= top; k += p) prime[k] = p;
    }
  }
  const count = new Int32Array(top + 1);         //@ start
  const inside = new Uint8Array(top + 1);        //@ start
  let total = 0;                                 //@ start
  const answer = [];                             //@ start
  for (const x of door) {
    const plus = [1], minus = [];                //@ open
    let rest = x;                                //@ open
    while (rest > 1) {
      const p = prime[rest], a = plus.length, b = minus.length;
      while (rest % p === 0) rest /= p;
      for (let i = 0; i < a; i++) minus.push(plus[i] * p);
      for (let i = 0; i < b; i++) plus.push(minus[i] * p);
    }
    if (inside[x]) {
      for (const d of plus) count[d]--;          //@ leave
      for (const d of minus) count[d]--;
    }
    let strangers = 0;                           //@ count
    for (const d of plus) strangers += count[d];   //@ count
    for (const d of minus) strangers -= count[d];
    if (inside[x]) {
      total -= strangers;                        //@ less
    } else {
      total += strangers;                        //@ come
      for (const d of plus) count[d]++;          //@ come
      for (const d of minus) count[d]++;
    }
    inside[x] = 1 - inside[x];                   //@ note
    answer.push(total);                          //@ note
  }
  return answer;                                 //@ end
}
` } }],
}
