// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['dp-advanced'],
  call: {
    name: 'coinsNeeded',
    takes: { n: { type: 'int', label: 'Largest number', min: 1, max: 300, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 5 }, out: 6, why: 'Begin with 4. If the number is lower, name 2, and after that you know it: 4 + 2 = 6. If you begin with 3 and it is higher, you pay 3 and then 4.' },
    { in: { n: 10 }, out: 16, why: 'Only a beginning with 7 gets along with 16. If the number is higher, 9 comes next. If it is lower, 8 coins are enough for 1 to 6.' },
    { in: { n: 2 }, out: 1, why: 'Name the 1. If it is wrong, it has to be the 2, and naming the right number costs nothing.' },
    { in: { n: 1 }, out: 0, why: 'There is only one number, and the right one is free.' },
  ],
  cases: [
    { name: 'Three numbers, one guess', in: { n: 3 } },
    { name: 'The middle is no longer best', in: { n: 4 } },
    { name: 'Six numbers', in: { n: 6 } },
    { name: 'Seven numbers', in: { n: 7 } },
    { name: 'Eight numbers', in: { n: 8 } },
    { name: 'The first step of three', in: { n: 12 } },
    { name: 'Thirteen numbers', in: { n: 13 } },
  ],
  large: [40, 300],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n * 0.9), n) : r.int(1, 10) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function coinsNeeded(n) {
  const cost = Array.from({ length: n + 2 }, () => Array(n + 2).fill(0));   //@ begin
  for (let hi = 2; hi <= n; hi++) {
    const wait = [], price = (x) => x + cost[x + 1][hi];
    let turn = hi, front = 0;
    for (let lo = hi - 1; lo >= 1; lo--) {
      while (wait.length > front && price(wait[wait.length - 1]) >= price(lo)) wait.pop();
      wait.push(lo);                                   //@ join
      while (turn > lo && cost[lo][turn - 2] >= cost[turn][hi]) turn--;   //@ turn
      while (front < wait.length && wait[front] >= turn) front++;
      const cheapest = front < wait.length ? price(wait[front]) : Infinity;
      cost[lo][hi] = Math.min(cheapest, turn + cost[lo][turn - 1]);   //@ best
    }
  }
  return cost[1][n];                                   //@ end
}
` } }],
}
