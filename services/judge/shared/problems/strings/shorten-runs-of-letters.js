// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'shortenRuns',
    takes: { text: { type: 'string', label: 'Text', least: 0, upTo: 100000, most: 12, letters: 'a-zA-Z', lettersSay: 'only letters, so that a digit in the answer always is a number' } },
    gives: 'string',
  },
  examples: [
    { in: { text: 'zzzoozzp' }, out: 'z3o2z2p', why: 'The z comes in two runs that are not joined, so each has its own number. The p stands alone and gets none.' },
    { in: { text: 'balloon' }, out: 'bal2o2n', why: 'Only the l and the o stand twice side by side. All others are single.' },
    { in: { text: 'ssssssssssss' }, out: 's12', why: 'Twelve times s is one run. Its number has two digits.' },
  ],
  cases: [
    { name: 'Empty text', in: { text: '' } },
    { name: 'One letter', in: { text: 'k' } },
    { name: 'Two equal letters', in: { text: 'gg' } },
    { name: 'No run at all', in: { text: 'planet' } },
    { name: 'The same letter again later', in: { text: 'aabaa' } },
    { name: 'Capital and small letters', in: { text: 'eeEEe' } },
    { name: 'A run of exactly ten', in: { text: 'bbbbbbbbbbc' } },
    { name: 'A run of nine', in: { text: 'cddddddddd' } },
    { name: 'A run of a hundred and more', in: { text: `x${'y'.repeat(120)}x` } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 12)) {
    const long = n > 20 ? r.pick([3, 30]) : r.pick([2, 3, 12])
    let text = ''
    while (text.length < n) text += r.pick([...'abcB']).repeat(r.int(1, long))
    return { text: text.slice(0, n) }
  },
  worst: (n) => ({ text: 'ab'.repeat(Math.ceil(n / 2)).slice(0, n) }),
  approaches: [{ code: { js: `
function shortenRuns(text) {
  const row = [...text];
  let write = 0, start = 0;                                //@ begin
  while (start < row.length) {
    const letter = row[start];
    let end = start;
    while (end < row.length && row[end] === letter) end++;   //@ run
    row[write++] = letter;                                 //@ letter
    if (end - start > 1) {
      for (const digit of String(end - start)) {           //@ number
        row[write++] = digit;                              //@ number
      }
    }
    start = end;
  }
  return row.slice(0, write).join('');                     //@ end
}
` } }],
}
