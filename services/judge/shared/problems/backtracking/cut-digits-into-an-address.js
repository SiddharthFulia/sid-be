// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'possibleAddresses',
    takes: { digits: { type: 'string', label: 'Digits on the label', least: 4, upTo: 12, most: 12, letters: '0-9', lettersSay: 'only digits' } },
    gives: 'string[]',
  },
  examples: [
    { in: { digits: '430165139' }, out: ['4.30.165.139', '43.0.165.139'], why: 'The last two numbers have to be 165 and 139. If they took fewer digits, the first two would be left with a number above 255 or a zero in front. 43.01.65.139 has a zero in front, so it does not count.' },
    { in: { digits: '10203' }, out: ['1.0.20.3', '10.2.0.3'], why: 'A 0 may stand alone, but nothing may follow it in the same number. 1.02.0.3 is not allowed.' },
    { in: { digits: '9993' }, out: ['9.9.9.3'], why: 'Four digits for four numbers, so each gets one.' },
    { in: { digits: '256256256256' }, out: [], why: 'Twelve digits need three for each number, and 256 is one too many.' },
  ],
  hidden: [
    { name: 'Four zeros', in: { digits: '0000' }, breaks: 'Code that forbids the number 0 as well.', catches: ['Forbids the number 0 as well'] },
    { name: 'Five zeros, one too many', in: { digits: '00000' }, breaks: 'Code that allows zeros in front of a number.', catches: ['Allows zeros in front of a number', 'Forgets digits that are left at the end'] },
    { name: 'The largest address', in: { digits: '255255255255' }, breaks: 'Code that forgets digits that are left at the end.', catches: ['Forgets digits that are left at the end'] },
    { name: '255 or two numbers', in: { digits: '2551255' }, breaks: 'Code that takes every part of up to three digits.', catches: ['Takes every part of up to three digits', 'Forgets digits that are left at the end'] },
    { name: 'Zeros in the middle', in: { digits: '1002003' }, breaks: 'Code that allows zeros in front of a number, or that forbids the number 0 as well.', catches: ['Allows zeros in front of a number', 'Forbids the number 0 as well', 'Forgets digits that are left at the end'] },
    { name: 'Eight ones, many ways', in: { digits: '11111111' }, breaks: 'Code that forgets digits that are left at the end.', catches: ['Forgets digits that are left at the end'] },
    { name: 'Eleven digits', in: { digits: '24925525610' }, breaks: 'Code that takes every part of up to three digits, or that forgets digits that are left at the end.', catches: ['Takes every part of up to three digits', 'Forgets digits that are left at the end'] },
    { name: 'All nines, too large', in: { digits: '99999999999' }, breaks: 'Code that takes every part of up to three digits, or that forgets digits that are left at the end.', catches: ['Takes every part of up to three digits', 'Forgets digits that are left at the end'] },
  ],
  same: 'any order',
  random: (r, n = r.pick([4, 5, 6, 7, 8, 9, 10])) => ({ digits: r.word(n, r.pick(['012', '1234567890', '00125'])) }),
  worst: (n) => ({ digits: '1'.repeat(n) }),
  approaches: [{ code: { js: `
function possibleAddresses(digits) {
  const found = [], parts = [];                       //@ begin

  function cut(from) {
    if (parts.length === 4) {
      found.push(parts.join('.'));                    //@ full
      return;
    }
    const rest = digits.length - from, after = 3 - parts.length;
    const shortest = Math.max(1, rest - 3 * after);   //@ length
    const longest = Math.min(3, rest - after);        //@ length
    for (let length = shortest; length <= longest; length++) {
      const part = digits.slice(from, from + length);   //@ part
      if (Number(part) > 255 || (length > 1 && part[0] === '0')) break;   //@ skip
      parts.push(part);                               //@ take
      cut(from + length);
      parts.pop();
    }
  }

  cut(0);
  return found;                                       //@ end
}
` } }],
}
