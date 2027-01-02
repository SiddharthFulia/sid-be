// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const factorial = (n) => range(2, n + 1).reduce((a, b) => a * b, 1)
const big = (n) => n.toLocaleString('en-US')
export default {
  level: 'medium',
  call: {
    name: 'bowOrder',
    takes: {
      players: { type: 'int', label: 'Players', min: 1, max: 18, most: 5 },
      evening: { type: 'long', label: 'Evening', min: 1, max: 6402373705728000, most: 120 },
    },
    gives: 'int[]',
    valid: ({ players, evening }) => (evening > factorial(players) ? `Evening: ${players} players have only ${big(factorial(players))} orders.` : undefined),
  },
  examples: [
    { in: { players: 4, evening: 16 }, out: [3, 2, 4, 1], why: 'Evening 13 is the first one with 3 on the left: 3 1 2 4. Then come 3 1 4 2, 3 2 1 4 and, on evening 16, 3 2 4 1.' },
    { in: { players: 3, evening: 4 }, out: [2, 3, 1], why: 'The orders are 123, 132, 213, 231, 312 and 321.' },
    { in: { players: 5, evening: 1 }, out: [1, 2, 3, 4, 5], why: 'The first evening is always the rising order.' },
    { in: { players: 4, evening: 24 }, out: [4, 3, 2, 1], why: '4 players have 4 · 3 · 2 · 1 = 24 orders, and the falling one is the last.' },
  ],
  hidden: [
    { name: 'One player', in: { players: 1, evening: 1 }, breaks: 'Code that forgets that the evenings are counted from 1. With one player there is only this one.' },
    { name: 'Two players, second evening', in: { players: 2, evening: 2 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Last evening of the first block', in: { players: 4, evening: 6 }, breaks: 'Code that does not take the used numbers out.', catches: ['Counts the evenings from 0', 'Swaps the chosen number to the front', 'Does not take the used numbers out', 'Keeps the block size of the first place'] },
    { name: 'First evening of the second block', in: { players: 4, evening: 7 }, breaks: 'Code that counts the evenings from 0.', catches: ['Counts the evenings from 0', 'Does not take the used numbers out'] },
    { name: 'Second to last', in: { players: 5, evening: 119 }, breaks: 'Code that swaps the chosen number to the front.', catches: ['Counts the evenings from 0', 'Swaps the chosen number to the front', 'Does not take the used numbers out', 'Keeps the block size of the first place'] },
    { name: 'Half way', in: { players: 5, evening: 60 }, breaks: 'Code that keeps the block size of the first place.', catches: ['Counts the evenings from 0', 'Swaps the chosen number to the front', 'Does not take the used numbers out', 'Keeps the block size of the first place'] },
    { name: 'Eight players', in: { players: 8, evening: 20000 }, breaks: 'Code that does not take the used numbers out, or that swaps the chosen number to the front.', catches: ['Counts the evenings from 0', 'Swaps the chosen number to the front', 'Does not take the used numbers out', 'Keeps the block size of the first place'] },
    { name: 'Random, size 18', size: 18, make: 'random', breaks: 'Ways that are right but too slow. “Form the orders one after the other” runs out of time here.', catches: ['evening-by-evening', 'Counts the evenings from 0', 'Swaps the chosen number to the front', 'Does not take the used numbers out', 'Keeps the block size of the first place'] },
    { name: 'Hardest, size 18', size: 18, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Form the orders one after the other” runs out of time here.', catches: ['evening-by-evening', 'Counts the evenings from 0', 'Swaps the chosen number to the front', 'Keeps the block size of the first place'] },
  ],
  random: (r, n = r.int(1, 5)) => ({ players: n, evening: 1 + range(1, n).reduce((sum, i) => sum + r.int(0, i) * factorial(i), 0) }),
  worst: (n) => ({ players: n, evening: n > 18 ? 1 : factorial(n) }),
  approaches: [{ code: { js: `
function bowOrder(players, evening) {
  let before = evening - 1;                     //@ before
  const order = [];
  for (let i = 1; i <= players; i++) {
    const smaller = before % i;                 //@ divide
    before = Math.floor(before / i);
    for (let j = 0; j < order.length; j++) {
      if (order[j] > smaller) order[j]++;       //@ up
    }
    order.unshift(smaller + 1);                 //@ insert
  }
  return order;                                 //@ end
}
` } }],
}
