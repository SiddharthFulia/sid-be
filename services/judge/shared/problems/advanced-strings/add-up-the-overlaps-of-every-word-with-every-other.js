// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const fibonacci = (n) => { let a = 'a', b = 'ab'; while (b.length < n) [a, b] = [b, b + a]; return b.slice(0, n) }
const many = (n, size, make) => range(0, Math.max(1, Math.floor(n / size))).map((i) => make(Math.min(size, n), i))
const QUICK = `
function coveredLetters(banners) {
  const P = 1000000007, Q = 998244353, B = 911382323, C = 972663749;
  // (x * y) % prime without leaving the range of exact numbers
  const times = (x, y, prime) => {
    const rest = (Math.imul(x, y) - Math.imul(Math.floor((x * y) / prime), prime)) | 0;
    return rest < 0 ? rest + prime : rest >= prime ? rest - prime : rest;
  };
  let size = 2;                                           //@ begin
  for (const banner of banners) size += 2 * banner.length;  //@ begin
  while (size & (size - 1)) size += size & -size;         //@ begin
  const one = new Int32Array(size), two = new Int32Array(size);  //@ begin
  const many = new Int32Array(size);                      //@ begin
  const slot = (a, b) => {
    let at = (a ^ b) & (size - 1);
    while (many[at] > 0 && (one[at] !== a || two[at] !== b)) at = (at + 1) & (size - 1);
    return at;
  };

  for (const banner of banners) {
    for (let i = banner.length - 1, a = 0, b = 0, u = 1, v = 1; i >= 0; i--) {  //@ ends
      const x = banner.charCodeAt(i);                     //@ ends
      a = (a + times(x, u, P)) % P;                       //@ ends
      b = (b + times(x, v, Q)) % Q;                       //@ ends
      u = times(u, B, P);                                 //@ ends
      v = times(v, C, Q);                                 //@ ends
      const at = slot(a, b);                              //@ ends
      one[at] = a;                                        //@ ends
      two[at] = b;                                        //@ ends
      many[at]++;                                         //@ ends
    }
  }

  let total = 0;
  for (const banner of banners) {
    const back = [0, 0];
    for (let i = 0, k = 0, a = 0, b = 0; i < banner.length; i++) {
      const x = banner.charCodeAt(i);                     //@ border
      a = (times(a, B, P) + x) % P;                       //@ border
      b = (times(b, C, Q) + x) % Q;                       //@ border
      if (i > 0) {                                        //@ border
        while (k > 0 && banner[k] !== banner[i]) k = back[k];
        if (banner[k] === banner[i]) k++;
        back.push(k);
      }
      total += many[slot(a, b)] * (i + 1 - k);            //@ add
    }
  }
  return total;                                           //@ end
}
`
export default {
  level: 'hard',
  sections: ['hashing', 'strings'],
  call: {
    name: 'coveredLetters',
    takes: { banners: { type: 'string[]', label: 'Banners', least: 1, upTo: 100000, most: 4 } },
    gives: 'long',
    valid({ banners }) {
      const odd = banners.find((word) => !/^[a-z]+$/.test(word))
      if (odd !== undefined) return `Banners: “${odd.slice(0, 20)}” must have at least one letter, and only small letters from a to z.`
      if (banners.reduce((sum, word) => sum + word.length, 0) > 500000) return 'Banners: all words together may have at most 500,000 letters.'
    },
  },
  examples: [
    { in: { banners: ['toto', 'otto', 'tot'] }, out: 23, why: 'Each one before its own copy is covered in full: 4 + 4 + 3. Then “toto” covers 1 of “otto” and 2 of “tot”, “otto” 2 and 2, “tot” 3 of “toto” and 2 of “otto”.' },
    { in: { banners: ['new', 'pan'] }, out: 7, why: 'The n of “pan” covers the n of “new”. The other way round nothing agrees. With the copies that makes 3 + 3 + 1.' },
    { in: { banners: ['ski', 'ski'] }, out: 12, why: 'There are four ordered pairs, and 3 letters are covered in each.' },
  ],
  hidden: [
    { name: 'One banner, one letter', in: { banners: ['v'] }, breaks: 'Forgetting the copy. The only pair is the banner with itself, and it covers one letter.' },
    { name: 'Short ones and equal letters', in: { banners: ['ee', 'e', 'eee'] }, breaks: 'Adding up all overlaps of a pair. “ee” before “eee” fits with one letter and with two, and only the two count.', catches: ['Adds up every overlap of a pair', 'Takes the shortest overlap'] },
    { name: 'A whole word is covered', in: { banners: ['pinot', 'not', 'no'] }, breaks: 'Demanding that something of both banners stays free. “not” disappears in full under the end of “pinot”.', catches: ['Leaves a letter free on both'] },
    { name: 'Words painted twice', in: { banners: ['duo', 'duo', 'odd'] }, breaks: 'Putting the words into a set. Each banner counts, also when another one has the same word.', catches: ['Counts equal banners once'] },
    { name: 'Only the second order fits', in: { banners: ['yes', 'easy'] }, breaks: 'Looking at each pair in one order only. “easy” ends as “yes” begins, but not the other way round.', catches: ['Looks at each pair in one order only'] },
    { name: 'Nothing agrees', in: { banners: ['blue', 'grin', 'ham'] }, breaks: 'Counting pairs that do not agree. Only the three copies cover anything.' },
    { name: 'A border of a border', in: { banners: ['eekeeo', 'ooot', 'tot'] }, breaks: 'Going back to the shorter border only once when a letter does not fit. At the t of “ooot” neither “oo” nor “o” can go on.', catches: ['Goes back to the border only once', 'Adds up every overlap of a pair'] },
    { name: '40 banners by chance', size: 40, make: (r, n) => ({ banners: r.list(n, () => r.word(r.int(1, 6), 'ab')) }), breaks: 'Every rule that leaves out some pairs, or takes another overlap than the longest.', catches: ['Goes back to the border only once', 'Adds up every overlap of a pair', 'Takes the shortest overlap', 'Leaves a letter free on both', 'Counts equal banners once', 'Looks at each pair in one order only'] },
    { name: 'Largest size, 100,000 short words', size: 500000, make: (r, n) => ({ banners: many(n, 5, (size) => r.word(size, 'ab')) }), breaks: 'Comparing every pair. There are 10 billion of them.', catches: ['every-pair', 'Adds up in 32 bits'] },
    { name: 'Largest size, 100,000 times the same', size: 500000, make: (r, n) => ({ banners: many(n, 5, (size) => 'a'.repeat(size)) }), want: ({ banners }) => banners.length * banners.length * banners[0].length, breaks: 'Adding up in 32 bits. The sum is 50 billion.', catches: ['every-pair', 'Adds up in 32 bits'] },
    { name: 'Largest size, 5,000 words of 100 letters', size: 500000, make: (r, n) => ({ banners: many(n, 100, (size) => 'a'.repeat(size)) }), want: ({ banners }) => banners.length * banners.length * banners[0].length, breaks: 'Going through the letters of both banners for each of the 25 million pairs.', catches: ['every-pair', 'Adds up in 32 bits'] },
    { name: 'Largest size, blocks that differ at last', size: 500000, make: (r, n) => ({ banners: many(n, 50, (size, i) => `${'ab'.repeat(size).slice(0, size - 1)}${i % 2 ? 'a' : 'b'}`) }), breaks: 'Comparing ends and beginnings letter by letter. Many of them agree almost to the end.', catches: ['every-pair'] },
    { name: 'Largest size, one long word', size: 500000, make: (r, n) => ({ banners: [fibonacci(n)] }), want: ({ banners }) => banners[0].length, breaks: 'Trying each length from long to short, or keeping every ending as a text. It would take 125 billion letters of memory.' },
  ],
  random(r, n = r.int(1, 4)) {
    return { banners: n > 8 ? many(n, 8, () => r.word(r.int(1, 8), 'ab')) : r.list(n, () => r.word(r.int(1, 4), r.pick(['ab', 'ab', 'abc']))) }
  },
  approaches: [{ code: { js: QUICK } }],
}
