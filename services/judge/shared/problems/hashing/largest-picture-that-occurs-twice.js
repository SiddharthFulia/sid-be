// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const join = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)
const ABC = 'abcdefghijklmnopqrstuvwxyz'
const block = (r, c, side, rows = side) => range(r, r + rows).flatMap((i) => range(c, c + side).map((j) => [i, j]))
const paint = (n, letter) => range(0, n).map((r) => range(0, n).map((c) => letter(r, c)).join(''))
export default {
  level: 'very hard',
  sections: ['matrices', 'binary-search'],
  call: {
    name: 'copiedSide',
    takes: { picture: { type: 'string[]', label: 'Rows of the picture', least: 1, upTo: 300, most: 6 } },
    gives: 'int',
    valid: ({ picture }) => (picture.some((row) => !/^[a-z]+$/.test(row) || row.length !== picture.length) ? 'Rows of the picture: only small letters from a to z, and as many in each row as there are rows.' : undefined),
  },
  examples: [
    { in: { picture: ['bybgbr', 'yggrbr', 'bygrby', 'rbrygg', 'bgbbyg', 'rbgrbr'] }, out: 3, why: 'The square with the rows ygg, byg and rbr begins in row 1 at column 0 and again in row 3 at column 3, both counted from 0. No square with side 4 is there twice.' },
    { in: { picture: ['sss', 'sss', 'sss'] }, out: 2, why: 'A square with side 2 fits at four places, and all look the same. They overlap, which is allowed. Side 3 has only one place.' },
    { in: { picture: ['tu', 'vw'] }, out: 0, why: 'Four different colours, so not even one dot is there twice.' },
  ],
  hidden: [
    { name: 'A single dot', in: { picture: ['q'] }, breaks: 'Returning 1 for a picture with one dot. It is there, but only once.' },
    { name: 'The second one overlaps', in: { picture: ['ababa', 'cdcdc', 'ababa', 'cdcdc', 'ababa'] }, breaks: 'Counting only copies that lie apart. The pattern comes back after two dots, so a square with side 3 meets itself.', catches: ['Wants the two to lie apart'] },
    { name: 'Rows in another order', in: { picture: ['abcx', 'defy', 'defz', 'abcw'] }, breaks: 'Adding up the rows without a weight for the row. abc above def is not def above abc.', catches: ['Forgets the order of the rows'] },
    { name: 'The same letters, mixed', in: { picture: ['abkl', 'cdmn', 'opdc', 'qrba'] }, breaks: 'Comparing only which letters are inside. a, b, c and d are in both corners, but at other places.', catches: ['Compares only which letters are inside'] },
    { name: 'Mirrored at the diagonal', in: { picture: ['abkl', 'cdmn', 'opac', 'qrbd'] }, breaks: 'Using one multiplier for rows and columns. Then ab above cd and ac above bd get the same fingerprint.', catches: ['Takes rows and columns for the same'] },
    { name: 'Long rows, no square', in: { picture: ['abcde', 'fghij', 'abcde', 'klmno', 'pqrst'] }, breaks: 'Looking at rows only. A row of five is there twice, but below it nothing agrees.', catches: ['Measures only rows'] },
    { name: 'Side three in the corners', in: { picture: ['aabxyz', 'bcaklm', 'cabnop', 'qrsaab', 'tuvbca', 'wdecab'] }, breaks: 'Doubling the side and stopping there. 2 works and 4 does not, and nobody asked about 3.', catches: ['Tries only sides that double'] },
    { name: 'Forty rows, two colours', size: 40, make: (r, n) => ({ picture: paint(n, () => r.pick(['a', 'b'])) }), breaks: 'Calling two squares equal because most of their dots agree. With two colours that happens all the time.', catches: ['Compares only which letters are inside', 'Takes rows and columns for the same'] },
    { name: 'Largest size, 26 colours', size: 300, make: (r, n) => ({ picture: paint(n, () => ABC[r.int(0, 25)]) }), breaks: 'Laying the picture over itself in every possible way. There are 180,000 ways, and nearly all show nothing.', catches: ['lay-over-itself'] },
    { name: 'Largest size, two colours', size: 300, make: (r, n) => ({ picture: paint(n, () => r.pick(['a', 'b'])) }), breaks: 'Trusting short fingerprints. 90,000 squares make 4 billion pairs, and with 32 bits about one of them agrees by accident.', catches: ['lay-over-itself'] },
    { name: 'Largest size, a large copy', size: 300, make: (r, n) => { const side = Math.floor(n * 0.47), top = r.int(0, n - 2 * side), left = r.int(0, n - side), rows = range(0, n).map(() => range(0, n).map(() => ABC[r.int(0, 25)])); for (const [i, j] of block(0, 0, side)) rows[n - side + i][n - side + j] = rows[top + i][left + j]; return { picture: rows.map((row) => row.join('')) } }, want: ({ picture }) => Math.floor(picture.length * 0.47), breaks: 'Trying one side after the other from 1 on. The copied piece has the side 141.', catches: ['lay-over-itself'] },
    { name: 'Largest size, slanting stripes', size: 300, make: (r, n) => { const stripes = r.list(2 * n, () => ABC[r.int(0, 25)]); return { picture: paint(n, (i, j) => stripes[i - j + n]) } }, want: ({ picture }) => picture.length - 1, breaks: 'Counting only copies that lie apart. One dot down and one to the right the whole picture meets itself.', catches: ['lay-over-itself'] },
    { name: 'Largest size, one colour', size: 300, make: (r, n) => ({ picture: paint(n, () => 'm') }), want: ({ picture }) => picture.length - 1, breaks: 'Comparing each square with all equal ones before it. Here all of them are equal.', catches: ['lay-over-itself'] },
  ],
  random: (r, n = 0) => { const letters = n ? [...ABC] : r.pick([['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c', 'd', 'e']]); return { picture: paint(n || r.int(1, 6), () => r.pick(letters)) } },
  worst: (n) => ({ picture: paint(n, (r, c) => ABC[(r * r * 3 + c * c * 7 + r * c * (r + 2 * c)) % 26]) }),
  approaches: [{ code: { js: `
function copiedSide(picture) {
  // Products have to stay below 2^53, so there are two fingerprints with 26 bits each
  const n = picture.length, mod = 67108859, { random, floor } = Math;      //@ table
  const tables = [0, 1].map(() => {                //@ table
    const down = 1 + floor(random() * (mod - 1)), right = 1 + floor(random() * (mod - 1)); //@ table
    const whole = [new Float64Array(n + 1)];       //@ table
    for (let r = 0; r < n; r++) {                  //@ table
      const line = new Float64Array(n + 1);        //@ table
      for (let c = 0, h = 0; c < n; c++) {         //@ table
        h = (h * right + picture[r].charCodeAt(c)) % mod;  //@ table
        line[c + 1] = (whole[r][c + 1] * down + h) % mod;  //@ table
      }
      whole.push(line);                            //@ table
    }
    return { down, right, whole };                 //@ table
  });
  const power = (x, k) => {
    let out = 1;
    while (k--) out = (out * x) % mod;
    return out;
  };
  const equal = (r, c, i, j, side) => {
    for (let k = 0; k < side; k++) {
      const one = picture[r + k].slice(c, c + side);
      if (one !== picture[i + k].slice(j, j + side)) return false;
    }
    return true;
  };
  const twice = (side) => {
    const ways = tables.map(({ down, right, whole }) => {
      const above = power(down, side), left = power(right, side);
      return { whole, above, left, both: (above * left) % mod };
    });
    const seen = new Map();
    for (let r = 0; r + side <= n; r++) {
      for (let c = 0; c + side <= n; c++) {
        let key = 0;                               //@ print
        for (const { whole, above, left, both } of ways) { //@ print
          const top = whole[r], low = whole[r + side];     //@ print
          const plus = (low[c + side] + top[c] * both) % mod;      //@ print
          const minus = (top[c + side] * above + low[c] * left) % mod;     //@ print
          key = key * mod + (plus - minus + mod) % mod;    //@ print
        }
        const old = seen.get(key);                 //@ print
        if (old === undefined) seen.set(key, r * n + c);
        else if (equal(floor(old / n), old % n, r, c, side)) return true;
      }
    }
    return false;
  };
  let low = 0, high = n;                           //@ range
  while (high - low > 1) {
    const side = (low + high) >> 1;                //@ middle
    if (twice(side)) low = side;                   //@ middle larger
    else high = side;                              //@ smaller
  }
  return low;                                      //@ end
}
` } }],
}
