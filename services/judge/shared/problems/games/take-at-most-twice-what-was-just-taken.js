// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['number-theory'],
  call: {
    name: 'firstTear',
    takes: { stamps: { type: 'long', label: 'Stamps on the roll', min: 2, max: 1000000000000000, most: 130 } },
    gives: 'long',
  },
  examples: [
    { in: { stamps: 11 }, out: 3, why: 'You tear off 3 and leave 8. Your cousin may take up to 6, and whatever it is, you can answer it. If you begin with 1, up to 2 of the other 10 are allowed, and with 2 stamps your cousin leaves 8 to you.' },
    { in: { stamps: 21 }, out: 0, why: 'No first tear wins. After 7 stamps or more the rest can be taken at once, and for each smaller number there is a good answer as well.' },
    { in: { stamps: 70 }, out: 2, why: 'After 2 stamps 68 are left, and your cousin may take up to 4. With 15 stamps you would win too, but 2 is less.' },
  ],
  hidden: [
    { name: 'Two stamps', in: { stamps: 2 }, breaks: 'Taking the whole roll with the first tear. You have to take one, and your cousin takes the other.', catches: ['Takes the whole roll at once'] },
    { name: 'Four stamps', in: { stamps: 4 }, breaks: 'Calling every power of two lost. That belongs to the game where nobody may take more than the other one just did.', catches: ['Splits into powers of two'] },
    { name: 'A number of the row', in: { stamps: 34 }, breaks: 'Returning the smallest part even if it is the only one. That would be the whole roll.', catches: ['Takes the whole roll at once'] },
    { name: 'Three parts', in: { stamps: 12 }, breaks: 'Taking away everything beyond the largest part. 4 stamps allow 8 to your cousin, and that is the whole rest. 1 is right.', catches: ['Leaves the largest part'] },
    { name: 'Four parts', in: { stamps: 54 }, breaks: 'Leaving a multiple of 3, as if 1 or 2 were the only tears. The limit grows with every tear.', catches: ['Leaves a multiple of three'] },
    { name: 'A power of two', in: { stamps: 32 }, breaks: 'Calling every power of two lost. 32 is 21 and 8 and 3, so 3 stamps win.', catches: ['Splits into powers of two'] },
    { name: 'One below a number of the row', in: { stamps: 88 }, breaks: 'Stopping after the first two parts. 88 is 55, 21, 8, 3 and 1, every second number of the row.', catches: ['Leaves the largest part'] },
    { name: 'A longer roll', size: 200000, make: (r, n) => ({ stamps: n }), breaks: 'Working out the answer for every length and every limit. Two hundred thousand of both would be far too many pairs.' },
    { name: 'Largest number of the row', size: 806515533049393, make: (r, n) => ({ stamps: n }), want: () => 0, breaks: 'A list with an entry for every length of the roll. This length is the 72nd number of the row, and no first tear wins.', catches: ['list-of-lengths', 'Takes the whole roll at once'] },
    { name: 'Two parts far apart', size: 806515533049401, make: (r, n) => ({ stamps: n }), want: () => 8, breaks: 'Counting in 32 bits. The small part of 8 stamps is lost as soon as the large one is rounded.', catches: ['list-of-lengths', 'Counts in 32 bits'] },
    { name: 'Two large parts', size: 809020263831354, make: (r, n) => ({ stamps: n }), want: () => 2504730781961, breaks: 'Believing that the first tear is always small. Here more than two thousand billion stamps are needed.', catches: ['list-of-lengths', 'Counts in 32 bits'] },
    { name: 'Largest roll', size: 1000000000000000, make: (r, n) => ({ stamps: n }), want: () => 3, breaks: 'A list with an entry for every length of the roll. And the number does not fit into 32 bits.', catches: ['list-of-lengths', 'Counts in 32 bits'] },
  ],
  random: (r, n) => ({ stamps: n ? r.int(Math.max(2, n >> 1), Math.max(2, n)) : r.int(2, 130) }),
  worst: (n) => ({ stamps: Math.max(2, n) }),
  approaches: [{ code: { js: `
function firstTear(stamps) {
  const row = [1, 2];
  while (row.at(-1) < stamps) {
    row.push(row.at(-1) + row.at(-2));           //@ row
  }
  let left = stamps, last = 0;
  for (const part of row.reverse()) {
    if (part > left || left === 0) continue;
    left -= part;                                //@ part
    last = part;
  }
  return last < stamps ? last : 0;               //@ done
}
` } }],
}
