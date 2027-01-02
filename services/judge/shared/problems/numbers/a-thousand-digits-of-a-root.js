// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 9000000000000000
const wholeRoot = (area) => { let x = Math.floor(Math.sqrt(area)); while (x * x > area) x--; while ((x + 1) * (x + 1) <= area) x++; return x }
const withPoint = (number, digits) => { const t = String(number).padStart(digits + 1, '0'); return digits ? `${t.slice(0, -digits)}.${t.slice(-digits)}` : t }
const answerOf = ({ area, digits }) => {
  const goal = BigInt(area) * 10n ** BigInt(2 * digits)
  let x = BigInt(wholeRoot(area) + 1) * 10n ** BigInt(digits)
  for (;;) { const y = (x + goal / x) / 2n; if (y >= x) return withPoint(x, digits); x = y }
}
export default {
  level: 'very hard',
  sections: ['binary-search', 'number-theory'],
  call: {
    name: 'side',
    takes: {
      area: { type: 'long', label: 'Area', min: 0, max: MOST, most: 9999 },
      digits: { type: 'int', label: 'Digits behind the point', min: 0, max: 35000, most: 4 },
    },
    gives: 'string',
  },
  examples: [
    { in: { area: 30, digits: 2 }, out: '5.47', why: '5.47 · 5.47 = 29.9209 is not too much, 5.48 · 5.48 = 30.0304 is. The root goes on with 5.477, but it is not rounded up.' },
    { in: { area: 361, digits: 3 }, out: '19.000', why: '19 · 19 is exactly 361. The three zeros have to be written.' },
    { in: { area: 103, digits: 2 }, out: '10.14', why: '10.14 · 10.14 = 102.8196, and 10.15 · 10.15 = 103.0225 is already too much.' },
  ],
  hidden: [
    { name: 'No garden at all', in: { area: 0, digits: 3 }, breaks: 'Dividing by a guess that has become 0, or leaving out the zeros.', catches: ['Leaves out zeros at the end'] },
    { name: 'One below a square', in: { area: 35, digits: 0 }, breaks: 'Waiting until the guess stays the same. It jumps between 5 and 6 for ever, and 5 is right.', catches: ['Takes the guess that has risen again', 'Rounds the last digit'] },
    { name: 'One below a square, with a digit', in: { area: 24, digits: 1 }, breaks: 'The same one digit later. 2400 is one less than 49 · 49, so 48 and 49 take turns.', catches: ['Takes the guess that has risen again', 'Rounds the last digit'] },
    { name: 'One above half a hundred', in: { area: 26, digits: 1 }, breaks: '2600 is one less than 51 · 51. And the answer is 5.0, with the zero.', catches: ['Takes the guess that has risen again', 'Takes one step for each doubling', 'Leaves out zeros at the end'] },
    { name: 'A zero right behind the point', in: { area: 101, digits: 2 }, breaks: 'Writing the part behind the point as a number of its own. 10.04 would become 10.4.', catches: ['Loses zeros behind the point'] },
    { name: 'Many zeros behind the point', in: { area: 1000001, digits: 6 }, breaks: 'The same with three zeros. 1000.000499 begins like a whole number.', catches: ['Loses zeros behind the point'] },
    { name: 'Just below a very large square', in: { area: 94868329 ** 2 - 1, digits: 0 }, breaks: 'Trusting the root of the machine. It gives 94868329 exactly, but the real one lies 5 billionths below.', catches: ['Takes the root of the machine', 'Takes the guess that has risen again'] },
    { name: 'Thirty digits', in: { area: 46, digits: 30 }, breaks: 'A usual number. Its digits are right only up to the 15th place.', catches: ['Takes the root of the machine', 'Takes one step for each doubling'] },
    { name: 'Stopped one step too early', in: { area: 5, digits: 8 }, breaks: 'Only one step for each doubling. Here the last digit is too large by 1 then, 8 and not 7.', catches: ['Takes one step for each doubling'] },
    { name: 'A thousand digits', size: 1000, make: (r, n) => ({ area: 132, digits: n }), breaks: 'Every whole number with a fixed size, and again only one step for each doubling.', catches: ['Takes the root of the machine', 'Takes one step for each doubling'] },
    { name: 'Most digits, by chance', size: 35000, make: 'random', want: answerOf, breaks: 'Halving the range. That takes 116,000 products of numbers with 35,000 digits.', catches: ['halve-the-range', 'with-odd-numbers'] },
    { name: 'Most digits, largest area', size: 35000, make: 'worst', want: answerOf, breaks: 'Finding one digit after the other, with a subtraction of long numbers for each try.', catches: ['halve-the-range', 'with-odd-numbers'] },
    { name: 'Most digits, a perfect square', size: 35000, make: (r, n) => ({ area: 94868329 ** 2, digits: n }), want: ({ digits }) => `94868329.${'0'.repeat(digits)}`, breaks: 'Leaving out the zeros because the root is a whole number. 35,000 of them are wanted.', catches: ['Leaves out zeros at the end', 'halve-the-range'], near: ['with-odd-numbers'] },
    { name: 'Most digits, almost a square', size: 35000, make: (r, n) => ({ area: 1000000000001, digits: n }), want: answerOf, breaks: 'Believing that the root is whole as soon as some digits behind the point are 0.', catches: ['Loses zeros behind the point', 'halve-the-range', 'with-odd-numbers'] },
  ],
  random: (r, size) => (size ? { area: r.int(2, MOST), digits: size } : { area: r.pick([r.int(1, 99), r.int(100, 9999), r.int(1, 40) ** 2]), digits: r.int(0, 4) }),
  worst: (n) => ({ area: MOST, digits: n }),
  approaches: [{ code: { js: `
function side(area, digits) {
  if (area === 0) return digits ? '0.' + '0'.repeat(digits) : '0';   //@ zero
  let whole = Math.floor(Math.sqrt(area));
  while (whole * whole > area) whole--;
  while ((whole + 1) * (whole + 1) <= area) whole++;
  const wants = [digits];
  while (wants[0] > 1) wants.unshift((wants[0] + 1) >> 1);
  let guess = BigInt(whole), have = 0;   //@ begin
  for (const want of wants) {
    guess = (guess + 1n) * 10n ** BigInt(want - have) - 1n;   //@ fill
    const goal = BigInt(area) * 10n ** BigInt(2 * want);
    for (;;) {
      const better = (guess + goal / guess) / 2n;   //@ divide
      if (better >= guess) break;
      guess = better;                    //@ better
    }
    have = want;
  }
  const text = String(guess), cut = text.length - digits;
  return digits ? text.slice(0, cut) + '.' + text.slice(cut) : text;   //@ end
}
` } }],
}
