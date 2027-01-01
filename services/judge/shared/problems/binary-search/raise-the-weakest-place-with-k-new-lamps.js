// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['sliding-window', 'greedy'],
  call: {
    name: 'darkestPlace',
    takes: {
      lamps: { type: 'int[]', label: 'Lamps at each place', min: 0, max: 100000, least: 1, upTo: 100000, most: 7 },
      reach: { type: 'int', label: 'Places lit on each side', min: 0, max: 100000, most: 7 },
      k: { type: 'int', label: 'New lamps, k', min: 0, max: 1000000000, most: 9 },
    },
    gives: 'long',
  },
  examples: [
    { in: { lamps: [1, 0, 0, 1, 0, 0], reach: 1, k: 3 }, out: 2, why: 'New lamps on places 1, 4 and 5, counted from 0, give every place 2 or more. For a brightness of 3 everywhere it would take five new lamps.' },
    { in: { lamps: [0, 2, 0, 0], reach: 0, k: 4 }, out: 1, why: 'Each lamp lights only its own place. Three lamps bring the dark places to 1, and the fourth cannot light all of them once more.' },
    { in: { lamps: [1, 1, 1], reach: 2, k: 2 }, out: 5, why: 'Every lamp lights the whole path, so all five count at every place.' },
  ],
  hidden: [
    { name: 'A single place', in: { lamps: [0], reach: 0, k: 5 }, breaks: 'A search that ends at the brightest place there is. It has 0 now, and with five new lamps it has 5.', catches: ['Never goes above the brightest place'] },
    { name: 'No new lamps', in: { lamps: [2, 0, 1, 0, 3], reach: 1, k: 0 }, breaks: 'Looking at the lamps and not at the light. The second and the fourth place have no lamp, but each is lit by three or more.', catches: ['Takes the lamps of a place for its light'] },
    { name: 'Reach 0', in: { lamps: [3, 1, 2], reach: 0, k: 3 }, breaks: 'New light that goes on to the next place. With a reach of 0 it ends where it begins.', catches: ['The new light never goes out'] },
    { name: 'A reach longer than the path', in: { lamps: [1, 0, 2], reach: 7, k: 4 }, breaks: 'Reading a lamp seven places away. All lamps light all three places, so the answer is 3 + 4.' },
    { name: 'Dark for a long way', in: { lamps: [0, 0, 0, 0, 0, 0], reach: 1, k: 2 }, breaks: 'Putting the new lamp on the dark place itself. Two lamps do for six places, if each stands in the middle of its three.', catches: ['Puts the lamps on the dark place itself'] },
    { name: 'The light ends just in time', in: { lamps: [0, 0, 0, 0, 0], reach: 2, k: 1 }, breaks: 'Taking the new light back one place too early. One lamp in the middle reaches both ends.', catches: ['The new light ends one place too early'] },
    { name: 'The last lamp counts', in: { lamps: [4, 0, 0, 4], reach: 0, k: 4 }, breaks: 'Calling it impossible when no lamp is left over. Two for each dark place are exactly four.', catches: ['Wants to have a lamp left over'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ lamps: r.ints(n, 0, 100000), reach: 500, k: r.int(100000000, 1000000000) }), breaks: 'Putting up one lamp after the other, and looking for the darkest place again each time. There are hundreds of millions.', catches: ['lamp-by-lamp', 'light-every-place: python'] },
    { name: 'Largest size, two heights', size: 100000, make: 'worst', breaks: 'Adding new light place by place. In the second half every single place lacks one more lamp, and each lights thousands.', catches: ['lamp-by-lamp', 'light-every-place'] },
    { name: 'Largest size, no lamp yet', size: 100000, make: (r, n) => ({ lamps: Array(n).fill(0), reach: r.int(20, 60), k: 1000000000 }), want: ({ lamps, reach, k }) => Math.floor(k / Math.ceil(lamps.length / (2 * reach + 1))), breaks: 'An upper end for the search that comes from the lamps. There are none, and still every place can get hundreds of thousands.', catches: ['lamp-by-lamp'] },
    { name: 'Largest numbers everywhere', size: 100000, make: (r, n) => ({ lamps: Array(n).fill(100000), reach: 100000, k: 1000000000 }), want: ({ lamps, k }) => lamps.length * 100000 + k, breaks: 'Counting the light in 32 bits. Every place is lit by all lamps, 11 billion in the end.', catches: ['lamp-by-lamp'] },
  ],
  random(r, n = r.int(1, 7)) {
    if (n > 7) return { lamps: r.ints(n, 0, 100000), reach: r.int(1, 1000), k: r.int(100000000, 1000000000) }
    return { lamps: r.ints(n, 0, r.pick([1, 3, 6])), reach: r.int(0, 3), k: r.int(0, 9) }
  },
  worst(n) { const reach = Math.floor(n / 4); return { lamps: range(0, n).map((i) => (i <= 2 * reach ? 2 : 1)), reach, k: 1000000000 } },
  approaches: [{ code: { js: `
function darkestPlace(lamps, reach, k) {
  const n = lamps.length, sums = [0], light = [];
  for (const lamp of lamps) sums.push(sums[sums.length - 1] + lamp);
  let lo = Infinity;
  for (let i = 0; i < n; i++) {
    light.push(sums[Math.min(n, i + reach + 1)] - sums[Math.max(0, i - reach)]);   //@ light
    lo = Math.min(lo, light[i]);                   //@ begin
  }
  let hi = lo + k;                                 //@ begin
  while (lo < hi) {
    const guess = Math.floor((lo + hi + 1) / 2);   //@ guess
    if (isEnough(light, reach, k, guess)) lo = guess;   //@ yes
    else hi = guess - 1;                           //@ no
  }
  return lo;                                       //@ done
}

function isEnough(light, reach, left, guess) {
  const added = new Array(light.length).fill(0);
  let carry = 0;
  for (let i = 0; i < light.length; i++) {
    if (i > 2 * reach) carry -= added[i - 2 * reach - 1];   //@ out
    const missing = guess - light[i] - carry;      //@ missing
    if (missing <= 0) continue;
    if (missing > left) return false;              //@ short
    left -= missing;                               //@ put
    added[i] = missing;                            //@ put
    carry += missing;                              //@ put
  }
  return true;
}
` } }],
}
