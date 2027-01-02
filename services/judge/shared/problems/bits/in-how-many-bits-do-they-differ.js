// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'switchesToFlip',
    takes: {
      before: { type: 'int', label: 'Scene before', min: 0, max: 2147483647, most: 255 },
      after: { type: 'int', label: 'Scene after', min: 0, max: 2147483647, most: 255 },
    },
    gives: 'int',
  },
  examples: [
    { in: { before: 13, after: 6 }, out: 3, why: '13 is 1101 and 6 is 0110. Only the switch worth 4 is on in both scenes. The other three have to be flipped.' },
    { in: { before: 8, after: 7 }, out: 4, why: 'The numbers are neighbours, but 1000 and 0111 have no digit in common.' },
    { in: { before: 21, after: 21 }, out: 0, why: 'The same scene twice. Nobody has to touch a switch.' },
  ],
  hidden: [
    { name: 'Everything goes on', in: { before: 0, after: 31 }, breaks: 'Code that stops when one of the numbers is used up.', catches: ['Stops when one of the numbers is used up', 'Compares the digits in base ten'] },
    { name: 'Everything goes off', in: { before: 9, after: 0 }, breaks: 'Code that compares the digits in base ten.', catches: ['Stops when one of the numbers is used up', 'Compares the digits in base ten'] },
    { name: 'Just as many on, but others', in: { before: 12, after: 3 }, breaks: 'Code that subtracts the numbers of ones.', catches: ['Subtracts the numbers of ones', 'Counts the ones of the difference', 'Stops when one of the numbers is used up', 'Compares the digits in base ten'] },
    { name: 'The second number is longer', in: { before: 5, after: 69 }, breaks: 'Code that stops when one of the numbers is used up, or that compares the digits in base ten.', catches: ['Stops when one of the numbers is used up', 'Compares the digits in base ten'] },
    { name: 'Only the highest switch', in: { before: 1073741823, after: 2147483647 }, breaks: 'Code that stops when one of the numbers is used up, or that compares the digits in base ten.', catches: ['Stops when one of the numbers is used up', 'Compares the digits in base ten'] },
    { name: 'Only the lowest switch', in: { before: 6, after: 7 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'All 31 switches', in: { before: 1431655765, after: 715827882 }, breaks: 'Code that counts the ones of the difference.', catches: ['Subtracts the numbers of ones', 'Counts the ones of the difference', 'Stops when one of the numbers is used up', 'Compares the digits in base ten'] },
    { name: 'Both dark', in: { before: 0, after: 0 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Differences in the upper half', in: { before: 2147418112, after: 65535 }, breaks: 'Code that subtracts the numbers of ones, or that counts the ones of the difference.', catches: ['Subtracts the numbers of ones', 'Counts the ones of the difference', 'Stops when one of the numbers is used up', 'Compares the digits in base ten'] },
  ],
  random: (r) => ({ before: r.int(0, 255), after: r.int(0, 255) }),
  approaches: [{ code: { js: `
function switchesToFlip(before, after) {
  let differ = before ^ after;                //@ xor
  let count = 0;
  while (differ > 0) {
    differ &= differ - 1;                     //@ remove
    count++;                                  //@ remove
  }
  return count;                               //@ done
}
` } }],
}
