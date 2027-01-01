// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [9, 35, 26, 12, 49, 13, 1], PLACES = [[0, 0], [3, 0], [2, 1.2], [1, 0.4], [4, 0.6], [0.4, 1.3], [3.4, 1.4]]
const different = (r, k, a, b) => { const seen = new Set(); while (seen.size < k) seen.add(r.int(a, b)); return [...seen] }
const primesBelow = (limit, k) => { const found = []; for (let x = limit; found.length < k && x > 1; x--) { let prime = true; for (let p = 2; p * p <= x; p++) if (x % p === 0) { prime = false; break } if (prime) found.push(x) } return found }
export default {
  level: 'hard',
  sections: ['numbers'],
  call: {
    name: 'groupSizes',
    takes: { cards: { type: 'int[]', label: 'Numbers on the cards', min: 1, max: 1000000, least: 1, upTo: 50000, most: 7 } },
    gives: 'int[]',
    valid: ({ cards }) => (new Set(cards).size < cards.length ? 'Each number may be there only once.' : undefined),
  },
  examples: [
    { in: { cards: FIRST }, out: [4, 2, 1], why: '12 fits 9 and 26, and 26 fits 13 as well. These four are one heap. 35 and 49 share the 7, and 1 stays alone.' },
    { in: { cards: [7, 10, 9] }, out: [1, 1, 1], why: 'No two of these numbers have a factor above 1 in common.' },
    { in: { cards: [15, 77, 33, 10] }, out: [4], why: 'A chain: 77 and 33 share 11, 33 and 15 share 3, 15 and 10 share 5.' },
  ],
  hidden: [
    { name: 'Only the 1', in: { cards: [1] }, breaks: 'Going by primes alone. The 1 has none, but it is a heap with one card.' },
    { name: 'The 1 among others', in: { cards: [1, 6, 4] }, breaks: 'Believing that 1 fits everything because it divides everything. A factor larger than 1 is needed.', catches: ['Asks whether one number divides the other'] },
    { name: 'Neither divides the other', in: { cards: [6, 10] }, breaks: 'Testing only whether one number divides the other. Neither does, but 2 divides both.', catches: ['Asks whether one number divides the other', 'Counts the primes as cards'] },
    { name: 'Only a large prime in common', in: { cards: [666662, 999993] }, breaks: 'Dividing by small primes and forgetting what is left. These are 2 and 3 times the prime 333,331.', catches: ['Forgets what is left after dividing'] },
    { name: 'The larger factor counts as well', in: { cards: [21, 14, 9] }, breaks: 'Going by the smallest prime factor. 14 has the 2 as its smallest one, but it fits 21 because of the 7.', catches: ['Sorts by the smallest prime factor'] },
    { name: 'The last card joins two heaps', in: { cards: [4, 25, 10] }, breaks: 'Putting 10 onto the first heap that fits and leaving it at that. It fits both, so there is only one heap.', catches: ['Takes the first heap that fits'] },
    { name: 'One card for three heaps', in: { cards: [8, 27, 125, 30, 77] }, breaks: 'Joining only once for each card. 30 has three primes and brings three heaps together.', catches: ['Takes the first heap that fits'] },
    { name: 'Powers of two', in: { cards: [1024, 2, 64, 512, 3] }, breaks: 'Counting a prime for each time it occurs. There are 4 cards with a 2 and 1 without, whatever the power.', catches: ['Counts the primes as cards'] },
    { name: 'More than nine cards in a heap', in: { cards: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 23, 29, 31] }, breaks: 'Sorting the sizes as texts, where 11 comes after 1. There is one heap with 11 cards and three with a single one.' },
    { name: 'The smallest and the largest number', in: { cards: [1000000, 1, 999983, 5] }, breaks: 'A table with 1,000,000 places instead of 1,000,001. The largest number falls out, and it is the one that fits the 5.', catches: ['Forgets what is left after dividing'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Looking at all pairs. That is over a billion common divisors.', catches: ['every-pair', 'Forgets what is left after dividing'] },
    { name: 'Largest size, only even numbers', size: 50000, make: (r, n) => ({ cards: r.shuffle(range(1, n + 1).map((x) => 1000000 - 2 * (x - 1) * Math.max(1, Math.floor(500000 / n) - 1))) }), want: ({ cards }) => [cards.length], breaks: 'Noting every fitting pair. All of them fit here, and the list would have over a billion entries.', catches: ['every-pair'] },
    { name: 'Largest size, only large primes', size: 50000, make: 'worst', want: ({ cards }) => cards.map(() => 1), breaks: 'Dividing by every number up to the root. For primes none divides, so each of 50,000 cards takes the whole way. No two of them fit.', catches: ['every-pair'] },
    { name: 'Largest size, 1 to 50,000', size: 50000, make: (r, n) => ({ cards: range(1, n + 1) }), want: ({ cards }) => { const alone = primesBelow(cards.length, cards.length).filter((p) => 2 * p > cards.length).length; return [cards.length - 1 - alone, ...Array(alone + 1).fill(1)] }, breaks: 'Sorting into heaps by the smallest prime. Here 1 and all primes above the half stay alone, and the rest is one heap.', catches: ['every-pair', 'Sorts by the smallest prime factor'] },
    { name: 'Two large primes in each card', size: 2000, make: (r, n) => { const primes = primesBelow(1000, 70), all = []; for (const p of primes) for (const q of primes) if (p < q) all.push(p * q); return { cards: r.shuffle(all).slice(0, n).concat(1) } }, breaks: 'Forgetting the second prime. All cards are products of two primes above 500, and only one of the two is up to the root.', catches: ['Forgets what is left after dividing', 'Sorts by the smallest prime factor'] },
  ],
  random: (r, n) => (n ? { cards: different(r, n, 1, 1000000) } : { cards: different(r, r.int(1, 7), 1, r.pick([12, 30, 50])) }),
  worst: (n) => ({ cards: primesBelow(1000000, n) }),
  approaches: [{ code: { js: `
function groupSizes(cards) {
  const last = cards.reduce((a, b) => Math.max(a, b));
  const at = new Int32Array(last + 1).fill(-1), crossed = new Uint8Array(last + 1);
  cards.forEach((card, i) => { at[card] = i; }); //@ place
  const parent = cards.map((_, i) => i);

  function head(x) {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }

  for (let p = 2; p <= last; p++) {
    if (crossed[p]) continue;
    let first = -1;
    for (let m = p; m <= last; m += p) {
      crossed[m] = 1;                            //@ walk
      if (at[m] < 0) continue;
      if (first < 0) first = at[m];              //@ meet
      else parent[head(at[m])] = head(first);    //@ join
    }
  }
  const sizes = new Map();
  for (let i = 0; i < cards.length; i++) sizes.set(head(i), (sizes.get(head(i)) ?? 0) + 1);
  return [...sizes.values()].sort((a, b) => b - a);    //@ count
}
` } }],
}
