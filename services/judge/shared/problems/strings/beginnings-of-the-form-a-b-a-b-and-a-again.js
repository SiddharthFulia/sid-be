// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'very hard',
  sections: ['advanced-strings'],
  call: {
    name: 'possibleEnds',
    takes: {
      tune: { type: 'string', label: 'Tune', least: 1, upTo: 500000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      verses: { type: 'int', label: 'Verses', min: 1, max: 1000000, most: 4 },
    },
    gives: 'int',
  },
  examples: [
    { in: { tune: 'ccdccdccdc', verses: 2 }, out: 5, why: 'The song could be over after 2, 6, 7, 8 or 9 notes. After 7 the refrain is “c” and the verse “cd”. After 9 the refrain is “ccd” and the verses are empty. All ten notes cannot be split like that.' },
    { in: { tune: 'eeeeeeee', verses: 3 }, out: 5, why: 'Possible ends are 3, 4, 6, 7 and 8. With 5 notes, one for each refrain and verse together would leave 2 for the last refrain, and two for each would need 6.' },
    { in: { tune: 'cge', verses: 1 }, out: 3, why: 'With a single verse the refrain can stay empty, and then any tune is the verse.' },
  ],
  hidden: [
    { name: 'One note, one verse', in: { tune: 'a', verses: 1 }, breaks: 'Asking for a refrain with at least one note. It may be empty, and the note is the verse.', catches: ['Wants a refrain with notes'] },
    { name: 'More verses than notes', in: { tune: 'ga', verses: 3 }, breaks: 'Sharing out fewer notes than there are verses. Refrain and verse together need at least one note each time.' },
    { name: 'The verse can be empty', in: { tune: 'gagaga', verses: 2 }, breaks: 'Asking for a last refrain that is shorter than refrain and verse together. After six notes it is “ga” three times.', catches: ['Wants a verse with notes'] },
    { name: 'All notes are equal', in: { tune: 'eeeeeeeeee', verses: 2 }, breaks: 'Taking the shortest pattern as refrain and verse together. Ten notes need groups of four or five.', catches: ['Takes the shortest pattern as the group'] },
    { name: 'The last refrain would be too long', in: { tune: 'gagagagag', verses: 3 }, breaks: 'Checking only that the groups repeat. After nine notes 3 are left for the last refrain, but a group has only 2.', catches: ['Does not check the last refrain', 'Forgets the notes behind the last pattern'] },
    { name: 'The pattern does not divide the length', in: { tune: 'ccdccdc', verses: 2 }, breaks: 'Looking only at ends where whole groups end. After seven notes one is left, and it is the refrain.', catches: ['Wants whole groups only'] },
    { name: 'A wrong note in the middle', in: { tune: 'gagagagea', verses: 2 }, breaks: 'Going on with the old pattern behind a note that breaks it. From the e on nothing repeats twice any more.', catches: ['Forgets the notes behind the last pattern'] },
    { name: 'Largest size, all notes equal', size: 500000, make: (r, n) => ({ tune: 'd'.repeat(n), verses: 2 }), breaks: 'Comparing note by note for each length. Every length repeats itself to the end of the tune.', catches: ['every-group', 'Takes the shortest pattern as the group'] },
    { name: 'Largest size, a pattern of 4,295 notes', size: 500000, make: (r, n) => ({ tune: r.word(Math.min(4295, n), 'cdefgab').repeat(Math.ceil(n / 4295)).slice(0, n), verses: 1000000 }), want: () => 0, breaks: 'Multiplying verses and pattern in 32 bits. The product is over 4 billion, and what is left of it looks like a small length.', catches: ['Multiplies in 32 bits'] },
    { name: 'Largest size, a pattern of 5,000 notes', size: 500000, make: (r, n) => ({ tune: r.word(Math.min(5000, n), 'cdefgab').repeat(Math.ceil(n / 5000)).slice(0, n), verses: 858994 }), want: () => 0, breaks: 'Multiplying first and dividing afterwards. There are more verses than notes, so the song is never over.', catches: ['Multiplies in 32 bits'] },
    { name: 'Largest size, a million verses', size: 500000, make: (r, n) => ({ tune: r.word(n, 'cdefgab'), verses: 1000000 }), want: () => 0, breaks: 'Multiplying a long pattern by a million. By chance a few of the products look like small numbers.', catches: ['Multiplies in 32 bits'] },
    { name: 'Largest size, one verse', size: 500000, make: (r, n) => ({ tune: r.word(n, 'ga'), verses: 1 }), want: ({ tune }) => tune.length, breaks: 'Asking for a refrain with notes. With one verse every end is possible, because the refrain can be empty.', catches: ['Wants a refrain with notes'] },
    { name: 'Largest size, patterns inside patterns', size: 500000, make: (r, n) => { let a = 'g', b = 'ga'; while (b.length < n) [a, b] = [b, b + a]; return { tune: b.slice(0, n), verses: 2 } }, breaks: 'Asking for whole groups. The tune repeats itself at ever larger lengths, and most ends lie inside a group.', catches: ['Wants whole groups only'] },
  ],
  random(r, n = r.int(1, 10)) {
    if (n > 10) return { tune: r.word(n, 'cdefgab'), verses: r.int(1, 4) }
    const scale = r.pick(['ga', 'ga', 'cde']), row = [...r.word(r.int(1, 4), scale).repeat(n).slice(0, n)]
    if (r.chance(0.35)) row[r.int(0, n - 1)] = r.pick([...scale])
    return { tune: row.join(''), verses: r.pick([1, 2, 2, 2, 3, 3, 4]) }
  },
  worst: (n) => ({ tune: 'd'.repeat(n), verses: 2 }),
  approaches: [{ code: { js: `
function possibleEnds(tune, verses) {
  const n = tune.length;                                 //@ begin
  const border = new Array(n + 1).fill(0);               //@ begin
  let count = 0, b = 0;                                  //@ begin
  for (let i = 1; i <= n; i++) {                         //@ next
    while (b > 0 && tune[i - 1] !== tune[b]) {           //@ next
      b = border[b];                                     //@ back
    }
    if (i > 1 && tune[i - 1] === tune[b]) b++;           //@ next grow
    border[i] = b;                                       //@ next
    const period = i - b;                                //@ share
    const share = Math.floor(Math.floor(i / period) / verses); //@ share
    const group = share * period;                        //@ share
    if (share > 0 && i - verses * group <= group) {      //@ share
      count++;                                           //@ count
    }
  }
  return count;                                          //@ end
}
` } }],
}
