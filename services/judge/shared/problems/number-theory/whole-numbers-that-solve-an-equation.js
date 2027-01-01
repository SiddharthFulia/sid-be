// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const gcd = (a, b) => (b ? gcd(b, a % b) : a)
export default {
  level: 'medium',
  sections: ['geometry'],
  call: {
    name: 'railsForTrack',
    takes: {
      a: { type: 'int', label: 'First rail, a', min: 1, max: 90000000, most: 12 },
      b: { type: 'int', label: 'Second rail, b', min: 1, max: 90000000, most: 12 },
      c: { type: 'long', label: 'Length of the track, c', min: 1, max: 1000000000000000, most: 60 },
    },
    gives: 'long[]',
  },
  examples: [
    { in: { a: 6, b: 10, c: 48 }, out: [3, 3], why: '3 rails of 6 and 3 rails of 10 are 18 + 30 = 48. Eight rails of 6 would fit too, but that takes more of the first kind.' },
    { in: { a: 6, b: 9, c: 20 }, out: [], why: 'Every track of 6s and 9s has a length that can be divided by 3, and 20 cannot.' },
    { in: { a: 5, b: 7, c: 23 }, out: [], why: 'Take 0, 1, 2, 3 or 4 rails of 5. Then 23, 18, 13, 8 or 3 centimetres are left, and none of these can be divided by 7.' },
    { in: { a: 4, b: 5, c: 30 }, out: [0, 6], why: 'Six rails of 5 fit exactly. Not one of the first kind is needed.' },
  ],
  cases: [
    { name: 'Only the first kind', in: { a: 7, b: 5, c: 21 } },
    { name: 'Too short for any rail', in: { a: 5, b: 7, c: 3 } },
    { name: 'One rail goes into the other', in: { a: 3, b: 12, c: 33 } },
    { name: 'Both rails are alike', in: { a: 8, b: 8, c: 40 } },
    { name: 'The longest track that does not work', in: { a: 7, b: 9, c: 47 } },
    { name: 'One centimetre more', in: { a: 7, b: 9, c: 48 } },
    { name: 'All rails of the first kind but one', in: { a: 5, b: 12, c: 60 } },
    { name: 'A number with sixteen digits', in: { a: 90000000, b: 1, c: 1000000000000000 } },
    { name: 'Two long rails', in: { a: 56789012, b: 89999999, c: 992413203700000 } },
    { name: 'Two long rails and no answer', in: { a: 89999998, b: 90000000, c: 999999999999999 } },
    { name: 'Everything is 1', in: { a: 1, b: 1, c: 1 } },
  ],
  large: [1000, 1000000, 90000000],
  random(r, n) {
    if (!n) return { a: r.int(2, 12), b: r.int(2, 12), c: r.int(5, 60) }
    const a = r.int(1000000, 11000000), b = r.int(Math.ceil(n / 2), n)
    return { a, b, c: a * r.int(0, b - 1) + b * r.int(0, 1000) + r.int(0, 1) }
  },
  worst(n) {
    let a = 11000003
    while (gcd(a, n) > 1) a--
    return { a, b: n, c: a * (n - 1) + n }
  },
  approaches: [{ code: { js: `
function railsForTrack(a, b, c) {
  let big = b, small = a, u = 0, v = 1;             //@ start
  while (small > 0) {
    const times = Math.floor(big / small);
    [big, small] = [small, big - times * small];    //@ divide
    [u, v] = [v, u - times * v];                    //@ divide
  }
  if (c % big !== 0) return [];        //@ common
  const step = b / big;                //@ step
  // Take off full steps before multiplying, or the product gets too long.
  const first = (c / big) % step * ((u + step) % step);   //@ first
  const x = first % step;              //@ least
  const left = c - a * x;              //@ rest
  return left < 0 ? [] : [x, left / b];             //@ rest
}
` } }],
}
