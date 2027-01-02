// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['bits'],
  call: {
    name: 'allRows',
    takes: { n: { type: 'int', label: 'Number of switches', min: 1, max: 10, most: 4 } },
    gives: 'string[]',
  },
  examples: [
    { in: { n: 3 }, out: ['000', '001', '010', '011', '100', '101', '110', '111'], why: 'Three switches with two positions each: 2 · 2 · 2 = 8 rows.' },
    { in: { n: 2 }, out: ['00', '01', '10', '11'], why: '01 and 10 are different settings. 01 comes first, because it begins with 0.' },
    { in: { n: 1 }, out: ['0', '1'], why: 'A single switch is off or on.' },
  ],
  hidden: [
    { name: 'Four switches, 16 rows', in: { n: 4 }, breaks: 'Code that puts the new sign at the end, in two halves.', catches: ['Puts the new sign at the end, in two halves', 'Loses the zeros at the front', 'Turns on only one switch at a time'] },
    { name: 'Five switches, 32 rows', in: { n: 5 }, breaks: 'Code that loses the zeros at the front.', catches: ['Puts the new sign at the end, in two halves', 'Loses the zeros at the front', 'Turns on only one switch at a time'] },
    { name: 'Six switches, 64 rows', in: { n: 6 }, breaks: 'Code that turns on only one switch at a time.', catches: ['Puts the new sign at the end, in two halves', 'Loses the zeros at the front', 'Turns on only one switch at a time'] },
    { name: 'Seven switches, 128 rows', in: { n: 7 }, breaks: 'Code that puts the new sign at the end, in two halves.', catches: ['Puts the new sign at the end, in two halves', 'Loses the zeros at the front', 'Turns on only one switch at a time'] },
    { name: 'Nine switches, 512 rows', in: { n: 9 }, breaks: 'Code that loses the zeros at the front, or that turns on only one switch at a time.', catches: ['Puts the new sign at the end, in two halves', 'Loses the zeros at the front', 'Turns on only one switch at a time'] },
    { name: 'Ten switches, 1,024 rows', in: { n: 10 }, breaks: 'Code that puts the new sign at the end, in two halves.', catches: ['Puts the new sign at the end, in two halves', 'Loses the zeros at the front', 'Turns on only one switch at a time'] },
  ],
  random: (r) => ({ n: r.int(1, 4) }),
  approaches: [{ code: { js: `
function allRows(n) {
  const found = [];
  for (let number = 0; number < 2 ** n; number++) {   //@ begin
    let row = "";
    for (let place = n - 1; place >= 0; place--) {
      row += number >> place & 1;                   //@ read
    }
    found.push(row);                                //@ keep
  }
  return found;                                     //@ end
}
` } }],
}
