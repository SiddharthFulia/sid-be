// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'inBase',
    takes: {
      number: { type: 'long', label: 'Number', min: -1000000000000000, max: 1000000000000000, most: 60 },
      base: { type: 'int', label: 'Base', min: 2, max: 36, most: 36 },
    },
    gives: 'string',
  },
  examples: [
    { in: { number: 19, base: 3 }, out: '201', why: '2 · 9 + 0 · 3 + 1 · 1 is 19. The 0 has to be written, or the 2 would only be worth two threes.' },
    { in: { number: 47, base: 16 }, out: '2f', why: '2 · 16 is 32, and 15 more are missing. The digit for 15 is the letter f.' },
    { in: { number: 0, base: 5 }, out: '0', why: 'Zero is written as 0 in every base.' },
    { in: { number: -7, base: 2 }, out: '-111', why: '7 is 4 + 2 + 1, one of each place. The minus stays in front.' },
  ],
  cases: [
    { name: 'Zero in base 2', in: { number: 0, base: 2 } },
    { name: 'Zero in base 36', in: { number: 0, base: 36 } },
    { name: 'The base itself', in: { number: 7, base: 7 } },
    { name: 'One less than the base', in: { number: 35, base: 36 } },
    { name: 'Base 10', in: { number: 1024, base: 10 } },
    { name: 'A power of two', in: { number: 1048576, base: 2 } },
    { name: 'Negative, with letters', in: { number: -48879, base: 16 } },
    { name: 'The largest in base 2', in: { number: 1000000000000000, base: 2 } },
    { name: 'The smallest in base 36', in: { number: -1000000000000000, base: 36 } },
  ],
  large: [1000000, 1000000000000000],
  random: (r, n) => (n ? { number: r.int(Math.ceil(n * 0.9), n) * r.pick([1, -1]), base: r.int(2, 36) } : { number: r.chance(0.2) ? -r.int(1, 60) : r.int(0, 60), base: r.pick([2, 3, 4, 5, 7, 8, 12, 16, 36]) }),
  worst: (n) => ({ number: n, base: 2 }),
  approaches: [{ code: { js: `
const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";

function inBase(number, base) {
  if (number === 0) return "0";              //@ zero
  let rest = Math.abs(number);               //@ begin
  const found = [];
  while (rest > 0) {
    found.push(DIGITS[rest % base]);         //@ loose
    rest = Math.floor(rest / base);          //@ loose
  }
  if (number < 0) found.push("-");
  return found.reverse().join("");           //@ end
}
` } }],
}
