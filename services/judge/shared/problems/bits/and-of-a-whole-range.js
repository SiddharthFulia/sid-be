// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'alwaysOn',
    takes: {
      first: { type: 'int', label: 'First reading', min: 0, max: 2147483647, most: 255 },
      last: { type: 'int', label: 'Last reading', min: 0, max: 2147483647, most: 255 },
    },
    gives: 'int',
    valid: ({ first, last }) => (first > last ? 'Last reading: the meter only counts up, so it cannot be smaller than the first one.' : undefined),
  },
  examples: [
    { in: { first: 18, last: 23 }, out: 16, why: 'The lamp 2 is on in the morning and in the evening, but it was off at 20 and 21. Only the lamp 16 never went off.' },
    { in: { first: 24, last: 27 }, out: 24, why: '11000, 11001, 11010 and 11011 all begin with 110. The lamps 16 and 8 stay on, and 16 + 8 is 24.' },
    { in: { first: 7, last: 8 }, out: 0, why: 'One litre more turns 0111 into 1000. Not one lamp is on at both readings.' },
    { in: { first: 45, last: 45 }, out: 45, why: 'No water was used. There is only one reading, so all of its lamps stayed on.' },
  ],
  hidden: [
    { name: 'The meter starts at 0', in: { first: 0, last: 5 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'All lamps go off at the last step', in: { first: 12, last: 16 }, breaks: 'Code that leaves out the last reading.', catches: ['Leaves out the last reading'] },
    { name: 'Two readings, one lamp less', in: { first: 5, last: 6 }, breaks: 'Code that forgets the places that were cut off.', catches: ['Forgets the places that were cut off', 'Leaves out the last reading'] },
    { name: 'The last reading decides', in: { first: 43, last: 44 }, breaks: 'Code that keeps only the highest lamp.', catches: ['Forgets the places that were cut off', 'Leaves out the last reading', 'Keeps only the highest lamp'] },
    { name: 'All lamps on', in: { first: 255, last: 255 }, breaks: 'Code that keeps only the highest lamp.', catches: ['Keeps only the highest lamp'] },
    { name: 'A gap in the lamps that stay', in: { first: 80, last: 87 }, breaks: 'Code that forgets the places that were cut off, or that keeps only the highest lamp.', catches: ['Forgets the places that were cut off', 'Keeps only the highest lamp'] },
    { name: 'Four lamps stay on', in: { first: 105, last: 106 }, breaks: 'Code that leaves out the last reading, or that forgets the places that were cut off.', catches: ['Forgets the places that were cut off', 'Leaves out the last reading', 'Keeps only the highest lamp'] },
    { name: 'The largest reading', in: { first: 2147483645, last: 2147483647 }, breaks: 'Code that combines only the first and the last reading.', catches: ['Combines only the first and the last reading', 'Forgets the places that were cut off', 'Keeps only the highest lamp'] },
    { name: 'The highest lamp has just gone on', in: { first: 1073741823, last: 1073741824 }, breaks: 'Code that leaves out the last reading.', catches: ['Leaves out the last reading'] },
    { name: 'From 0 to 0', in: { first: 0, last: 0 }, breaks: 'A loop that waits for the two to become equal only after its first round.' },
    { name: 'Random, size 2,147,483,647', size: 2147483647, make: 'random', breaks: 'Code that combines only the first and the last reading, or that keeps only the highest lamp.', catches: ['Combines only the first and the last reading', 'Forgets the places that were cut off', 'Keeps only the highest lamp'], near: ['every-reading: python'] },
    { name: 'Hardest, size 2,147,483,647', size: 2147483647, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Combine every reading” runs out of time here in Python.', catches: ['every-reading: python', 'Forgets the places that were cut off'], near: ['every-reading: java'] },
  ],
  random(r, n) {
    if (!n) { const last = r.int(0, 120); return { first: Math.max(0, last - r.pick([0, 1, 2, 3, 5, 9, 20])), last } }
    const last = r.int(Math.ceil(n / 2), n)
    return { first: Math.max(0, last - r.int(0, Math.floor(n / 8))), last }
  },
  worst: (n) => ({ first: Math.floor(n / 2) + 1, last: n }),
  approaches: [{ code: { js: `
function alwaysOn(first, last) {              //@ begin
  while (last > first) {                      //@ look
    last &= last - 1;                         //@ drop
  }
  return last;                                //@ done
}
` } }],
}
