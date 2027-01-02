// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function powersUpTo(most, k) {
  const out = []
  for (let root = 1; ; root++) {
    let power = 1
    for (let i = 0; i < k && power <= most; i++) power *= root
    if (power > most) return out
    out.push(power)
    if (most === 1) return out
  }
}
function bySieve({ cards, k }) {
  const top = Math.max(...range(0, Math.ceil(cards.length / 5000)).map((i) => Math.max(...cards.slice(5000 * i, 5000 * i + 5000)))), often = new Float64Array(top + 1), rad = new Float64Array(top + 1).fill(1), group = new Float64Array(top + 1)
  for (const card of cards) often[card]++
  for (let p = 2; p <= top; p++) if (rad[p] === 1) for (let m = p; m <= top; m += p) rad[m] *= p
  const steps = powersUpTo(top, k), covered = new Uint8Array(top + 1)
  for (const step of steps.slice(1)) for (let m = step; m <= top; m += step) covered[m] = 1
  for (let s = 1; s <= top; s++) if (!covered[s]) for (const step of steps) { if (s * step > top) break; group[s] += often[s * step] }
  let pairs = 0
  for (let s = 1; s <= top; s++) {
    if (!group[s]) continue
    let partner = 1 / s
    for (let i = 0; i < k && partner <= top + 1; i++) partner *= rad[s]
    partner = Math.round(partner)
    if (partner === s) pairs += (group[s] * (group[s] - 1)) / 2
    else if (partner > s && partner <= top) pairs += group[s] * group[partner]
  }
  return pairs
}
const LONG = 100000, TOP = 100000
export default {
  level: 'hard',
  sections: ['numbers', 'number-theory'],
  call: {
    name: 'winningPairs',
    takes: {
      cards: { type: 'int[]', label: 'Numbers on the cards', min: 1, max: TOP, least: 2, upTo: LONG, most: 8 },
      k: { type: 'int', label: 'How many equal factors', min: 2, max: 100 },
    },
    gives: 'long',
  },
  examples: [
    { in: { cards: [4, 2, 16, 27, 5, 108, 1], k: 3 }, out: 5, why: '4 · 2 = 8, 4 · 16 = 64, 27 · 1 = 27, 2 · 108 = 216 and 16 · 108 = 1,728. These are the cubes of 2, 4, 3, 6 and 12. Nothing here turns 5 into a cube.' },
    { in: { cards: [6, 24, 6, 5], k: 2 }, out: 3, why: '6 · 24 = 144 is a square, and it counts for both cards with a 6. The two sixes together make 36.' },
    { in: { cards: [25, 125, 25, 5], k: 4 }, out: 2, why: '25 · 25 and 125 · 5 are both 625, which is 5 · 5 · 5 · 5.' },
  ],
  hidden: [
    { name: 'Two ones', in: { cards: [1, 1], k: 2 }, breaks: 'Counting a card with itself. One pair wins here, 1 · 1, and not three.', catches: ['Counts a card with itself'] },
    { name: 'Nobody wins', in: { cards: [2, 5, 6, 7], k: 2 }, breaks: 'Counting a card with itself. 2 · 2 would be a square, but there is only one card with a 2.', catches: ['Counts a card with itself'] },
    { name: 'Complete cubes', in: { cards: [8, 27, 64, 3, 125], k: 3 }, breaks: 'Asking for three more of a prime that is complete already. 8 · 27 needs nothing else, as nothing is left over.', catches: ['Fills up primes that are complete', 'Trusts a root with decimals'] },
    { name: 'The same left over', in: { cards: [2, 2, 16, 54], k: 3 }, breaks: 'Pairing cards that have the same left over. That is right for squares, but 2 · 2 is no cube.', catches: ['Pairs cards with equal leftovers'] },
    { name: 'Three times the same card', in: { cards: [7, 7, 28, 7], k: 2 }, breaks: 'Keeping the numbers in a set. Three visitors have a 7, and all six pairs win.', catches: ['Counts equal numbers only once'] },
    { name: 'Half is missing', in: { cards: [9, 36, 9, 4, 12], k: 4 }, breaks: 'Mixing up a partner and the card itself. What 9 needs is a 9, and 36 needs another 36, which is not there.', catches: ['Counts a card with itself'] },
    { name: 'Products of a thousand', in: { cards: [10, 20, 100, 50, 25, 40], k: 3 }, breaks: 'Asking whether the cube root has decimals. For 1,000 a computer gets 9.999999999999998.', catches: ['Trusts a root with decimals'] },
    { name: 'A partner far too large', in: { cards: [83883, 3251], k: 4 }, breaks: 'Working out the partner in 32 bits. 3,251 needs 3,251 · 3,251 · 3,251, and without the upper bits that becomes 83,883.', catches: ['Lets the partner run over'] },
    { name: 'Partners with many digits', in: { cards: [59729, 27067, 59729], k: 13 }, breaks: 'Working out the partner in 32 bits. The twelfth power of 27,067 has 54 digits, and its last 32 bits are 59,729.', catches: ['Lets the partner run over'] },
    { name: 'A hundred factors', in: { cards: [1, 71095, 1, 2, 31015, 1, 65536], k: 100 }, breaks: 'Filling up 31,015 to a 100th power in 32 bits. Its partner has more than 400 digits, and 71,095 is left of them. Only the ones win.', catches: ['Lets the partner run over'] },
    { name: 'The largest numbers', in: { cards: [100000, 10, 99991, 100000, 99991, 90000], k: 2 }, breaks: 'A table that ends one number too early. 100,000 times 100,000 is a square, and so is 100,000 · 10.', catches: ['Counts equal numbers only once'] },
    { name: 'Largest size, by chance', size: LONG, make: 'random', want: bySieve, breaks: 'Looking at all pairs, or trying all squares up to 10 billion for each card.', catches: ['all-pairs', 'every-power'] },
    { name: 'Largest size, only ones', size: LONG, make: (r, n) => ({ cards: Array(n).fill(1), k: 2 }), want: ({ cards }) => (cards.length * (cards.length - 1)) / 2, breaks: 'Counting in 32 bits. All 4,999,950,000 pairs win.', catches: ['all-pairs', 'Counts in 32 bits'] },
    { name: 'Largest size, large cards', size: LONG, make: (r, n) => ({ cards: r.list(n, () => (r.chance(0.8) ? r.int(1, 316) ** 2 : r.pick([30030, 39270, 43890, 46410, 51870, 53130, 62790, 67830, 99990, 99991]))), k: 2 }), want: bySieve, breaks: 'Going through every root for each card. Up to 100,000 squares are tried here, and only few of them fit.', catches: ['all-pairs', 'every-power', 'Counts in 32 bits'] },
    { name: 'Largest size, seventh powers', size: LONG, make: (r, n) => ({ cards: r.list(n, () => { const two = r.int(0, 16), three = r.int(0, Math.floor(Math.log(TOP / 2 ** two) / Math.log(3) + 1e-9)); return 2 ** two * 3 ** three }), k: 7 }), want: bySieve, breaks: 'Looking at all pairs. Only 2 and 3 are in the cards, so very many of them fit together.', catches: ['all-pairs', 'Pairs cards with equal leftovers'] },
  ],
  random: (r, n = 0) => {
    if (n) return { cards: r.list(n, () => (r.chance(0.7) ? r.int(1, TOP) : r.int(1, 300))), k: 2 }
    const k = r.pick([2, 2, 3, 3, 3, 4, 5]), some = { 2: [1, 2, 3, 6, 8, 9, 12, 18, 24, 50], 3: [1, 2, 3, 4, 8, 9, 12, 16, 18, 27, 36, 54], 4: [1, 2, 4, 8, 9, 16, 27, 32, 48], 5: [1, 2, 4, 8, 16, 32, 64, 3, 81] }[k]
    return { cards: r.list(r.int(2, 8), () => (r.chance(0.1) ? r.int(1, 1000) : r.pick(some))), k }
  },
  worst: (n) => ({ cards: range(0, n).map((i) => 1 + ((7 * i) % n)), k: 2 }),
  approaches: [{ code: { js: `
function smallestPrimes(top) {
  const smallest = Int32Array.from({ length: top + 1 }, (_, x) => x);
  for (let p = 2; p * p <= top; p++) {
    if (smallest[p] !== p) continue;
    for (let multiple = p * p; multiple <= top; multiple += p) {
      if (smallest[multiple] === multiple) smallest[multiple] = p;
    }
  }
  return smallest;
}

function winningPairs(cards, k) {
  const top = cards.reduce((a, b) => Math.max(a, b));              //@ begin
  const smallest = smallestPrimes(top), seen = new Map();          //@ begin
  let count = 0;                                   //@ begin
  for (const card of cards) {
    let rest = card, left = 1, partner = 1;        //@ reduce
    while (rest > 1) {                             //@ reduce
      const p = smallest[rest];
      let e = 0;
      while (rest % p === 0) {
        rest /= p;
        e++;
      }
      e %= k;
      if (e > 0) {
        left *= p ** e;
        for (; e < k && partner <= top; e++) partner *= p;   // a larger one is on no card
      }
    }
    count += seen.get(partner) ?? 0;               //@ look
    seen.set(left, (seen.get(left) ?? 0) + 1);     //@ keep
  }
  return count;                                    //@ end
}
` } }],
}
