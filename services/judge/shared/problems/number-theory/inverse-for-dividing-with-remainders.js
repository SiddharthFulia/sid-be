// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const isPrime = (n) => { for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true }
export default {
  level: 'medium',
  call: {
    name: 'pressesToOne',
    takes: {
      a: { type: 'long', label: 'Places per press, a', min: 1, max: 1000000000000, most: 99 },
      m: { type: 'long', label: 'Places of the table, m', min: 2, max: 1000000000000, most: 16 },
    },
    gives: 'long',
  },
  examples: [
    { in: { a: 11, m: 14 }, out: 9, why: '9 · 11 is 99, and that is seven full turns of 14 and 1 place more.' },
    { in: { a: 6, m: 9 }, out: -1, why: 'Places 6, 3 and 0 come to the front, and then the same ones again. Place 1 is never among them.' },
    { in: { a: 23, m: 7 }, out: 4, why: 'Three full turns and 2 places more are the same as 2 places. 4 · 2 is 8, one more than 7.' },
    { in: { a: 8, m: 9 }, out: 8, why: '8 places forwards are 1 place backwards. After 8 of those the table stands at 1.' },
  ],
  cases: [
    { name: 'Two places', in: { a: 1, m: 2 } },
    { name: 'One place per press', in: { a: 15, m: 14 } },
    { name: 'Only full turns', in: { a: 12, m: 6 } },
    { name: 'Neighbour of a multiple', in: { a: 5, m: 16 } },
    { name: 'A prime number of places', in: { a: 10, m: 13 } },
    { name: 'A square number of places', in: { a: 4, m: 25 } },
    { name: 'A common factor, both odd', in: { a: 21, m: 35 } },
    { name: 'Neighbours in the Fibonacci row', in: { a: 46368, m: 75025 } },
    { name: 'The largest table, only full turns', in: { a: 1000000000000, m: 1000000000000 } },
    { name: 'The largest table, a short way', in: { a: 666666666667, m: 1000000000000 } },
  ],
  large: [1000, 1000000, 1000000000000],
  random: (r, n) => (n ? { a: r.int(2, 99), m: r.int(Math.floor(n / 2), n) } : { a: r.int(1, 40), m: r.int(2, 16) }),
  worst(n) {
    let m = n
    while (m > 2 && !isPrime(m)) m--
    return { a: Math.max(1, m - 2), m }
  },
  approaches: [{ code: { js: `
function pressesToOne(a, m) {
  let last = m, place = a % m;         //@ start
  let before = 0, presses = 1;         //@ start
  while (place > 1) {
    const times = Math.floor(last / place);                         //@ next
    [last, place] = [place, last - times * place];                  //@ next
    [before, presses] = [presses, before - times * presses];        //@ next
  }
  if (place === 0) return -1;          //@ none
  return presses < 0 ? presses + m : presses;   //@ end
}
` } }],
}
