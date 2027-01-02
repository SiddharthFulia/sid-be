// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['dp-sequences', 'dp-advanced'],
  call: {
    name: 'lampsFor',
    takes: { n: { type: 'int', label: 'Visitors in the evening', min: 0, max: 100000, most: 15 } },
    gives: 'int[]',
  },
  examples: [
    { in: { n: 9 }, out: [0, 1, 1, 2, 1, 2, 2, 3, 1, 2], why: 'At 7 the lamps 4, 2 and 1 burn, that is three. At 8 a single new lamp comes on and these three go out.' },
    { in: { n: 2 }, out: [0, 1, 1], why: '1 and 2 each have a lamp of their own.' },
    { in: { n: 0 }, out: [0], why: 'Nobody came. The list still has an entry for the 0, and no lamp burns.' },
  ],
  hidden: [
    { name: 'One visitor', in: { n: 1 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Three visitors', in: { n: 3 }, breaks: 'Code that leaves out the brackets around the last digit.', catches: ['Leaves out the brackets around the last digit', 'Adds one for every halving, whatever was cut off', 'Counts the ones in base ten'] },
    { name: 'All three lamps on at the end', in: { n: 7 }, breaks: 'Code that adds one each time and starts over at a power of two.', catches: ['Adds one each time and starts over at a power of two', 'Leaves out the brackets around the last digit', 'Adds one for every halving, whatever was cut off', 'Counts the ones in base ten'] },
    { name: 'A new lamp comes on at the end', in: { n: 8 }, breaks: 'Code that adds one for every halving, whatever was cut off.', catches: ['Adds one each time and starts over at a power of two', 'Leaves out the brackets around the last digit', 'Adds one for every halving, whatever was cut off', 'Counts the ones in base ten'] },
    { name: 'Stops in the middle of a block', in: { n: 13 }, breaks: 'Code that counts the ones in base ten.', catches: ['Adds one each time and starts over at a power of two', 'Leaves out the brackets around the last digit', 'Adds one for every halving, whatever was cut off', 'Counts the ones in base ten'] },
    { name: 'All four lamps on at the end', in: { n: 15 }, breaks: 'Code that adds one each time and starts over at a power of two, or that leaves out the brackets around the last digit.', catches: ['Adds one each time and starts over at a power of two', 'Leaves out the brackets around the last digit', 'Adds one for every halving, whatever was cut off', 'Counts the ones in base ten'] },
    { name: 'More than sixteen numbers', in: { n: 40 }, breaks: 'Code that adds one for every halving, whatever was cut off.', catches: ['Adds one each time and starts over at a power of two', 'Leaves out the brackets around the last digit', 'Adds one for every halving, whatever was cut off', 'Counts the ones in base ten'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that counts the ones in base ten, or that adds one each time and starts over at a power of two.', catches: ['Adds one each time and starts over at a power of two', 'Leaves out the brackets around the last digit', 'Adds one for every halving, whatever was cut off', 'Counts the ones in base ten'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that leaves out the brackets around the last digit.', catches: ['Adds one each time and starts over at a power of two', 'Leaves out the brackets around the last digit', 'Adds one for every halving, whatever was cut off', 'Counts the ones in base ten'] },
  ],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n / 2), n) : r.int(0, 15) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function lampsFor(n) {
  const counts = [0];                         //@ begin
  for (let i = 1; i <= n; i++) {
    counts.push(counts[i & (i - 1)] + 1);     //@ look
  }
  return counts;                              //@ done
}
` } }],
}
