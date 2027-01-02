// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'sumOfPieces',
    takes: { digits: { type: 'string', label: 'Digits on the strip', least: 1, upTo: 200000, most: 5, letters: '0-9', lettersSay: 'only digits from 0 to 9' } },
    gives: 'int',
  },
  examples: [
    { in: { digits: '3052' }, out: 3506, why: 'The pieces are 3, 0, 5, 2, then 30, 05, 52, then 305, 052 and 3052. That is 10 + 87 + 357 + 3,052 = 3,506.' },
    { in: { digits: '77' }, out: 91, why: 'There are two pieces with a single 7, and both count: 7 + 7 + 77 = 91.' },
    { in: { digits: '090' }, out: 198, why: '0 + 9 + 0, then 09 and 90, then 090. So 9 and 90 each come twice.' },
  ],
  hidden: [
    { name: 'A single digit', in: { digits: '8' }, breaks: 'Counting the places from 0. Then the first digit belongs to no piece at all, and 0 comes out instead of 8.', catches: ['Counts places from 0'] },
    { name: 'Zeros in front and behind', in: { digits: '0060' }, breaks: 'Leaving out pieces that begin with a zero. 06, 006, 060 and 0060 are pieces too.', catches: ['Leaves out pieces with a zero in front', 'Counts equal numbers once'] },
    { name: 'Four equal digits', in: { digits: '4444' }, breaks: 'Collecting the numbers in a set. The 4 comes four times, the 44 three times and the 444 twice.', catches: ['Counts equal numbers once'] },
    { name: 'Three different digits', in: { digits: '629' }, breaks: 'Adding the new digit only once. Three pieces end at the 9, so it counts three times there.', catches: ['Adds the new digit once'] },
    { name: 'Ten digits', in: { digits: '2500000000' }, breaks: 'Calculating in 32 bits. Up to the ninth digit the last sum is 300,000,000, and ten times that is too much for an int.', catches: ['Calculates in 32 bits'] },
    { name: 'Eighteen nines', in: { digits: '999999999999999999' }, breaks: 'Taking the remainder only at the end. The sum is 1,234,567,901,234,567,709, and JavaScript has rounded it by then.', catches: ['Takes the remainder at the end', 'Calculates in 32 bits'] },
    { name: 'Forty digits', in: { digits: '2718003645120987700000314159265358979323' }, breaks: 'Reading long pieces as usual numbers. From 20 digits on they fit into no 64 bits either.', catches: ['Takes the remainder at the end', 'Leaves out pieces with a zero in front'] },
    { name: 'Longest strip, by chance', size: 200000, make: 'random', breaks: 'Reading every piece. That makes 20 billion of them, each with one more multiplication.', catches: ['read-every-piece', 'Takes the remainder at the end'] },
    { name: 'Longest strip, only nines', size: 200000, make: 'worst', breaks: 'Products that get too large before the remainder is taken: 9 times a place, up to 1,800,000, times a remainder.', catches: ['read-every-piece', 'Takes the remainder at the end'] },
    { name: 'Longest strip, a one and zeros', size: 200000, make: (r, n) => ({ digits: `1${'0'.repeat(n - 1)}` }), breaks: 'Stopping early at zeros. Every piece that begins with the 1 gets ten times larger with each of them.', catches: ['read-every-piece'] },
    { name: 'Longest strip, a seven at the end', size: 200000, make: (r, n) => ({ digits: `${'0'.repeat(n - 1)}7` }), want: ({ digits }) => 7 * digits.length, breaks: 'Skipping the zeros at the beginning. Each of them begins a piece that ends with the 7, so it counts 200,000 times.', catches: ['read-every-piece', 'Leaves out pieces with a zero in front', 'Adds the new digit once'] },
  ],
  random: (r, n = r.int(1, 5)) => ({ digits: r.word(n, r.chance(0.3) ? '05' : '0123456789') }),
  worst: (n) => ({ digits: '9'.repeat(n) }),
  approaches: [{ code: { js: `
function sumOfPieces(digits) {
  let ending = 0, total = 0;
  for (let i = 0; i < digits.length; i++) {
    ending = (ending * 10 + Number(digits[i]) * (i + 1)) % 1000000007;   //@ grow
    total = (total + ending) % 1000000007;   //@ add
  }
  return total;                          //@ end
}
` } }],
}
