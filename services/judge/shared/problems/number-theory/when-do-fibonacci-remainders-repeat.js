// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function turn(m) {
  let left = 0, right = 1 % m, n = 0
  do { [left, right] = [right, (left + right) % m]; n++ } while (left !== 0 || right !== 1 % m)
  return n
}
const isPrime = (n) => { for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return n > 1 }
export default {
  level: 'medium',
  call: {
    name: 'stripesOnRoller',
    takes: { m: { type: 'int', label: 'Colours, m', min: 1, max: 500000, most: 30 } },
    gives: 'int',
  },
  examples: [
    { in: { m: 6 }, out: 24, why: 'Stripe 12 is a 0 again, but a 5 comes after it and not a 1. Only from stripe 24 on does it go 0, 1, 1, 2 as at the beginning.' },
    { in: { m: 4 }, out: 6, why: 'The paper goes 0, 1, 1, 2, 3, 1 and then 0, 1, 1, 2, 3, 1 again.' },
    { in: { m: 12 }, out: 24, why: 'With 3 colours the paper begins again every 8 stripes, with 4 colours every 6. For 12 colours both have to happen at once, and that is after 24.' },
    { in: { m: 1 }, out: 1, why: 'There is only one colour, so a roller with a single stripe prints everything.' },
  ],
  cases: [
    { name: 'Two colours', in: { m: 2 } },
    { name: 'The first 0 is far too early', in: { m: 5 } },
    { name: 'Seven colours', in: { m: 7 } },
    { name: 'The last digits', in: { m: 10 } },
    { name: 'Three times three times three', in: { m: 27 } },
    { name: 'A prime with a short roller', in: { m: 29 } },
    { name: 'Three prime factors', in: { m: 30 } },
    { name: 'The last two digits', in: { m: 100 } },
    { name: 'A power of two', in: { m: 256 } },
    { name: 'The last three digits', in: { m: 1000 } },
  ],
  large: [31250, 468750, 500000],
  random(r, n) {
    let m = n ? r.int(Math.floor(n / 2), n) : r.int(1, 30)
    while (n && !isPrime(m)) m--
    return { m }
  },
  worst(n) {
    let m = n
    while (n <= 10000 && m > 3 && !(isPrime(m) && turn(m) === 2 * m + 2)) m--
    return { m }
  },
  approaches: [{ code: { js: `
function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

function turn(m) {
  let left = 1 % m, right = 1 % m, stripes = 1;
  while (left !== 0 || right !== 1 % m) {
    [left, right] = [right, (left + right) % m];
    stripes++;
  }
  return stripes;
}

function stripesOnRoller(m) {
  let joined = 1;                         //@ begin
  for (let p = 2; m > 1; p++) {
    if (p * p > m) p = m;
    let part = 1;
    while (m % p === 0) {
      m /= p;                          //@ split
      part *= p;                       //@ split
    }
    if (part > 1) {
      const length = turn(part);       //@ join
      joined = joined / gcd(joined, length) * length;   //@ join
    }
  }
  return joined;                          //@ end
}
` } }],
}
