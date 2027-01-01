// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'shownDigit',
    takes: {
      a: { type: 'long', label: 'Factor a', min: 0, max: 1000000000000000, most: 999 },
      b: { type: 'long', label: 'How often, b', min: 0, max: 1000000000000000, most: 20 },
    },
    gives: 'int',
  },
  examples: [
    { in: { a: 7, b: 6 }, out: 9, why: '7 to the power of 6 is 117,649. The 9 on the right is all the display shows.' },
    { in: { a: 12, b: 8 }, out: 6, why: '12 to the power of 8 is 429,981,696. It ends with a 6.' },
    { in: { a: 24, b: 3 }, out: 4, why: '24 · 24 is 576, and 576 · 24 is 13,824.' },
    { in: { a: 5, b: 0 }, out: 1, why: 'Nothing was pressed, so the 1 from the beginning still stands there.' },
  ],
  cases: [
    { name: 'Zero, and nothing pressed', in: { a: 0, b: 0 } },
    { name: 'Zero as a factor', in: { a: 0, b: 4 } },
    { name: 'Pressed once', in: { a: 368, b: 1 } },
    { name: 'Pressed ten times', in: { a: 3, b: 10 } },
    { name: 'Four full rounds', in: { a: 9, b: 16 } },
    { name: 'A factor that ends with a 0', in: { a: 40, b: 7 } },
    { name: 'A result of 17 digits', in: { a: 3, b: 35 } },
    { name: 'A million and two presses', in: { a: 8, b: 1000002 } },
    { name: 'The largest factor', in: { a: 1000000000000000, b: 1 } },
  ],
  large: [1000, 1000000, 1000000000000000],
  random: (r, n) => (n ? { a: r.int(1, 1000000000000000), b: r.int(Math.max(Math.floor(n / 2), n - 999999), n) } : { a: r.int(0, 30), b: r.int(0, 20) }),
  worst: (n) => ({ a: 987654321098767, b: n }),
  approaches: [{ code: { js: `
function shownDigit(a, b) {
  if (b === 0) return 1;               //@ none
  const some = b % 4 || 4;             //@ rest
  let digit = 1;
  for (let i = 0; i < some; i++) {
    digit = digit * (a % 10) % 10;     //@ times
  }
  return digit;                        //@ end
}
` } }],
}
