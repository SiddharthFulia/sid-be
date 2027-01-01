// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['backtracking', 'number-theory'],
  call: {
    name: 'longestPiece',
    takes: {
      a: { type: 'long', label: 'First rope', min: 1, max: 1000000000000000, most: 99 },
      b: { type: 'long', label: 'Second rope', min: 1, max: 1000000000000000, most: 99 },
    },
    gives: 'long',
  },
  examples: [
    { in: { a: 96, b: 42 }, out: 6, why: 'Pieces of 6 fit 16 times into the first rope and 7 times into the second. Nothing longer fits into both.' },
    { in: { a: 48, b: 72 }, out: 24, why: '2 pieces and 3 pieces. The first rope may be the shorter one.' },
    { in: { a: 45, b: 15 }, out: 15, why: 'The short rope can stay whole, because 15 fits 3 times into 45.' },
    { in: { a: 25, b: 9 }, out: 1, why: 'No length above 1 divides both, so only pieces of 1 centimetre are left.' },
  ],
  cases: [
    { name: 'Two equal ropes', in: { a: 36, b: 36 } },
    { name: 'The shortest ropes', in: { a: 1, b: 1 } },
    { name: 'One centimetre and a long rope', in: { a: 1, b: 90 } },
    { name: 'Neighbouring numbers', in: { a: 55, b: 56 } },
    { name: 'Powers of two', in: { a: 1024, b: 768 } },
    { name: 'The short rope fits exactly', in: { a: 7, b: 91 } },
    { name: 'Each remainder is as large as it can be', in: { a: 46368, b: 28657 } },
    { name: 'Above 32 bits', in: { a: 3000000000, b: 6000000000 } },
    { name: 'The longest ropes', in: { a: 1000000000000000, b: 1000000000000000 } },
  ],
  large: [1000, 1000000, 1000000000000000],
  random(r, n) {
    const shared = n ? r.int(1, Math.floor(Math.sqrt(n))) : r.pick([1, 2, 3, 4, 6, 8, 9, 12]), most = n ? Math.floor(n / shared) : 8
    return { a: shared * r.int(1, most), b: shared * r.int(1, most) }
  },
  worst: (n) => ({ a: n, b: n - 1 }),
  approaches: [{ code: { js: `
function longestPiece(a, b) {
  while (b !== 0) {
    const rest = a % b;      //@ divide
    a = b;                   //@ move
    b = rest;                //@ move
  }
  return a;                  //@ end
}
` } }],
}
