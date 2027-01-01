// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ABC = 'abcdefghijklmnopqrstuvwxyz'
const markOf = (word, factor, size) => Number([...word].reduce((mark, c) => (mark * BigInt(factor) + BigInt(ABC.indexOf(c) + 1)) % BigInt(size), 0n))
export default {
  level: 'very hard',
  sections: ['advanced-strings', 'number-theory'],
  call: {
    name: 'twoWords',
    takes: {
      factor: { type: 'long', label: 'Factor', min: 1, max: 10000000000, most: 99 },
      size: { type: 'long', label: 'Size', min: 1, max: 10000000000, most: 30 },
    },
    gives: 'string[]',
  },
  examples: [
    { in: { factor: 7, size: 30 }, out: ['key', 'hat'], why: 'key: 11, then 11 · 7 + 5 = 82 leaves 22, then 22 · 7 + 25 = 179 leaves 29. hat: 8, then 57 leaves 27, then 209 leaves 29 as well.' },
    { in: { factor: 1, size: 29 }, out: ['pan', 'nap'], why: 'With the factor 1 the letters are only added up, so their order does not count. Both have the mark 31 − 29 = 2.' },
    { in: { factor: 4, size: 1 }, out: ['tea', 'milk'], why: 'Dividing by 1 never leaves anything. All words have the mark 0, and the two may have different lengths.' },
  ],
  hidden: [
    { name: 'A single mark', in: { factor: 5, size: 1 }, breaks: 'Waiting for a second mark. All words have the mark 0, so any two different ones are right, but not one word twice.' },
    { name: 'The last letter decides', in: { factor: 12, size: 12 }, breaks: 'Changing the order of the letters. Here only the last one counts, so ab and ba differ.', catches: ['Swaps two letters'] },
    { name: 'The size comes back late', in: { factor: 2, size: 29 }, breaks: 'Trying only a, aa, aaa and so on. The first mark comes back after 28 more letters, and 20 is the most.', catches: ['Makes the words too long'] },
    { name: 'A factor larger than the size', in: { factor: 1000, size: 7 }, breaks: 'Counting a as 0. Then b and ab would have the same mark, but here they have 2 and 1.', catches: ['Counts the letter a as 0', 'Swaps two letters'] },
    { name: 'A size of four digits', in: { factor: 31, size: 9973 }, breaks: 'Hoping for short words of one letter. They would have to grow far beyond 20 letters here.', catches: ['Makes the words too long', 'Counts the letter a as 0'] },
    { name: 'Largest size, the factor 1', size: 10000000000, make: (r, n) => ({ factor: 1, size: n }), breaks: 'Taking longer and longer words of one letter. The marks 1, 2, 3 … never come back.', catches: ['Makes the words too long', 'Counts the letter a as 0'] },
    { name: 'Largest size, the factor 26', size: 10000000000, make: (r, n) => ({ factor: 26, size: n }), breaks: 'Going through the words in order. a, b, c … z, aa, ab … have the marks 1, 2, 3 and so on, and the first 10 billion are all different.', catches: ['one-fixed-word', 'Takes the same word twice'] },
    { name: 'Largest size, a small factor', size: 10000000000, make: (r, n) => ({ factor: 30, size: n }), breaks: 'Taking words with three letters. All of them have different marks here, so the only double is the same word once more.', catches: ['one-fixed-word', 'Takes the same word twice'] },
    { name: 'Largest factor', size: 10000000000, make: (r, n) => ({ factor: n, size: Math.max(1, n - 33) }), breaks: 'Multiplying the mark by the factor in 64 bits or in rounded numbers. The product has 20 digits.', catches: ['one-fixed-word', 'Multiplies with rounded numbers', 'Takes the same word twice'] },
    { name: 'One less than the size', size: 10000000000, make: (r, n) => ({ factor: n - 1, size: n }), breaks: 'Calculating with rounded numbers. In truth this factor only takes the letters by turns as plus and minus.', catches: ['Multiplies with rounded numbers'] },
    { name: 'Largest size, by chance', size: 10000000000, make: (r, n) => ({ factor: r.int(Math.floor(n / 2), n), size: n }), breaks: 'Looking for a partner of one certain word. That takes 10 billion tries on average.', catches: ['one-fixed-word', 'Multiplies with rounded numbers'] },
  ],
  same: (got, want, { factor, size }) => Array.isArray(got) && got.length === 2 && got.every((word) => typeof word === 'string' && /^[a-z]{1,20}$/.test(word)) && got[0] !== got[1] && markOf(got[0], factor, size) === markOf(got[1], factor, size),
  random: (r, n = 0) => ({ factor: r.int(1, 99), size: n || r.int(1, 30) }),
  approaches: [{ code: { js: `
function twoWords(factor, size) {
  const high = Math.floor(factor / 100000), low = factor % 100000;
  const letters = [], worth = [];                  //@ table
  let power = 1 % size;                            //@ table
  for (let i = 8; i >= 0; i--) {                   //@ table
    const abc = Array.from({ length: 26 }, (_, c) => c + 1);       //@ table
    letters[i] = [];                               //@ table
    while (letters[i].length < 16) {               //@ table
      const pick = Math.floor(Math.random() * abc.length); //@ table
      letters[i].push(...abc.splice(pick, 1));     //@ table
    }
    worth[i] = letters[i].map((letter) => (letter * power) % size);        //@ table
    power = (((power * high) % size) * 100000 + power * low) % size;       //@ table
  }
  const hop = (x) => {
    let total = 0;
    for (let i = 0; i < 9; i++) {
      const rest = Math.floor(x / 16);
      total += worth[i][x - 16 * rest];
      x = rest;
    }
    return total % size;
  };
  const word = (x) => {
    const codes = letters.map((row, i) => 96 + row[Math.floor(x / 16 ** i) % 16]);
    return String.fromCharCode(...codes);
  };

  let slow = hop(size), fast = hop(slow);          //@ start
  while (slow !== fast) {                          //@ chase
    slow = hop(slow);                              //@ chase
    fast = hop(hop(fast));                         //@ chase
  }
  slow = size;                                     //@ back
  let a = hop(slow), b = hop(fast);                //@ look
  while (a !== b) {                                //@ look
    slow = a;                                      //@ follow
    fast = b;                                      //@ follow
    a = hop(a);                                    //@ follow
    b = hop(b);                                    //@ follow
  }
  return [word(slow), word(fast)];                 //@ end
}
` } }],
}
