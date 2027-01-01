// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'bowsFromLastPack',
    takes: {
      a: { type: 'int', label: 'Boxes in a box, a', min: 1, max: 1000000000, most: 9 },
      n: { type: 'long', label: 'Sizes, n', min: 1, max: 1000000000000000, most: 60 },
      m: { type: 'int', label: 'Bows in a pack, m', min: 1, max: 90000000, most: 999 },
    },
    gives: 'int',
  },
  examples: [
    { in: { a: 3, n: 5, m: 16 }, out: 9, why: '1 + 3 + 9 + 27 + 81 is 121. Seven packs of 16 are 112 bows, and 9 come out of the eighth.' },
    { in: { a: 2, n: 3, m: 10 }, out: 7, why: '1 + 2 + 4 = 7. The first pack is enough.' },
    { in: { a: 4, n: 4, m: 5 }, out: 0, why: '1 + 4 + 16 + 64 is 85, exactly 17 packs of 5. Nothing is left in an open pack.' },
    { in: { a: 1, n: 8, m: 5 }, out: 3, why: 'In each box lies only one other. That makes 8 boxes, one pack and 3 bows more.' },
  ],
  cases: [
    { name: 'A single box', in: { a: 7, n: 1, m: 5 } },
    { name: 'One box, and packs with one bow', in: { a: 5, n: 1, m: 1 } },
    { name: 'One box in each, very deep', in: { a: 1, n: 1000, m: 7 } },
    { name: 'a - 1 and m share a factor', in: { a: 7, n: 6, m: 9 } },
    { name: 'The next size would fill all packs', in: { a: 2, n: 8, m: 16 } },
    { name: 'a is a multiple of m', in: { a: 12, n: 5, m: 4 } },
    { name: 'A number made of nineteen ones', in: { a: 10, n: 19, m: 1000003 } },
    { name: 'Odd at each halving', in: { a: 987654321, n: 63, m: 89999999 } },
    { name: 'The largest a', in: { a: 1000000000, n: 2, m: 90000000 } },
    { name: 'The largest product of two rests', in: { a: 89999999, n: 7, m: 90000000 } },
  ],
  large: [1000, 1000000, 1000000000000000],
  random: (r, n) => (n ? { a: r.int(2, 1000000000), n: r.int(Math.floor(n / 2), n), m: r.int(80000000, 90000000) } : { a: r.int(1, 9), n: r.int(1, 12), m: r.int(1, 60) }),
  worst: (n) => ({ a: 987654321, n, m: 89999999 }),
  approaches: [{ code: { js: `
function bowsFromLastPack(a, n, m) {
  const inEach = a % m;
  function count(sizes) {
    if (sizes === 1) return [1 % m, inEach];             //@ one
    const [half, step] = count(Math.floor(sizes / 2));   //@ half
    let sum = half * (1 + step) % m;   //@ double
    let power = step * step % m;       //@ double
    if (sizes % 2 === 1) {
      sum = (1 + inEach * sum) % m;    //@ more
      power = power * inEach % m;      //@ more
    }
    return [sum, power];
  }
  return count(n)[0];                  //@ end
}
` } }],
}
