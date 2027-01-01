// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'fingerprint',
    takes: {
      text: { type: 'string', label: 'Text', least: 1, upTo: 100000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      base: { type: 'int', label: 'Base', min: 2, max: 1000, most: 1000 },
      m: { type: 'int', label: 'Remainder by', min: 1, max: 1000000000, most: 9999 },
    },
    gives: 'int',
  },
  examples: [
    { in: { text: 'bead', base: 10, m: 97 }, out: 89, why: 'The digits are 2, 5, 1, 4, so the number is 2514. That is 25 · 97 + 89.' },
    { in: { text: 'abed', base: 10, m: 97 }, out: 90, why: 'The same letters in another order: 1254 = 12 · 97 + 90. So the order counts.' },
    { in: { text: 'zoo', base: 31, m: 1000 }, out: 466, why: '26 · 961 + 15 · 31 + 15 = 25,466. A digit such as 26 is fine in base 31.' },
  ],
  cases: [
    { name: 'One letter', in: { text: 'k', base: 31, m: 100 } },
    { name: 'One letter, larger than m', in: { text: 'z', base: 31, m: 7 } },
    { name: 'm is 1', in: { text: 'fig', base: 31, m: 1 } },
    { name: 'The remainder is 0', in: { text: 'ab', base: 10, m: 12 } },
    { name: 'The base is a multiple of m', in: { text: 'cab', base: 100, m: 10 } },
    { name: 'All letters equal', in: { text: 'aaaaaa', base: 2, m: 1000 } },
    { name: 'More than 32 bits on the way', in: { text: 'zzzzzzz', base: 1000, m: 1000000000 } },
    { name: 'More than 64 bits in full', in: { text: 'nebuchadnezzarsringfingerprint', base: 257, m: 999999937 } },
    { name: 'A sentence without gaps', in: { text: 'thequickbrownfoxjumpsoverthelazydog', base: 31, m: 1000003 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 7)) {
    return { text: r.word(n, n > 20 ? 'abcdefghijklmnopqrstuvwxyz' : 'abcdeiz'), base: n > 20 ? r.int(200, 1000) : r.pick([2, 10, 31, 100]), m: n > 20 ? r.int(900000000, 1000000000) : r.pick([7, 10, 97, 1000, 9999]) }
  },
  worst: (n) => ({ text: 'z'.repeat(n), base: 1000, m: 999999999 }),
  approaches: [{ code: { js: `
function fingerprint(text, base, m) {
  let value = 0;                                    //@ begin
  for (let i = 0; i < text.length; i++) {
    const digit = text.charCodeAt(i) - 96;
    value = (value * base + digit) % m;             //@ step
  }
  return value;                                     //@ end
}
` } }],
}
