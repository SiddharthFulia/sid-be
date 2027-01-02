// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'stampable',
    takes: {
      digits: { type: 'int', label: 'Number of digits', min: 1, max: 16, most: 4 },
      lost: { type: 'int', label: 'Lost stamp', min: 0, max: 9, most: 9 },
    },
    gives: 'long',
  },
  examples: [
    { in: { digits: 3, lost: 4 }, out: 648, why: 'The first digit can be 1, 2, 3, 5, 6, 7, 8 or 9. At the other two places the 0 is allowed as well. That makes 8 · 9 · 9.' },
    { in: { digits: 2, lost: 0 }, out: 81, why: 'No number begins with a 0 anyway. So 9 digits are left at the first place and 9 at the second.' },
    { in: { digits: 1, lost: 7 }, out: 9, why: 'The numbers 0 to 9 without the 7.' },
  ],
  hidden: [
    { name: 'One digit, the 0 is lost', in: { digits: 1, lost: 0 }, breaks: 'Counting the 0 among the numbers that are left. Its stamp is the lost one, so only 1 to 9 can be printed.' },
    { name: 'One digit, the 9 is lost', in: { digits: 1, lost: 9 }, breaks: 'Forbidding the 0 at the first place here too. The number 0 has one digit, and it can be stamped.', catches: ['Forgets that 0 is a number'] },
    { name: 'Two digits, the 1 is lost', in: { digits: 2, lost: 1 }, breaks: 'Allowing a 0 in front. 05 is not a number with two digits.', catches: ['Lets numbers begin with a 0'] },
    { name: 'Three digits, the 0 is lost', in: { digits: 3, lost: 0 }, breaks: 'Taking 8 choices at the first place for every lost stamp. The 0 is forbidden there anyway, so 9 are left.', catches: ['Takes 8 at the first place, also for the 0'] },
    { name: 'Four digits, the 4 is lost', in: { digits: 4, lost: 4 }, breaks: 'Taking away the numbers with a 4 at each place one after the other. 4,414 is taken away three times then.', catches: ['Takes 4,414 away three times', 'Counts shorter numbers too'] },
    { name: 'Six digits', size: 6, make: (r, n) => ({ digits: n, lost: 3 }), breaks: 'Adding the numbers with fewer digits. Only those with exactly six count.', catches: ['Counts shorter numbers too'] },
    { name: '11 digits', size: 11, make: (r, n) => ({ digits: n, lost: 4 }), breaks: 'A 32-bit number. 27,894,275,208 is almost thirteen times as much as fits into it.', catches: ['Multiplies with 32 bits', 'number-by-number'] },
    { name: 'Most digits, the 8 is lost', size: 16, make: 'worst', breaks: 'Looking at the numbers one by one. There are 9 million billions with 16 digits.', catches: ['Multiplies with 32 bits', 'number-by-number'] },
    { name: 'Most digits, the 0 is lost', size: 16, make: (r, n) => ({ digits: n, lost: 0 }), breaks: 'The two cases at the first place mixed up, in the largest number that can come out.', catches: ['Takes 8 at the first place, also for the 0', 'number-by-number'] },
  ],
  random: (r, n) => ({ digits: n ?? r.int(1, 4), lost: r.chance(0.3) ? 0 : r.int(1, 9) }),
  worst: (n) => ({ digits: n, lost: 8 }),
  approaches: [{ code: { js: `
function stampable(digits, lost) {
  if (digits === 1) return 9;                      //@ single
  let count = lost === 0 ? 9 : 8;                  //@ begin
  for (let place = 1; place < digits; place++) {
    count *= 9;                                    //@ grow
  }
  return count;                                    //@ end
}
` } }],
}
