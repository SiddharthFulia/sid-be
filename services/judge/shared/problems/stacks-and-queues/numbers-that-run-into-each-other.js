// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'whatIsLeft',
    takes: { sleds: { type: 'int[]', label: 'Sleds', min: -1000, max: 1000, least: 0, upTo: 50000, most: 10 } },
    gives: 'int[]',
    valid: ({ sleds }) => (sleds.includes(0) ? 'Sleds: a 0 has no direction. Take numbers below or above 0.' : undefined),
  },
  examples: [
    { in: { sleds: [-2, 4, 7, -5, 3, -9, 6, -1] }, out: [-2, -9, 6], why: 'The -5 meets the 7 and drops out. The -9 meets 3, 7 and 4 one after the other and wins each time. The last -1 loses against the 6. Nobody ever comes towards the -2.' },
    { in: { sleds: [5, -5, 8, -3, 3] }, out: [8, 3], why: '5 and -5 weigh the same, so both are taken off. The -3 meets the 8 and loses. The 3 at the end glides the same way as the 8 and never meets it.' },
    { in: { sleds: [-4, -1, 2, 6] }, out: [-4, -1, 2, 6], why: 'The first two glide to the left, the others to the right. They only get further apart.' },
  ],
  cases: [
    { name: 'No sleds', in: { sleds: [] } },
    { name: 'A single sled', in: { sleds: [-3] } },
    { name: 'All glide to the right', in: { sleds: [3, 1, 2] } },
    { name: 'One clears the whole track', in: { sleds: [6, 4, 5, 2, -8] } },
    { name: 'The first one stops all others', in: { sleds: [9, -2, -8, -5, -1] } },
    { name: 'A win, then a draw', in: { sleds: [3, 1, -3, 2] } },
    { name: 'Two draws, one inside the other', in: { sleds: [7, 4, -4, -7] } },
    { name: 'Same weight, same direction', in: { sleds: [5, 5, -5] } },
    { name: 'Heaviest and lightest', in: { sleds: [-1, 1000, -1000, 1, -1000] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(0, 9)) {
    const top = n > 9 ? 1000 : 6
    return { sleds: r.list(n, () => r.int(1, top) * (r.chance(0.5) ? 1 : -1)) }
  },
  worst: (n) => ({ sleds: Array.from({ length: n }, (_, i) => (i < n / 2 ? 1000 : -1 - (i % 999))) }),
  approaches: [{ code: { js: `
function whatIsLeft(sleds) {
  const free = [];                               //@ begin
  const right = [];                              //@ begin
  for (const sled of sleds) {
    if (sled > 0) {                              //@ right
      right.push(sled);                          //@ right
      continue;
    }
    while (right.length && right.at(-1) < -sled) {   //@ beat
      right.pop();                               //@ beat
    }
    if (!right.length) {                         //@ free
      free.push(sled);                           //@ free
    } else if (right.at(-1) === -sled) {         //@ last
      right.pop();                               //@ both
    }
  }
  return [...free, ...right];                    //@ end
}
` } }],
}
