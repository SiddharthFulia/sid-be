// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (text, size) => [...text, ...Array(Math.max(0, size - text.length)).fill('')]
export default {
  level: 'easy',
  call: {
    name: 'lastLine',
    takes: {
      first: { type: 'string', label: 'First line', letters: '0-9', lettersSay: 'only digits from 0 to 9', least: 1, upTo: 50, most: 12 },
      lines: { type: 'int', label: 'Number of lines', min: 1, max: 30, most: 7 },
    },
    gives: 'string',
  },
  examples: [
    { in: { first: '2213', lines: 4 }, out: '22132113', why: 'The lines are 2213, 221113, 223113 and 22132113. In the second one, three 1s stand side by side, although they were written for two different digits.' },
    { in: { first: '0009', lines: 2 }, out: '3019', why: 'Three 0s and one 9. The zeros in front belong to the line.' },
    { in: { first: '444444444444', lines: 2 }, out: '124', why: 'Twelve 4s are one run. Its number has two digits, 1 and 2, and then comes the 4.' },
    { in: { first: '22', lines: 7 }, out: '22', why: 'Two 2s are read as 22 again, so all seven lines are the same.' },
  ],
  hidden: [
    { name: 'Only the first line', in: { first: '81', lines: 1 }, breaks: 'Reading once for each line. The first line is not read from anywhere, so with one line nothing happens.', catches: ['Reads one time too often'] },
    { name: 'A single digit', in: { first: '6', lines: 4 }, breaks: 'Ending a run only when another digit comes. Behind the 6 there is none, and the line below stays empty.', catches: ['Loses the last run', 'Leaves out the number of a single digit', 'Writes the digit before the number'] },
    { name: 'A digit comes back', in: { first: '787', lines: 2 }, breaks: 'Counting all 7s of the line. They do not stand side by side, so it is one 7, one 8, one 7.', catches: ['Counts equal digits of the whole line'] },
    { name: 'Two zeros in front', in: { first: '005', lines: 2 }, breaks: 'Turning the line into a number. That leaves only the 5.', catches: ['Takes the line for a number'] },
    { name: 'Runs grow together', in: { first: '113', lines: 3 }, breaks: 'Reading the new line in pairs, as it was written. In 2113 the two 1s belong to two pairs and are one run.' },
    { name: 'Twelve in a row', in: { first: '999999999999', lines: 3 }, breaks: 'Keeping one digit for the number. “Twelve 9s” needs two of them, and the next line is made of 1, 2 and 9.', catches: ['Stops counting at nine'] },
    { name: 'Eleven zeros', in: { first: '00000000000', lines: 2 }, breaks: 'Taking a 0 for nothing at all. Eleven zeros are a run like any other and give 110.', catches: ['Stops counting at nine', 'Takes the line for a number'] },
    { name: 'Thirty lines from one digit', in: { first: '3', lines: 30 }, breaks: 'Stopping at line 29 or going on to line 31. With so many lines, one more or less is easy to miss.', catches: ['Reads one time too often'] },
    { name: 'Largest size, one digit only', size: 50, make: (r, n) => ({ first: '7'.repeat(n), lines: 30 }), breaks: 'Keeping one digit for the number. The second line begins with the 5 and the 0 of fifty.', catches: ['Stops counting at nine'] },
    { name: 'Largest size, two digits in turn', size: 50, make: (r, n) => ({ first: '45'.repeat(n).slice(0, n), lines: 30 }), breaks: 'Cutting each run off the front of the line. That copies the rest every time, and line 29 alone has 198,700 digits in 129,050 runs.' },
    { name: 'Largest size, by chance', size: 50, make: 'random', breaks: 'Joining the new line from two texts for every digit. In some languages the whole line is copied each time.', catches: ['Loses the last run', 'Counts equal digits of the whole line'] },
  ],
  random(r, n = r.int(1, 6)) {
    if (n > 6) return { first: r.word(n, '0123456789'), lines: 30 }
    const abc = r.pick(['1', '12', '23', '013', '0123456789'])
    let first = ''
    while (first.length < n) first += r.word(1, abc).repeat(r.chance(0.1) ? r.int(10, 12) : r.int(1, 3))
    return { first: first.slice(0, 12), lines: r.int(1, 4) }
  },
  approaches: [{ code: { js: `
function lastLine(first, lines) {
  const readers = lines - 1, last = [];                  //@ begin
  const digit = new Array(readers).fill(''), count = new Array(readers).fill(0);   //@ begin

  function hear(k, sign) {
    if (k === readers) {                                 //@ hear
      last.push(sign);                                   //@ last
    } else if (sign === digit[k]) {                      //@ hear
      count[k]++;                                        //@ more
    } else {
      if (count[k] > 0) {                                //@ over
        for (const said of count[k] + digit[k]) hear(k + 1, said);   //@ say
      }
      digit[k] = sign;                                   //@ new
      count[k] = 1;                                      //@ new
    }
  }

  for (const sign of first) hear(0, sign);               //@ feed
  for (let k = 0; k < readers; k++) hear(k, '.');        //@ stop
  return last.join('');                                  //@ end
}
` } }],
}
