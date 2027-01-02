// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'waysToSplit',
    takes: { chairs: { type: 'int', label: 'Number of chairs', min: 1, max: 15000, most: 9 } },
    gives: 'int',
  },
  examples: [
    { in: { chairs: 7 }, out: 15, why: 'By the number of rows: 1 way with one row, 3 with two, 4 with three, 3 with four, 2 with five, and 1 each with six and seven.' },
    { in: { chairs: 4 }, out: 5, why: '4, 3 + 1, 2 + 2, 2 + 1 + 1 and 1 + 1 + 1 + 1.' },
    { in: { chairs: 1 }, out: 1, why: 'One chair makes one row.' },
    { in: { chairs: 9 }, out: 30, why: 'Two chairs more than in the first example, and already twice as many ways.' },
  ],
  hidden: [
    { name: 'Two chairs', in: { chairs: 2 }, breaks: 'Code that allows each length only once.', catches: ['Allows each length only once'] },
    { name: 'Three chairs', in: { chairs: 3 }, breaks: 'Code that counts other orders of the rows again.', catches: ['Counts other orders of the rows again', 'Allows each length only once'] },
    { name: 'Five chairs', in: { chairs: 5 }, breaks: 'Code that adds at every distance and takes nothing back.', catches: ['Counts other orders of the rows again', 'Allows each length only once', 'Adds at every distance and takes nothing back'] },
    { name: 'A dozen', in: { chairs: 12 }, breaks: 'Code that adds at every distance and takes nothing back, or that counts other orders of the rows again.', catches: ['Counts other orders of the rows again', 'Allows each length only once', 'Adds at every distance and takes nothing back'] },
    { name: 'Fifteen chairs', in: { chairs: 15 }, breaks: 'Code that allows each length only once, or that adds at every distance and takes nothing back.', catches: ['Counts other orders of the rows again', 'Allows each length only once', 'Adds at every distance and takes nothing back'] },
    { name: 'Twenty-two chairs', in: { chairs: 22 }, breaks: 'Code that counts other orders of the rows again, or that allows each length only once.', catches: ['Counts other orders of the rows again', 'Allows each length only once', 'Adds at every distance and takes nothing back'] },
    { name: 'The first count with six digits', in: { chairs: 46 }, breaks: 'Code that adds at every distance and takes nothing back, or that counts other orders of the rows again.', catches: ['Counts other orders of the rows again', 'Allows each length only once', 'Adds at every distance and takes nothing back'] },
    { name: 'Forty-eight chairs', in: { chairs: 48 }, breaks: 'Code that gives back a negative remainder.', catches: ['Counts other orders of the rows again', 'Allows each length only once', 'Adds at every distance and takes nothing back', 'Gives back a negative remainder'] },
    { name: 'Forty-nine chairs', in: { chairs: 49 }, breaks: 'Code that gives back a negative remainder, or that allows each length only once.', catches: ['Counts other orders of the rows again', 'Allows each length only once', 'Adds at every distance and takes nothing back', 'Gives back a negative remainder'] },
    { name: 'A deck of cards', in: { chairs: 52 }, breaks: 'Code that gives back a negative remainder, or that adds at every distance and takes nothing back.', catches: ['Counts other orders of the rows again', 'Allows each length only once', 'Adds at every distance and takes nothing back', 'Gives back a negative remainder'] },
    { name: 'Random, size 15,000', size: 15000, make: 'random', breaks: 'Ways that are right but too slow. “List all ways, longest row first” and “Count by the number of rows” run out of time here in some languages.', catches: ['list-them-all', 'count-by-rows: python', 'Counts other orders of the rows again', 'Allows each length only once', 'Adds at every distance and takes nothing back', 'Gives back a negative remainder'] },
    { name: 'Hardest, size 15,000', size: 15000, make: 'worst', breaks: '“List all ways, longest row first” and “Count by the number of rows” run out of time here in some languages.', catches: ['list-them-all', 'count-by-rows: python', 'Counts other orders of the rows again', 'Allows each length only once', 'Adds at every distance and takes nothing back'], near: ['count-by-rows: js'] },
  ],
  random: (r, n) => ({ chairs: n ? r.int(Math.ceil(n * 0.7), n) : r.int(1, 9) }),
  worst: (n) => ({ chairs: n }),
  approaches: [{ code: { js: `
function waysToSplit(chairs) {
  const gaps = [];
  for (let k = 1; k * (3 * k - 1) / 2 <= chairs; k++) {
    const sign = k % 2 === 1 ? 1 : -1;
    gaps.push([k * (3 * k - 1) / 2, sign]);      //@ near
    gaps.push([k * (3 * k + 1) / 2, sign]);      //@ far
  }
  const ways = [1];                              //@ start
  for (let n = 1; n <= chairs; n++) {
    let count = 0;
    for (const [gap, sign] of gaps) {
      if (gap > n) break;
      count += sign * ways[n - gap];             //@ add
    }
    count %= 100000;
    ways.push(count < 0 ? count + 100000 : count);   //@ keep
  }
  return ways[chairs];                           //@ end
}
` } }],
}
