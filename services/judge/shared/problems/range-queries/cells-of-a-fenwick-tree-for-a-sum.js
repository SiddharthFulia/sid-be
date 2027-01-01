// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['bits'],
  call: {
    name: 'cellsFor',
    takes: { k: { type: 'int', label: 'How many numbers', min: 0, max: 1000000000, most: 12 } },
    gives: 'int[]',
  },
  examples: [
    { in: { k: 11 }, out: [11, 10, 8], why: 'Cell 11 covers the 11th number, cell 10 the 9th and 10th, cell 8 all from the 1st to the 8th.' },
    { in: { k: 6 }, out: [6, 4], why: '6 is 110, so cell 6 covers the 5th and 6th number. Cell 4 covers the first four.' },
    { in: { k: 8 }, out: [8], why: 'A power of two has only a single one. Its cell covers everything from the beginning.' },
    { in: { k: 0 }, out: [], why: 'There is nothing to add.' },
  ],
  cases: [
    { name: 'One number', in: { k: 1 } },
    { name: 'Two numbers', in: { k: 2 } },
    { name: 'All ones in base two', in: { k: 7 } },
    { name: 'Ones and zeros in turn', in: { k: 170 } },
    { name: 'One before a power of two', in: { k: 1048575 } },
    { name: 'A large power of two', in: { k: 1048576 } },
    { name: 'One after a power of two', in: { k: 65537 } },
    { name: 'Many zeros at the end', in: { k: 96 } },
  ],
  large: [1000, 1000000, 1000000000],
  random: (r, n) => ({ k: n === undefined ? r.int(0, 12) : r.int(Math.floor(n / 2), n) }),
  worst: (n) => ({ k: n }),
  approaches: [{ code: { js: `
function cellsFor(k) {
  const cells = [];
  while (k > 0) {
    cells.push(k);                                      //@ take
    k -= k & -k;                                        //@ less
  }
  return cells;                                         //@ done
}
` } }],
}
