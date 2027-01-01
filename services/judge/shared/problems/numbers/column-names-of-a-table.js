// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'columnName',
    takes: { n: { type: 'long', label: 'Column number', min: 1, max: 1000000000000000, most: 9999 } },
    gives: 'string',
  },
  examples: [
    { in: { n: 52 }, out: 'AZ', why: '1 to 26 are the names with one letter. Then 26 names begin with an A, from AA to AZ, and AZ is the last of them.' },
    { in: { n: 27 }, out: 'AA', why: 'Z is column 26. The next name needs two letters, and the first of those is AA.' },
    { in: { n: 26 }, out: 'Z', why: 'The last name with a single letter.' },
    { in: { n: 703 }, out: 'AAA', why: 'There are 26 names with one letter and 676 with two, together 702.' },
  ],
  cases: [
    { name: 'The first column', in: { n: 1 } },
    { name: 'Behind AZ', in: { n: 53 } },
    { name: 'The last with two letters', in: { n: 702 } },
    { name: 'Two different letters', in: { n: 80 } },
    { name: 'Two Z at the end', in: { n: 1378 } },
    { name: 'The last with three letters', in: { n: 18278 } },
    { name: 'The first with four letters', in: { n: 18279 } },
    { name: 'One below a million', in: { n: 999999 } },
  ],
  large: [1000000, 1000000000000000],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n * 0.9), n) : r.pick([r.int(1, 60), 26 * r.int(1, 60), r.int(600, 2000)]) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function columnName(n) {
  let name = "";
  while (n > 0) {                            //@ more
    n--;                                     //@ back
    name = String.fromCharCode(65 + (n % 26)) + name;   //@ letter
    n = Math.floor(n / 26);                  //@ rows
  }
  return name;                               //@ end
}
` } }],
}
