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
  hidden: [
    { name: 'One letter', in: { text: 'k', base: 31, m: 100 }, breaks: 'Code that adds first and multiplies afterwards.', catches: ['Adds first and multiplies afterwards'] },
    { name: 'One letter, larger than m', in: { text: 'z', base: 31, m: 7 }, breaks: 'Code that adds first and multiplies afterwards.', catches: ['Adds first and multiplies afterwards'] },
    { name: 'm is 1', in: { text: 'fig', base: 31, m: 1 }, breaks: 'A fingerprint that begins with 1 and never takes its remainder: divided by 1, everything leaves 0.' },
    { name: 'The remainder is 0', in: { text: 'ab', base: 10, m: 12 }, breaks: 'Code that gives the first letter the smallest place.', catches: ['Adds the digits without looking at their places', 'Gives the first letter the smallest place'] },
    { name: 'The base is a multiple of m', in: { text: 'cab', base: 100, m: 10 }, breaks: 'Code that adds the digits without looking at their places.', catches: ['Adds the digits without looking at their places', 'Gives the first letter the smallest place', 'Adds first and multiplies afterwards'] },
    { name: 'All letters equal', in: { text: 'aaaaaa', base: 2, m: 1000 }, breaks: 'Code that adds the digits without looking at their places, or that adds first and multiplies afterwards.', catches: ['Adds the digits without looking at their places', 'Adds first and multiplies afterwards'] },
    { name: 'More than 32 bits on the way', in: { text: 'zzzzzzz', base: 1000, m: 1000000000 }, breaks: 'Code that takes the remainder only at the very end.', catches: ['Adds the digits without looking at their places', 'Adds first and multiplies afterwards', 'Takes the remainder only at the very end'] },
    { name: 'More than 64 bits in full', in: { text: 'nebuchadnezzarsringfingerprint', base: 257, m: 999999937 }, breaks: 'Code that gives the first letter the smallest place, or that takes the remainder only at the very end.', catches: ['Adds the digits without looking at their places', 'Gives the first letter the smallest place', 'Adds first and multiplies afterwards', 'Takes the remainder only at the very end'] },
    { name: 'A sentence without gaps', in: { text: 'thequickbrownfoxjumpsoverthelazydog', base: 31, m: 1000003 }, breaks: 'Code that gives the first letter the smallest place, or that takes the remainder only at the very end.', catches: ['Adds the digits without looking at their places', 'Gives the first letter the smallest place', 'Adds first and multiplies afterwards', 'Takes the remainder only at the very end'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Work out the power for each place” runs out of time here.', catches: ['each-power-anew', 'Adds the digits without looking at their places', 'Gives the first letter the smallest place', 'Adds first and multiplies afterwards', 'Takes the remainder only at the very end'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Work out the power for each place” runs out of time here.', catches: ['each-power-anew', 'Adds the digits without looking at their places', 'Adds first and multiplies afterwards', 'Takes the remainder only at the very end'] },
  ],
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
