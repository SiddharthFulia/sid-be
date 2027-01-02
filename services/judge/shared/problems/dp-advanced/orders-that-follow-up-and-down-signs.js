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
  hidden: [
    { name: 'One sign up', in: { signs: 'U' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'One sign down', in: { signs: 'D' }, breaks: 'Code that forgets that the old note moves up when a new one comes in below.', catches: ['Forgets that the old note moves up when a new one comes in below'] },
    { name: 'Only down', in: { signs: 'DDDD' }, breaks: 'Code that forgets that the old note moves up when a new one comes in below.', catches: ['Forgets that the old note moves up when a new one comes in below'] },
    { name: 'Up and then down', in: { signs: 'UUDD' }, breaks: 'Code that forgets which notes go to the left of the highest one.', catches: ['Lets a note sound twice', 'Forgets that the old note moves up when a new one comes in below', 'Forgets which notes go to the left of the highest one', 'Only counts tunes that end with the highest or the lowest note'] },
    { name: 'Down and then up', in: { signs: 'DDU' }, breaks: 'Code that lets a note sound twice.', catches: ['Lets a note sound twice', 'Forgets that the old note moves up when a new one comes in below', 'Only counts tunes that end with the highest or the lowest note'] },
    { name: 'In turn, five signs', in: { signs: 'UDUDU' }, breaks: 'Code that only counts tunes that end with the highest or the lowest note.', catches: ['Lets a note sound twice', 'Forgets that the old note moves up when a new one comes in below', 'Forgets which notes go to the left of the highest one', 'Only counts tunes that end with the highest or the lowest note'] },
    { name: 'Eight signs without a pattern', in: { signs: 'DUUDDDUD' }, breaks: 'Code that forgets which notes go to the left of the highest one, or that lets a note sound twice.', catches: ['Lets a note sound twice', 'Forgets that the old note moves up when a new one comes in below', 'Forgets which notes go to the left of the highest one', 'Only counts tunes that end with the highest or the lowest note'] },
    { name: 'In turn, eight signs', in: { signs: 'DUDUDUDU' }, breaks: 'Code that only counts tunes that end with the highest or the lowest note, or that forgets which notes go to the left of the highest one.', catches: ['Lets a note sound twice', 'Forgets that the old note moves up when a new one comes in below', 'Forgets which notes go to the left of the highest one', 'Only counts tunes that end with the highest or the lowest note'] },
    { name: 'The first count with five digits', in: { signs: 'UDUDUDUDU' }, breaks: 'Code that lets a note sound twice, or that only counts tunes that end with the highest or the lowest note.', catches: ['Lets a note sound twice', 'Forgets that the old note moves up when a new one comes in below', 'Forgets which notes go to the left of the highest one', 'Only counts tunes that end with the highest or the lowest note'] },
    { name: 'Random, size 1,000', size: 1000, make: 'random', breaks: 'Ways that are right but too slow. “Write every tune, note by note” runs out of time here.', catches: ['write-every-tune', 'Lets a note sound twice', 'Forgets that the old note moves up when a new one comes in below', 'Only counts tunes that end with the highest or the lowest note'], near: ['lower-notes-than-the-last: python'] },
    { name: 'Hardest, size 1,000', size: 1000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Write every tune, note by note” runs out of time here.', catches: ['write-every-tune', 'Lets a note sound twice', 'Forgets that the old note moves up when a new one comes in below', 'Only counts tunes that end with the highest or the lowest note'], near: ['lower-notes-than-the-last: python'] },
  ],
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
