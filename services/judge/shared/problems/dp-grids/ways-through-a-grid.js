// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['matrices'],
  call: {
    name: 'countWays',
    takes: {
      rows: { type: 'int', label: 'Rows', min: 1, max: 25, most: 6 },
      cols: { type: 'int', label: 'Columns', min: 1, max: 25, most: 6 },
    },
    gives: 'long',
  },
  examples: [
    { in: { rows: 3, cols: 4 }, out: 10, why: 'Every way has three steps to the right and two down. They can be put in 10 different orders.' },
    { in: { rows: 1, cols: 6 }, out: 1, why: 'There is only one row, so the ant walks straight ahead.' },
    { in: { rows: 2, cols: 5 }, out: 5, why: 'The ant goes down once, and it can do so in any of the five columns.' },
  ],
  hidden: [
    { name: 'Only one piece', in: { rows: 1, cols: 1 }, breaks: 'Code that only counts when a step is made. Whoever is there already has exactly one way.' },
    { name: 'One column', in: { rows: 6, cols: 1 }, breaks: 'Code that divides before it multiplies.', catches: ['Counts two possibilities for every step', 'Divides before it multiplies'] },
    { name: 'Two by two', in: { rows: 2, cols: 2 }, breaks: 'Code that also allows a step across the corner.', catches: ['Counts two possibilities for every step', 'Also allows a step across the corner'] },
    { name: 'Three by three', in: { rows: 3, cols: 3 }, breaks: 'Code that counts one way for each inner piece and one more.', catches: ['Counts two possibilities for every step', 'Also allows a step across the corner', 'Counts one way for each inner piece and one more', 'Divides before it multiplies'] },
    { name: 'The first sample turned round', in: { rows: 4, cols: 3 }, breaks: 'Code that counts two possibilities for every step.', catches: ['Counts two possibilities for every step', 'Also allows a step across the corner', 'Counts one way for each inner piece and one more', 'Divides before it multiplies'] },
    { name: 'A square of five', in: { rows: 5, cols: 5 }, breaks: 'Code that counts one way for each inner piece and one more, or that divides before it multiplies.', catches: ['Counts two possibilities for every step', 'Also allows a step across the corner', 'Counts one way for each inner piece and one more', 'Divides before it multiplies'] },
    { name: 'Long and narrow', in: { rows: 3, cols: 6 }, breaks: 'Code that also allows a step across the corner, or that counts two possibilities for every step.', catches: ['Counts two possibilities for every step', 'Also allows a step across the corner', 'Counts one way for each inner piece and one more'] },
    { name: 'As large as a normal bar', in: { rows: 6, cols: 4 }, breaks: 'Code that counts one way for each inner piece and one more, or that divides before it multiplies.', catches: ['Counts two possibilities for every step', 'Also allows a step across the corner', 'Counts one way for each inner piece and one more', 'Divides before it multiplies'] },
    { name: 'Random, size 25', size: 25, make: 'random', breaks: 'Ways that are right but too slow. “Walk every way” runs out of time here.', catches: ['walk-every-way', 'Counts two possibilities for every step', 'Also allows a step across the corner', 'Counts one way for each inner piece and one more', 'Divides before it multiplies'] },
    { name: 'Hardest, size 25', size: 25, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Walk every way” runs out of time here.', catches: ['walk-every-way', 'Counts two possibilities for every step', 'Also allows a step across the corner', 'Counts one way for each inner piece and one more', 'Divides before it multiplies'] },
  ],
  random: (r, n) => (n ? { rows: n - r.int(0, 3), cols: n - r.int(0, 3) } : { rows: r.int(1, 6), cols: r.int(1, 6) }),
  worst: (n) => ({ rows: n, cols: n }),
  approaches: [{ code: { js: `
function countWays(rows, cols) {
  const right = cols - 1;
  let ways = 1;                              //@ begin
  for (let k = 1; k < rows; k++) {
    ways = ways * (right + k) / k;           //@ put
  }
  return ways;                               //@ end
}
` } }],
}
