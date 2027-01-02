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
  hidden: [
    { name: 'The second stone', in: { place: 1 }, breaks: 'Code that counts the stones from 1.', catches: ['Counts the stones from 1'] },
    { name: 'The last stone of the first line', in: { place: 7 }, breaks: 'Code that counts the stones from 1.', catches: ['Counts the stones from 1'] },
    { name: 'The first stone of a new copy', in: { place: 32 }, breaks: 'Code that lets bare and painted take turns.', catches: ['Lets bare and painted take turns', 'Swaps at every digit, also at a 0'] },
    { name: 'The last stone before a new copy', in: { place: 63 }, breaks: 'Code that lets bare and painted take turns, or that counts the stones from 1.', catches: ['Lets bare and painted take turns', 'Counts the stones from 1'] },
    { name: 'An even number of swaps, far away', in: { place: 1023 }, breaks: 'Code that lets bare and painted take turns, or that counts the stones from 1.', catches: ['Lets bare and painted take turns', 'Counts the stones from 1'] },
    { name: 'An odd number of swaps, far away', in: { place: 2047 }, breaks: 'Code that counts the stones from 1.', catches: ['Counts the stones from 1'] },
    { name: 'Stone 100,000', in: { place: 100000 }, breaks: 'Code that swaps at every digit, also at a 0.', catches: ['Swaps at every digit, also at a 0'] },
    { name: 'Stone 65,537', in: { place: 65537 }, breaks: 'Code that swaps at every digit, also at a 0.', catches: ['Lets bare and painted take turns', 'Swaps at every digit, also at a 0', 'Counts the stones from 1'] },
    { name: 'One stone far beyond 2 billion', size: 2147483648, make: () => ({ place: 2147483648 }), want: () => true, breaks: 'Code that cuts large numbers down to 32 bits. This one turns negative there.', catches: ['lay-the-stones', 'Cuts large numbers down to 32 bits'] },
    { name: 'The same, twice as far', size: 4294967296, make: () => ({ place: 4294967296 }), want: () => true, breaks: 'Code that cuts large numbers down to 32 bits. Nothing but zeros is left of this one.', catches: ['lay-the-stones', 'Cuts large numbers down to 32 bits'] },
    { name: 'Two ones, the higher one far away', size: 1099511627777, make: () => ({ place: 1099511627777 }), want: () => false, breaks: 'Code that cuts large numbers down to 32 bits. It sees only the lower of the two ones.', catches: ['lay-the-stones', 'Cuts large numbers down to 32 bits'] },
    { name: 'Random, size 1,000,000,000,000,000', size: 1000000000000000, make: 'random', breaks: 'Ways that are right but too slow. “Lay all stones up to this one” runs out of memory here.', catches: ['lay-the-stones', 'Swaps at every digit, also at a 0', 'Counts the stones from 1'] },
    { name: 'Hardest, size 1,000,000,000,000,000', size: 1000000000000000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Lay all stones up to this one” runs out of memory here.', catches: ['lay-the-stones'] },
  ],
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
