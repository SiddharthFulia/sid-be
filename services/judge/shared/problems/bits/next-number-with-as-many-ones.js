// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'nextSeating',
    takes: {
      chairs: { type: 'int', label: 'Chairs', min: 1, max: 30, most: 7 },
      seating: { type: 'int', label: 'Last picture', min: 1, max: 1073741823, most: 127 },
    },
    gives: 'int',
    valid: ({ chairs, seating }) => (seating >= 2 ** chairs ? `Last picture: with this many chairs the largest number is ${2 ** chairs - 1}.` : undefined),
  },
  examples: [
    { in: { chairs: 7, seating: 46 }, out: 51, why: '46 is 0101110, four guests. 47 has five ones, 48 has two, 49 and 50 have three. 51 is 0110011 and has four again.' },
    { in: { chairs: 4, seating: 3 }, out: 5, why: 'After 0011 comes 0101. The guest on chair 2 moves one chair to the left, the other one stays.' },
    { in: { chairs: 5, seating: 8 }, out: 16, why: 'A single guest moves on by one chair: 01000 becomes 10000.' },
    { in: { chairs: 4, seating: 12 }, out: -1, why: 'In 1100 both guests sit at the left end. No picture of two guests has a larger number.' },
  ],
  cases: [
    { name: 'One chair', in: { chairs: 1, seating: 1 } },
    { name: 'All chairs taken', in: { chairs: 5, seating: 31 } },
    { name: 'All guests at the right end', in: { chairs: 6, seating: 7 } },
    { name: 'All guests at the left end', in: { chairs: 6, seating: 56 } },
    { name: 'One guest at the left end', in: { chairs: 7, seating: 64 } },
    { name: 'The left one has to wait', in: { chairs: 6, seating: 41 } },
    { name: 'A block with free chairs behind it', in: { chairs: 7, seating: 28 } },
    { name: 'A block that reaches the left end', in: { chairs: 6, seating: 52 } },
    { name: 'The last picture of 30 chairs', in: { chairs: 30, seating: 1073741820 } },
    { name: 'The guest reaches chair 30', in: { chairs: 30, seating: 536870912 - 1048576 } },
    { name: 'All thirty chairs are taken', in: { chairs: 30, seating: 1073741823 } },
  ],
  large: [10, 20, 30],
  random(r, n) {
    const chairs = n ?? r.int(1, 7)
    return { chairs, seating: r.int(1, 2 ** chairs - 1) }
  },
  worst: (n) => ({ chairs: n, seating: 2 ** (n - 1) - 1 }),
  approaches: [{ code: { js: `
function nextSeating(chairs, seating) {
  const low = seating & -seating;                 //@ low
  const up = seating + low;                       //@ up
  if (up >> chairs > 0) return -1;                //@ end
  const change = seating ^ up;                    //@ change
  const others = (change / low) >> 2;             //@ rest
  return up | others;                             //@ done
}
` } }],
}
