// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const digitsOf = (n) => String(n).split('').map(Number)
const press = (n) => digitsOf(n).reduce((sum, d) => sum + d * d, 0)
const walk = (n) => { const shown = [n]; while (true) { const x = press(shown.at(-1)), i = shown.indexOf(x); if (i >= 0) return { shown, back: i }; shown.push(x) } }
const reaches = (n) => walk(n).shown.at(-1) === 1
const sum = (n) => digitsOf(n).map((d) => `${d} · ${d}`).join(' + ')
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'lampGoesOn',
    takes: { n: { type: 'long', label: 'Number at the start', min: 1, max: 1000000000000000, most: 999 } },
    gives: 'bool',
  },
  examples: [
    { in: { n: 85 }, out: false, why: '85, 89, 145, 42, 20, 4, 16, 37, 58, and then 89 again. The circle has no 1 in it.' },
    { in: { n: 23 }, out: true, why: '23 becomes 13, then 10, then 1.' },
    { in: { n: 7 }, out: true, why: '7 goes up first: 49, 97, 130, 10, 1. A single digit does not mean that the way is over.' },
  ],
  cases: [
    { name: 'The lamp is on at once', in: { n: 1 } },
    { name: 'A number inside the circle', in: { n: 4 } },
    { name: 'Zeros add nothing', in: { n: 100 } },
    { name: 'The longest way up to 999 that ends well', in: { n: 356 } },
    { name: 'The longest way into the circle', in: { n: 269 } },
    { name: 'Passes the 7', in: { n: 1112 } },
    { name: 'Seven ones', in: { n: 1111111 } },
    { name: 'Fifteen nines', in: { n: 999999999999999 } },
    { name: 'A one and fifteen zeros', in: { n: 1000000000000000 } },
    { name: 'All digits', in: { n: 123456789012345 } },
  ],
  large: [1000000, 1000000000000000],
  random: (r, n) => { let x = n ? r.int(Math.ceil(n * 0.9), n) : r.int(1, 999); if (r.int(0, 1)) while (!reaches(x)) x--; return { n: x } },
  worst: (n) => ({ n: 10 ** Math.max(1, Math.floor(Math.log10(n + 1) + 1e-9)) - 1 }),
  approaches: [{ code: { js: `
function press(n) {
  let total = 0;
  while (n > 0) {
    const digit = n % 10;
    total += digit * digit;
    n = Math.floor(n / 10);
  }
  return total;
}

function lampGoesOn(n) {
  while (n !== 1 && n !== 4) {               //@ begin
    n = press(n);                            //@ press
  }
  return n === 1;                            //@ end
}
` } }],
}
