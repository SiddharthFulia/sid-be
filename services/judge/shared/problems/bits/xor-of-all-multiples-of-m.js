// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'very hard',
  sections: ['dp-advanced', 'numbers'],
  call: {
    name: 'checkNumber',
    takes: {
      n: { type: 'long', label: 'Last bottle, n', min: 1, max: 1000000000000000, most: 60 },
      m: { type: 'int', label: 'Every m-th', min: 1, max: 1000, most: 9 },
    },
    gives: 'long',
  },
  examples: [
    { in: { n: 20, m: 3 }, out: 29, why: 'The laboratory gets 3, 6, 9, 12, 15 and 18. One after the other the XOR is 3, 5, 12, 0, 15 and 29. It is larger than n, which is no mistake.' },
    { in: { n: 10, m: 1 }, out: 11, why: 'All ten bottles are tested. The first seven give 0, and 8, 9 and 10 give 11.' },
    { in: { n: 7, m: 8 }, out: 0, why: 'The first bottle for the laboratory would be number 8, and it does not exist.' },
  ],
  hidden: [
    { name: 'One bottle', in: { n: 1, m: 1 }, breaks: 'Stopping before the last bottle. Here it is the only one, and it is tested.', catches: ['Leaves out the last bottle'] },
    { name: 'The last one is tested too', in: { n: 12, m: 4 }, breaks: 'Forgetting n itself. 12 is divisible by 4, and 4 XOR 8 without it gives 12 and not 0.', catches: ['Leaves out the last bottle'] },
    { name: 'Just before a power of two', in: { n: 16, m: 3 }, breaks: 'Counting all numbers that have as many digits as n. 18, 21, 24, 27 and 30 have five digits like 16, but there are no such bottles.', catches: ['Lets in all numbers of the same length'] },
    { name: 'Every fifth of thirty', in: { n: 30, m: 5 }, breaks: 'Taking the quick pattern for 1, 2, 3 and so on, and multiplying by m. XOR cannot be multiplied. Up to 20 both agree by chance, but with 25 they part.', catches: ['Multiplies the XOR of 1, 2, 3 by m'] },
    { name: 'An even number in a drawer', in: { n: 12, m: 2 }, breaks: 'Adding a one for each new digit without asking how many numbers get it. If it is an even number of them, the ones cancel out.', catches: ['Does not ask how many numbers get the one'] },
    { name: 'Only m itself', in: { n: 999, m: 500 }, breaks: 'A count of the multiples that is one too high. 500 fits once into 999, and the next multiple is 1,000.', catches: ['Lets in all numbers of the same length'] },
    { name: 'Beyond 32 bits', size: 4294970000, make: (r, n) => ({ n, m: 1000 }), breaks: 'Calculating with 32 bits. The last bottles have numbers above 4,294,967,296, and their highest place is lost.', catches: ['Works with 32 bits only'] },
    { name: 'Largest size, every bottle', size: 1000000000000000, make: (r, n) => ({ n, m: 1 }), want: ({ n }) => [n, 1, n + 1, 0][n % 4], breaks: 'Going through all bottles. For m = 1 there is a pattern of four, but it does not help for any other m.', catches: ['bottle-by-bottle', 'Works with 32 bits only'] },
    { name: 'Largest size, every thousandth', size: 1000000000000000, make: (r, n) => ({ n, m: 1000 }), breaks: 'Going through the multiples only. That is a trillion numbers still, and the last one of them is n.', catches: ['bottle-by-bottle', 'Leaves out the last bottle', 'Multiplies the XOR of 1, 2, 3 by m'] },
    { name: 'Largest size, every 997th', size: 1000000000000000, make: (r, n) => ({ n: n - r.int(0, Math.min(1000000, n - 1)), m: 997 }), breaks: 'Any short cut that waits for the pattern to come round again. With 997 that takes 997 times as long as without.', catches: ['bottle-by-bottle', 'Lets in all numbers of the same length', 'Does not ask how many numbers get the one'] },
    { name: 'Largest size, every 512th', size: 1000000000000000, make: (r, n) => ({ n: Math.max(1, n - 600), m: 512 }), breaks: 'Remainders that go wrong when m is a power of two. The last nine places of every tested number are zeros.', catches: ['bottle-by-bottle', 'Works with 32 bits only'] },
  ],
  random: (r, n) => ({ n: n || r.int(1, r.pick([12, 60, 60])), m: n ? r.int(1, 1000) : r.int(1, 9) }),
  worst: (n) => ({ n, m: 1 + (n % 7) }),
  approaches: [{ code: { js: `
function oddSum(count, below, top) {
  let rest = 0, odd = 0;
  while (true) {
    if (count % 4 > 1) odd += Math.floor(top / below) % 2;  //@ whole
    odd += (count % 2) * (Math.floor(rest / below) % 2);  //@ whole
    top %= below;                                //@ whole
    rest %= below;                               //@ whole
    const height = top * count + rest;           //@ whole
    if (height < below) return odd % 2 === 1;
    count = Math.floor(height / below);          //@ turn
    rest = height % below;                       //@ turn
    [top, below] = [below, top];                 //@ turn
  }
}

function checkNumber(n, m) {
  let check = 0;                                 //@ begin
  for (let worth = 1; worth <= n; worth *= 2) {
    if (oddSum(Math.floor(n / m) + 1, worth, m)) {  //@ ask
      check += worth;                            //@ set
    }
  }
  return check;                                  //@ end
}
` } }],
}
