// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LEAST = -56
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const MIDDLES = range(16, 64).flatMap((m) => [2, 3, 4].filter((e) => (m * 2 ** e + 2 ** (e - 1)) % 10 === 0 || (m > 32 && (m * 2 ** e - 2 ** (e - 1)) % 10 === 0)).map((e) => ({ m, e, places: m < 32 ? 5 : 6 })))
export default {
  level: 'very hard',
  sections: ['bits'],
  call: {
    name: 'shortestText',
    takes: {
      m: { type: 'int', label: 'Factor m', min: 1, max: 16777215, most: 63 },
      e: { type: 'int', label: 'Exponent e', min: LEAST, max: 36, most: 8 },
      places: { type: 'int', label: 'Binary places of m', min: 5, max: 24, most: 6 },
    },
    gives: 'string',
    valid: ({ m, e, places }) => (m >= 2 ** places ? `With ${places} binary places m is at most ${2 ** places - 1}.` : m < 2 ** (places - 1) && e > LEAST ? `With ${places} binary places m is at least ${2 ** (places - 1)}.` : undefined),
  },
  examples: [
    { in: { m: 21, e: -5, places: 5 }, out: '0.66', why: 'Stored is 21 / 32 = 0.65625. All decimals between 0.640625 and 0.671875 lead there. With one digit there is none, with two there are 0.65 and 0.66, and 0.66 is nearer.' },
    { in: { m: 16, e: 5, places: 5 }, out: '510', why: 'Stored is 512. The next ones are 496 and 544, because below a power of two the gap is half as large. So 500 already leads to 496, but 510 fits.' },
    { in: { m: 18, e: 2, places: 5 }, out: '70', why: '70 lies exactly in the middle between 68 and 72. It becomes 72, since 18 is even and 17 is not.' },
  ],
  hidden: [
    { name: 'The largest number of all', in: { m: 16777215, e: 36, places: 24 }, breaks: 'An overflow beyond 64 bits, or returning only the digits that were found. Ten zeros belong behind them.', catches: ['Forgets the zeros of large numbers'] },
    { name: 'The middle belongs to it', in: { m: 22, e: 2, places: 5 }, breaks: 'Leaving out the ends of the piece. 90 is the middle between 88 and 92, and 22 is even.', catches: ['Leaves out the ends of the piece'] },
    { name: 'The middle belongs to it, with 24 places', in: { m: 15470542, e: 2, places: 24 }, breaks: 'Comparing with < only. 61882170 is the exact middle and becomes the stored number, so the last digit is a 0.', catches: ['Leaves out the ends of the piece'] },
    { name: 'The middle belongs to the next one', in: { m: 23, e: 2, places: 5 }, breaks: 'Counting the ends always. 90 would become 88, so 92 needs both digits.', catches: ['Counts the ends always'] },
    { name: 'The middle, with 24 places', in: { m: 10138767, e: 2, places: 24 }, breaks: 'The same at the upper end. 40555070 lies exactly in the middle and becomes the next number.', catches: ['Counts the ends always'] },
    { name: 'A power of two, 2048', in: { m: 16, e: 7, places: 5 }, breaks: 'Taking the same gap on both sides. 2000 is nearer, but it becomes 1984.', catches: ['Takes the same room on both sides', 'Takes the nearer one without a look'] },
    { name: 'One sixteenth', in: { m: 32, e: -9, places: 6 }, breaks: '0.062 and 0.063 are equally near. But below the number there is less room, and 0.062 is outside.', catches: ['Takes the nearer one without a look'] },
    { name: 'A power of two far behind the point', in: { m: 16, e: -16, places: 5 }, breaks: 'Checking only the decimal that is nearest. Here it lies outside, and the one above does it with the same digits.', catches: ['Takes the same room on both sides', 'Takes the nearer one without a look'] },
    { name: 'Three eighths', in: { m: 24, e: -6, places: 5 }, breaks: 'Rounding 0.375 up. 0.37 and 0.38 are equally near and both inside, so the smaller one counts.', catches: ['Takes the larger of two equally near'] },
    { name: 'Equally near, with 24 places', in: { m: 12718605, e: -2, places: 24 }, breaks: 'Rounding 3179651.25 up, or cutting it to seven digits. Eight are needed here.', catches: ['Takes the larger of two equally near'] },
    { name: 'The smallest number of all', in: { m: 1, e: LEAST, places: 24 }, breaks: 'Treating m as if it always had all places. Here the piece reaches from half of the number to one and a half.' },
    { name: 'Smallest exponent, 6 places', in: { m: 32, e: LEAST, places: 6 }, breaks: 'Halving the gap below every power of two. At the smallest exponent the numbers below are not closer together.', catches: ['Halves the gap at the smallest exponent too'] },
    { name: 'What a float makes of 0.1', in: { m: 13421773, e: -27, places: 24 }, breaks: 'Writing the number as it is, or with a fixed number of digits. It is 0.100000001490116119384765625.' },
    { name: 'A large power of two', in: { m: 8388608, e: 33, places: 24 }, breaks: 'Calculating with usual numbers in JavaScript. 2⁵⁶ is there exactly, but its neighbours in the middle of the gaps need more care.', catches: ['Takes the same room on both sides', 'Forgets the zeros of large numbers'] },
    { name: 'Any number, 24 places', size: 24, make: 'random', breaks: 'Cutting digits off where the next number up is nearer, or an overflow in 32 bits.', catches: ['Cuts the digits off'] },
  ],
  random: (r, size) => {
    if (!size && r.chance(0.5)) return r.pick([r.pick(MIDDLES), r.pick(MIDDLES), { m: 2 * r.int(8, 15) + 1, e: -2, places: 5 }, { m: 4 * r.int(4, 7) + 2, e: -3, places: 5 }, { m: 2 * r.int(16, 31) + 1, e: -2, places: 6 }, { m: 24, e: -6, places: 5 }])
    const places = size ? clamp(size, 5, 24) : r.int(5, 6), e = size ? r.int(LEAST, 36) : r.int(-8, 8)
    return { m: !size && r.chance(0.3) ? 2 ** (places - 1) : r.int(2 ** (places - 1), 2 ** places - 1), e, places }
  },
  worst: (n) => { const places = clamp(n, 5, 24); return { m: 2 ** places - 1, e: LEAST, places } },
  approaches: [{ code: { js: `
function shortestText(m, e, places) {
  const up = 2n ** BigInt(Math.max(e, 0)), even = m % 2 === 0;
  let unit = 4n * 2n ** BigInt(Math.max(-e, 0)), rest = 4n * BigInt(m) * up;   //@ begin
  let above = 2n * up;                   //@ begin
  let below = m === 2 ** (places - 1) && e > -56 ? up : above;   //@ begin
  let text = '', place = 0;
  while (unit <= (rest + above) / 10n) { // the first place
    unit *= 10n;
    place++;
  }
  for (;;) {
    let digit = rest / unit;             //@ digit
    rest %= unit;                        //@ digit
    const low = rest < below || (even && rest === below);
    const high = rest + above > unit || (even && rest + above === unit);
    if (low || high) {
      if (high && (!low || 2n * rest > unit)) digit++;
      return text + digit + '0'.repeat(place);   //@ end
    }
    text += digit;                       //@ write
    if (place > 0) {
      place--;                           //@ smaller
      unit /= 10n;                       //@ smaller
    } else {
      if (!text.includes('.')) text += '.';
      rest *= 10n;                       //@ finer
      above *= 10n;                      //@ finer
      below *= 10n;                      //@ finer
    }
  }
}
` } }],
}
