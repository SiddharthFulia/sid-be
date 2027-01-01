// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'driveOn',
    takes: { digits: { type: 'int[]', label: 'Digits', min: 0, max: 9, least: 1, upTo: 100000, most: 9 } },
    gives: 'int[]',
    valid: ({ digits }) => (digits.length > 1 && digits[0] === 0 ? 'Digits: only the number 0 may begin with a 0.' : undefined),
  },
  examples: [
    { in: { digits: [3, 8, 1, 9, 9] }, out: [3, 8, 2, 0, 0], why: 'The two 9s turn on to 0, and the wheel before them goes from 1 to 2. The 3 and the 8 do not move.' },
    { in: { digits: [4, 0, 7] }, out: [4, 0, 8], why: 'The usual case: only the last wheel moves.' },
    { in: { digits: [9, 9, 9] }, out: [1, 0, 0, 0], why: 'All wheels turn on to 0, and a new one with a 1 comes in front. The answer has one digit more.' },
    { in: { digits: [0] }, out: [1], why: 'A brand new car drives its first kilometre.' },
  ],
  cases: [
    { name: 'A single 9', in: { digits: [9] } },
    { name: 'A single 8', in: { digits: [8] } },
    { name: 'A 9 at the front stays', in: { digits: [9, 9, 0] } },
    { name: 'A 9 in the middle stays', in: { digits: [2, 9, 4] } },
    { name: 'All but the first are 9', in: { digits: [1, 9, 9, 9] } },
    { name: 'A 0 before the 9', in: { digits: [5, 0, 9] } },
    { name: 'Too long for 53 bits', in: { digits: [9, 0, 0, 7, 1, 9, 9, 2, 5, 4, 7, 4, 0, 9, 9, 2] } },
    { name: 'Too long for 64 bits', in: { digits: [1, 8, 4, 4, 6, 7, 4, 4, 0, 7, 3, 7, 0, 9, 5, 5, 1, 6, 1, 5] } },
    { name: 'Thirty digits', in: { digits: [7, 3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5, 8, 9, 7, 9, 3, 2, 3, 8, 4, 6, 2, 6, 4, 3, 3, 8, 9, 9] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 8)) => { const nines = r.chance(0.6) ? r.int(0, n) : 0; return { digits: r.list(n, (i) => (i >= n - nines ? 9 : i === 0 ? r.int(1, 9) : r.int(0, 9))) } },
  worst: (n) => ({ digits: Array(n).fill(9) }),
  approaches: [{ code: { js: `
function driveOn(digits) {
  for (let i = digits.length - 1; i >= 0; i--) {   //@ begin
    if (digits[i] < 9) {
      digits[i]++;                                 //@ stop
      return digits;                               //@ stop
    }
    digits[i] = 0;                                 //@ turn
  }
  return [1, ...digits];                           //@ grow
}
` } }],
}
