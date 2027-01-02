// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'turnStrip',
    takes: { strip: { type: 'long', label: 'Number shown', min: 0, max: 4294967295, most: 9999 } },
    gives: 'long',
  },
  examples: [
    { in: { strip: 44 }, out: 872415232, why: '44 is 32 + 8 + 4: ones at the places 5, 3 and 2. From the other side these are the places 26, 28 and 29.' },
    { in: { strip: 5 }, out: 2684354560, why: 'The ones at the places 0 and 2 go to 31 and 29. The result is above 2,147,483,647, the largest signed number with 32 bits.' },
    { in: { strip: 6144 }, out: 1572864, why: 'The ones at 11 and 12 stand near the middle, so they do not move far: to 20 and 19.' },
    { in: { strip: 0 }, out: 0, why: 'A blank strip looks the same from both sides.' },
  ],
  hidden: [
    { name: 'All fields punched', in: { strip: 4294967295 }, breaks: 'Code that gives a negative number when place 31 is set.', catches: ['Gives a negative number when place 31 is set'] },
    { name: 'Only the field worth 1', in: { strip: 1 }, breaks: 'Code that stops as soon as only zeros are left.', catches: ['Stops as soon as only zeros are left', 'Gives a negative number when place 31 is set', 'Turns the order of the bytes, but not the bits in them'] },
    { name: 'Only the most valuable field', in: { strip: 2147483648 }, breaks: 'Code that turns the order of the bytes, but not the bits in them.', catches: ['Turns the order of the bytes, but not the bits in them'] },
    { name: 'Every other field', in: { strip: 1431655765 }, breaks: 'Code that stops as soon as only zeros are left, or that gives a negative number when place 31 is set.', catches: ['Stops as soon as only zeros are left', 'Gives a negative number when place 31 is set', 'Turns the order of the bytes, but not the bits in them'] },
    { name: 'The right half', in: { strip: 65535 }, breaks: 'Code that stops as soon as only zeros are left, or that gives a negative number when place 31 is set.', catches: ['Stops as soon as only zeros are left', 'Gives a negative number when place 31 is set'] },
    { name: 'The same from both sides', in: { strip: 2147483649 }, breaks: 'Code that turns the order of the bytes, but not the bits in them.', catches: ['Gives a negative number when place 31 is set', 'Turns the order of the bytes, but not the bits in them'] },
    { name: 'Four different bytes', in: { strip: 305419896 }, breaks: 'Code that turns the order of the bytes, but not the bits in them.', catches: ['Stops as soon as only zeros are left', 'Turns the order of the bytes, but not the bits in them'] },
    { name: 'Bytes that are their own mirror', in: { strip: 411116610 }, breaks: 'Code that stops as soon as only zeros are left.', catches: ['Stops as soon as only zeros are left'] },
    { name: 'A large odd number', in: { strip: 3203386111 }, breaks: 'Code that gives a negative number when place 31 is set.', catches: ['Gives a negative number when place 31 is set', 'Turns the order of the bytes, but not the bits in them'] },
  ],
  random: (r) => ({ strip: r.chance(0.2) ? 2 ** r.int(0, 13) : r.int(0, r.pick([15, 255, 9999])) }),
  approaches: [{ code: { js: `
const WIDTHS = [16, 8, 4, 2, 1];
const MASKS = [0x0000ffff, 0x00ff00ff, 0x0f0f0f0f, 0x33333333, 0x55555555];

function turnStrip(strip) {
  let x = strip;                                      //@ begin
  for (let i = 0; i < 5; i++) {
    x = (x & MASKS[i]) << WIDTHS[i] | (x >>> WIDTHS[i]) & MASKS[i];   //@ swap
  }
  return x >>> 0;                                     //@ end
}
` } }],
}
