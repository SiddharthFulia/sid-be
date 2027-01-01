// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['sliding-window'],
  call: {
    name: 'fewestLegs',
    takes: {
      legs: { type: 'int[]', label: 'Legs', min: 0, max: 1000000, least: 1, upTo: 50000, most: 7 },
      goal: { type: 'int', label: 'Goal', min: 1, max: 1000000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { legs: [5, 6, 4, 2, 8, 9], goal: 13 }, out: 3, why: 'The legs 2 to 4 show church, bridge and castle, 4 + 2 + 8 = 14 points. The last two legs have only 9 together, because both show the castle.' },
    { in: { legs: [3, 1, 2], goal: 4 }, out: 0, why: 'The whole trip shows only the bridge and the mill. That makes 3 points, although the numbers add up to 6.' },
    { in: { legs: [4, 12, 3], goal: 10 }, out: 1, why: 'Leg 1 has 12 points by itself. The goal need not be met exactly.' },
  ],
  cases: [
    { name: 'One leg that is enough', in: { legs: [7], goal: 7 } },
    { name: 'One leg that is not enough', in: { legs: [6], goal: 7 } },
    { name: 'A leg without sights', in: { legs: [0, 0, 1, 0], goal: 1 } },
    { name: 'Only the whole trip is enough', in: { legs: [8, 4, 2, 1], goal: 15 } },
    { name: 'Every leg shows the same', in: { legs: [6, 6, 6, 6], goal: 8 } },
    { name: 'The first and the last sight are needed', in: { legs: [8, 0, 0, 8, 0, 4], goal: 12 } },
    { name: 'The same sight on two legs in between', in: { legs: [1, 5, 4, 5, 8, 3], goal: 13 } },
    { name: 'The largest numbers', in: { legs: [475712, 524288, 1000000, 48575], goal: 1000000 } },
  ],
  large: [1000, 50000],
  random: (r, n) => {
    const top = n ? 20 : 4, leg = () => { let x = 0; for (let k = r.int(0, n ? 3 : 2); k > 0; k--) x |= 1 << r.int(0, top - 1); return Math.min(x, 1000000) }
    return { legs: r.list(n ?? r.int(1, 7), leg), goal: n ? r.int(900000, 1000000) : r.int(3, 15) }
  },
  worst: (n) => ({ legs: range(0, n).map((i) => (i === n - 1 ? 524288 : 262143)), goal: 524289 }),
  approaches: [{ code: { js: `
function fewestLegs(legs, goal) {
  const count = Array(20).fill(0);            //@ begin
  let points = 0, start = 0, best = legs.length + 1;
  for (let end = 0; end < legs.length; end++) {
    for (let i = 0; i < 20; i++) {
      if ((legs[end] >> i) & 1) {             //@ look
        count[i]++;                           //@ add
        if (count[i] === 1) points += 1 << i;
      }
    }
    while (points >= goal) {
      best = Math.min(best, end - start + 1);   //@ enough
      for (let i = 0; i < 20; i++) {
        if ((legs[start] >> i) & 1) {         //@ off
          count[i]--;                         //@ off
          if (count[i] === 0) points -= 1 << i;
        }
      }
      start++;
    }
  }
  return best <= legs.length ? best : 0;      //@ done
}
` } }],
}
