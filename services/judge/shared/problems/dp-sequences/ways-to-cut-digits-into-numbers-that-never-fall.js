// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const MOD = 1000000007
const partitions = (n) => {
  const p = [1]
  for (let m = 1; m <= n; m++) {
    let sum = 0
    for (let k = 1; (k * (3 * k - 1)) / 2 <= m; k++) {
      const sign = k % 2 ? 1 : -1
      for (const gap of [(k * (3 * k - 1)) / 2, (k * (3 * k + 1)) / 2]) if (gap <= m) sum += sign * p[m - gap]
    }
    p.push(((sum % MOD) + MOD) % MOD)
  }
  return p[n]
}
export default {
  level: 'very hard',
  sections: ['dp-grids', 'strings'],
  call: {
    name: 'waysToCut',
    takes: { digits: { type: 'string', label: 'Digits', least: 1, upTo: 2000, most: 8, letters: '0-9', lettersSay: 'only the digits 0 to 9' } },
    gives: 'int',
  },
  examples: [
    { in: { digits: '221057' }, out: 5, why: '2 2 10 57, then 2 2 1057, 2 21057, 22 1057 and 221057 as one number. But not 22 10 57, because 10 is smaller than 22.' },
    { in: { digits: '9100' }, out: 2, why: '9 100 and 9100. In 91 00 the second number would begin with a 0.' },
    { in: { digits: '0815' }, out: 0, why: 'Whatever the first number is, it begins with a 0.' },
  ],
  hidden: [
    { name: 'One digit', in: { digits: '7' }, breaks: 'Code that expects a cut somewhere. One number alone is a way to read it.' },
    { name: 'Only a zero', in: { digits: '0' }, breaks: 'Letting a 0 stand alone. It would begin with a 0, so there is no way.', catches: ['Lets numbers begin with 0'] },
    { name: 'Longer is larger', in: { digits: '9103' }, breaks: 'Comparing the numbers as texts. As a text 103 comes before 9, as a number it is far larger.', catches: ['Compares them as texts'] },
    { name: 'Shorter is smaller', in: { digits: '112' }, breaks: 'Comparing them as texts. After 11 no 2 may come, although the text 2 stands behind 11.', catches: ['Compares them as texts'] },
    { name: 'The same number again', in: { digits: '3535' }, breaks: 'Asking for a larger number each time. 35 35 is allowed.', catches: ['Wants each number to be larger'] },
    { name: 'Same length, but smaller', in: { digits: '4331' }, breaks: 'Letting any two numbers of the same length follow each other. 43 31 falls.', catches: ['Takes any number of the same length'] },
    { name: 'Zeros in the middle', in: { digits: '10010' }, breaks: 'Cutting in front of a 0. The only place for a cut is in front of the second 1, and 10 is too small after 100.', catches: ['Lets numbers begin with 0'] },
    { name: 'Two numbers of 19 digits', in: { digits: '71111111111111111127111111111111111111' }, breaks: 'Turning the numbers into ordinary ones to compare them. After about 16 digits these get rounded, and then the two halves look equal.', catches: ['Compares them as rounded numbers'] },
    { name: 'Fourteen digits', make: (r) => ({ digits: '1' + range(0, 13).map(() => r.int(0, 2)).join('') }), breaks: 'Small mistakes that need several numbers behind each other, with zeros and equal digits in between.', catches: ['Lets numbers begin with 0', 'Wants each number to be larger'] },
    { name: 'Two hundred digits, one of them a 2', make: () => ({ digits: '1'.repeat(99) + '2' + '1'.repeat(100) }), breaks: 'Comparing long neighbours as rounded numbers. The two halves differ in their last digit only.', catches: ['every-cut', 'Compares them as rounded numbers'] },
    { name: 'Seven hundred digits', make: (r) => ({ digits: range(0, 700).map(() => r.int(1, 9)).join('') }), breaks: 'Numbers of 310 digits and more. As ordinary numbers with a point they are all infinite, and so all alike.', catches: ['every-cut', 'Compares them as rounded numbers'] },
    { name: 'Nothing but ones', size: 2000, make: (r, n) => ({ digits: '1'.repeat(n) }), want: ({ digits }) => partitions(digits.length), breaks: 'Trying each cut. And no remainder: the count has 46 digits here.', catches: ['every-cut', 'Forgets the remainder'] },
    { name: 'One 2 among the ones', size: 2000, make: (r, n) => ({ digits: '1'.repeat((n >> 1) - 1) + '2' + '1'.repeat(n - (n >> 1)) }), breaks: 'Comparing long neighbours by their first digits only. They differ in a single place.', catches: ['every-cut', 'Forgets the remainder'] },
    { name: 'Two digits again and again', size: 2000, make: (r, n) => ({ digits: '12'.repeat(n).slice(0, n) }), breaks: 'Mixing up the two digits by one place. 12 12 is allowed and 21 12 is not, all along the strip.', catches: ['every-cut', 'Forgets the remainder'] },
    { name: 'Largest size, by chance', size: 2000, make: (r, n) => ({ digits: '1' + range(1, n).map(() => r.int(0, 9)).join('') }), breaks: 'Trying each cut, or adding up all numbers before for each number.', catches: ['every-cut', 'Forgets the remainder'] },
  ],
  random: (r, n = null) => ({ digits: n ? '1' + range(1, n).map(() => r.int(0, 9)).join('') : (r.int(0, 9) ? `${r.int(1, 3)}` : '0') + range(0, r.int(0, 7)).map(() => r.int(0, 3)).join('') }),
  worst: (n) => ({ digits: '1'.repeat(n) }),
  approaches: [{ code: { js: `
function waysToCut(digits) {
  const n = digits.length, mod = 1000000007;
  // fits[length][i]: the number at i is at most the next one of this length
  const fits = [null];
  for (let length = 1; 2 * length <= n; length++) {
    const row = new Uint8Array(n);
    let same = 0;
    for (let i = n - length - 1; i >= 0; i--) {
      same = digits[i] === digits[i + length] ? same + 1 : 0;  //@ run
      if (i + 2 * length > n) continue;
      if (same >= length || digits[i + same] < digits[i + length + same]) row[i] = 1;  //@ fits
    }
    fits.push(row);
  }
  const total = [Int32Array.of(1)];                    //@ start
  for (let end = 1; end <= n; end++) {
    const row = new Int32Array(end + 1);
    let ways = 0;
    for (let length = 1; length <= end; length++) {
      const start = end - length;
      if (digits[start] !== '0') {
        if (length > start) ways += total[start][start];  //@ first
        else if (fits[length][start - length]) ways += total[start][length];  //@ equal
        else ways += total[start][length - 1];         //@ shorter
        ways %= mod;
      }
      row[length] = ways;                              //@ sum
    }
    total.push(row);
  }
  return total[n][n];                                  //@ end
}
` } }],
}
