// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['dp-advanced', 'bits'],
  call: {
    name: 'lostStarts',
    takes: {
      bowls: { type: 'int', label: 'Bowls', min: 1, max: 100, most: 6 },
      most: { type: 'long', label: 'Most peas in a bowl', min: 1, max: 1000000000000000, most: 31 },
    },
    gives: 'int',
  },
  examples: [
    { in: { bowls: 3, most: 5 }, out: 28, why: 'One way is all empty. In 15 ways two bowls are equal and the third is empty. The other 12 are the six orders of 1, 2, 3 and the six orders of 1, 4, 5.' },
    { in: { bowls: 4, most: 2 }, out: 21, why: 'With up to 2 peas the bowls have to go in pairs: an even number of ones, and an even number of twos. That leaves 1 way without a pea, 12 with one pair, and 8 with two.' },
    { in: { bowls: 5, most: 12 }, out: 23221, why: 'There are 371,293 ways to fill five bowls. About one in sixteen is lost for the child who begins.' },
  ],
  hidden: [
    { name: 'One bowl', in: { bowls: 1, most: 6 }, breaks: 'Going on to smaller digits with a single bowl at the limit. Only the empty bowl is lost for the one who begins.', catches: ['Goes on with an odd number at the limit'] },
    { name: 'Two bowls', in: { bowls: 2, most: 9 }, breaks: 'Forgetting that both bowls may be full. They have to be equal, and there are 10 ways for that, from 0 and 0 to 9 and 9.', catches: ['Forgets that all bowls may be at the limit'] },
    { name: 'One pea at most', in: { bowls: 5, most: 1 }, breaks: 'Forgetting that the number of ones has to be even. With one, three or five peas the child who begins wins, and 16 of the 32 ways are left.', catches: ['Forgets that the ones have to cancel'] },
    { name: 'A limit of only ones', in: { bowls: 4, most: 7 }, breaks: 'Letting each bowl choose freely. Three bowls may hold anything, and then the fourth one is fixed.', catches: ['Lets every bowl below the limit choose freely'] },
    { name: 'One digit of the limit is a 1', in: { bowls: 3, most: 8 }, breaks: 'Rounding the limit up to 15. A bowl with the 8 in it has no room for anything more.', catches: ['Rounds the limit up to a full set of digits'] },
    { name: 'Two bowls at the limit, two below', in: { bowls: 4, most: 12 }, breaks: 'Counting fillings with one or three bowls that reach 8. The ones in that column would not cancel out.', catches: ['Forgets that the ones have to cancel'] },
    { name: 'Two bowls, largest limit', size: 1000000000000000, make: (r, n) => ({ bowls: 2, most: n }), want: () => 993000008, breaks: 'A loop over the numbers of peas. The answer is one more than the limit, and then the remainder.', catches: ['every-xor', 'Forgets that all bowls may be at the limit'] },
    { name: 'Three bowls, largest limit', size: 1000000000000000, make: (r, n) => ({ bowls: 3, most: n }), want: () => 55310993, breaks: 'Going on after the first digit with an odd number of bowls. All three would have a one there.', catches: ['every-xor', 'Goes on with an odd number at the limit'] },
    { name: 'A hundred bowls, 50,000 peas', size: 50000, make: (r, n) => ({ bowls: 100, most: n }), want: () => 141975351, breaks: 'Counting for every single XOR value. 65,536 of them times 50,001 numbers of peas, and that for each bowl.', catches: ['every-xor'] },
    { name: 'A hundred bowls, limit of only ones', size: 562949953421311, make: (r, n) => ({ bowls: 100, most: n }), want: () => 746667025, breaks: 'Multiplying remainders as rounded numbers. The product of two of them has up to 18 digits.', catches: ['every-xor', 'Multiplies with rounded numbers'] },
    { name: 'A hundred bowls, a single one', size: 562949953421312, make: (r, n) => ({ bowls: 100, most: n }), want: () => 782571969, breaks: 'Rounding the limit up. It is only one more than before, and each new filling has a bowl with exactly this number in it.', catches: ['every-xor', 'Rounds the limit up to a full set of digits'] },
    { name: 'Ninety-nine bowls, largest limit', size: 1000000000000000, make: (r, n) => ({ bowls: 99, most: n }), want: () => 288960357, breaks: 'Adding the filling in which all bowls are at the limit. With an odd number of bowls that one is won.', catches: ['every-xor', 'Goes on with an odd number at the limit'] },
    { name: 'Largest size', size: 1000000000000000, make: (r, n) => ({ bowls: 100, most: n }), want: () => 795550477, breaks: 'A table over XOR values. It would need entries for more than a million billion numbers.', catches: ['every-xor', 'Forgets that the ones have to cancel'] },
  ],
  random: (r, n) => (n ? { bowls: r.int(1, Math.min(100, n)), most: r.int(Math.max(1, n >> 1), n) } : { bowls: r.int(1, 6), most: r.int(1, 15) }),
  worst: (n) => ({ bowls: Math.min(100, n), most: n }),
  approaches: [{ code: { js: `
function lostStarts(bowls, most) {
  const P = 1000000007n, limit = BigInt(most);
  let choose = [1n];                                  // ways to pick k of the bowls
  for (let i = 0; i < bowls; i++) {
    choose = [...choose, 0n].map((x, k) => (k ? x + choose[k - 1] : x) % P);   //@ choose
  }
  let sum = 0n;
  for (let b = 49n; b >= 0n; b--) {
    if ((limit >> b & 1n) === 0n) continue;
    const free = 1n << b, low = (limit & (free - 1n)) + 1n;   //@ place
    const at = [1n];                                  // at[j]: j bowls at the limit
    for (let j = 0; j < bowls; j++) at.push(at[j] * low % P);
    let loose = 1n;                                   // free to the power of k - 1
    for (let k = 1; k <= bowls; k++) {                // k bowls fall below the limit
      if ((bowls - k) % 2 === 0) {
        sum = (sum + choose[k] * loose % P * at[bowls - k]) % P;   //@ add
      }
      loose = loose * free % P;
    }
    if (bowls % 2 === 1) return Number(sum);          //@ odd
  }
  return Number((sum + 1n) % P);                      //@ all
}
` } }],
}
