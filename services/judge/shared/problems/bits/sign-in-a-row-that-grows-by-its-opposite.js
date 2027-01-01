// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'isPainted',
    takes: { place: { type: 'long', label: 'Number of the stone', min: 0, max: 1000000000000000, most: 63 } },
    gives: 'bool',
  },
  examples: [
    { in: { place: 37 }, out: true, why: 'Stone 37 is laid when 32 stones lie there. It is the copy of stone 37 − 32 = 5. Stone 5 is bare, so stone 37 is painted.' },
    { in: { place: 5 }, out: false, why: 'The row begins with bare, painted, painted, bare, painted, bare. The last of these has the number 5, because counting begins with 0.' },
    { in: { place: 2 }, out: true, why: 'When stones 0 and 1 lie there, both are copied and swapped. Stone 2 is the copy of stone 0, which is bare.' },
    { in: { place: 0 }, out: false, why: 'The very first stone is bare.' },
  ],
  cases: [
    { name: 'The second stone', in: { place: 1 } },
    { name: 'The last stone of the first line', in: { place: 7 } },
    { name: 'The first stone of a new copy', in: { place: 32 } },
    { name: 'The last stone before a new copy', in: { place: 63 } },
    { name: 'An even number of swaps, far away', in: { place: 1023 } },
    { name: 'An odd number of swaps, far away', in: { place: 2047 } },
    { name: 'Stone 100,000', in: { place: 100000 } },
    { name: 'Stone 65,537', in: { place: 65537 } },
  ],
  large: [10000000000, 1000000000000, 1000000000000000],
  random: (r, n) => ({ place: n ? r.int(Math.ceil(n / 2), n) : r.int(0, 63) }),
  worst: (n) => ({ place: n }),
  approaches: [{ code: { js: `
function isPainted(place) {
  let painted = false;           //@ begin
  while (place > 0) {
    if (place % 2 === 1) {
      painted = !painted;           //@ one
    }
    place = Math.floor(place / 2);   //@ next
  }
  return painted;                //@ done
}
` } }],
}
