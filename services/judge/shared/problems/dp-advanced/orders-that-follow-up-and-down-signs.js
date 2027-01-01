// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['dp-sequences'],
  call: {
    name: 'countTunes',
    takes: { signs: { type: 'string', label: 'Signs, U or D', letters: 'DU', lettersSay: 'only the letters U and D', least: 1, upTo: 1000, most: 5 } },
    gives: 'int',
  },
  examples: [
    { in: { signs: 'UDU' }, out: 5, why: 'With the notes 1 to 4: 1 3 2 4, 1 4 2 3, 2 3 1 4, 2 4 1 3 and 3 4 1 2.' },
    { in: { signs: 'UDDU' }, out: 11, why: 'Five notes have 120 orders, and 11 of them go up, down, down and up.' },
    { in: { signs: 'UUD' }, out: 3, why: 'The highest note stands in the third place. Any of the other three can come last, and the two that are left go up.' },
    { in: { signs: 'UUU' }, out: 1, why: 'The tune only goes up, so the notes come in order.' },
  ],
  cases: [
    { name: 'One sign up', in: { signs: 'U' } },
    { name: 'One sign down', in: { signs: 'D' } },
    { name: 'Only down', in: { signs: 'DDDD' } },
    { name: 'Up and then down', in: { signs: 'UUDD' } },
    { name: 'Down and then up', in: { signs: 'DDU' } },
    { name: 'In turn, five signs', in: { signs: 'UDUDU' } },
    { name: 'Eight signs without a pattern', in: { signs: 'DUUDDDUD' } },
    { name: 'In turn, eight signs', in: { signs: 'DUDUDUDU' } },
    { name: 'The first count with five digits', in: { signs: 'UDUDUDUDU' } },
  ],
  large: [8, 1000],
  random: (r, n) => ({ signs: r.word(n ?? r.int(1, 5), 'UD') }),
  worst: (n) => ({ signs: 'UD'.repeat(n).slice(0, n) }),
  approaches: [{ code: { js: `
function countTunes(signs) {
  let before = [1];                                  //@ start
  for (const sign of signs) {
    const size = before.length, now = Array(size + 1).fill(0);
    if (sign === 'U') {
      for (let lower = 1; lower <= size; lower++) {
        now[lower] = (now[lower - 1] + before[lower - 1]) % 10000;   //@ up
      }
    } else {
      for (let lower = size - 1; lower >= 0; lower--) {
        now[lower] = (now[lower + 1] + before[lower]) % 10000;   //@ down
      }
    }
    before = now;
  }
  let total = 0;
  for (const ways of before) total += ways;          //@ end
  return total % 10000;
}
` } }],
}
