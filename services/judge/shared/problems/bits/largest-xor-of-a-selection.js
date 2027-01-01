// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const xorAll = (xs) => xs.reduce((a, b) => a ^ b, 0)
const mixed = (n, below) => { let x = 7; return range(0, n).map(() => { x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff; return 1 + ((x >> 7) ^ (x << 5 & 0x3fffffff)) % (below - 1) }) }
export default {
  level: 'hard',
  call: {
    name: 'mostPoints',
    takes: { buttons: { type: 'int[]', label: 'Lamps of the buttons', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 5 } },
    gives: 'int',
  },
  examples: [
    { in: { buttons: [10, 13, 26, 3, 9] }, out: 30, why: 'Press 10, 13, 26 and 3: 10 ^ 13 is 7, 7 ^ 26 is 29, and 29 ^ 3 is 30. All five lamps, 31 points, cannot be reached.' },
    { in: { buttons: [12, 10, 6] }, out: 12, why: 'Two buttons together do the same as the third one: 10 ^ 6 is 12. So no selection makes more than 12.' },
    { in: { buttons: [1, 2, 4] }, out: 7, why: 'Each button has its own lamp. Press all three.' },
  ],
  cases: [
    { name: 'A single button', in: { buttons: [9] } },
    { name: 'The same button twice', in: { buttons: [6, 6] } },
    { name: 'The lamp 1 gets a keeper too', in: { buttons: [3, 1] } },
    { name: 'All together put everything out', in: { buttons: [5, 9, 12] } },
    { name: 'The highest lamp comes last', in: { buttons: [3, 5, 6, 17] } },
    { name: 'All have the same highest lamp', in: { buttons: [24, 20, 18, 17] } },
    { name: 'The last keeper stays out', in: { buttons: [21, 9, 3] } },
    { name: 'Two flips before a place is free', in: { buttons: [28, 21, 11, 26] } },
    { name: 'The largest numbers', in: { buttons: [1000000000, 999999999, 536870912] } },
  ],
  large: [16, 1000, 100000],
  random(r, n) {
    if (!n) return { buttons: range(0, r.int(1, 5)).map(() => r.int(1, 31)) }
    // All buttons are made of the same eight, so that only 256 patterns exist
    const base = range(0, 8).map(() => r.int(1, 536870911))
    return { buttons: range(0, n).map(() => xorAll(base.filter(() => r.chance(0.5))) || base[0]) }
  },
  worst(n) {
    if (n < 30) return { buttons: mixed(n, 1000000000) }
    const many = n < 10000 ? 10 : 20, base = mixed(many, 536870912), picks = mixed(n - 9, 2 ** many)
    return { buttons: [...picks.map((p) => xorAll(base.filter((_, k) => (p >> k) & 1)) || base[0]), ...mixed(9, 268435456).map((x) => 536870912 + x)] }
  },
  approaches: [{ code: { js: `
function mostPoints(buttons) {
  const keepers = Array(30).fill(0);              //@ begin
  for (const button of buttons) {
    let rest = button;                            //@ take
    while (rest > 0) {
      const place = 31 - Math.clz32(rest);
      if (keepers[place] === 0) {
        keepers[place] = rest;                    //@ keep
        break;
      }
      rest ^= keepers[place];                     //@ flip
    }
  }
  let best = 0;
  for (let place = 29; place >= 0; place--) {
    if ((best ^ keepers[place]) > best) {         //@ ask
      best ^= keepers[place];                     //@ press
    }
  }
  return best;                                    //@ done
}
` } }],
}
