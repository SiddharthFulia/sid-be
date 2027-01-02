// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
const tableOf = (word, lost) => {
  const table = [Array(lost.length + 1).fill(0)]
  for (let i = 1; i <= word.length; i++) { table.push([0]); for (let j = 1; j <= lost.length; j++) table[i].push(word[i - 1] === lost[j - 1] ? table[i - 1][j - 1] + 1 : Math.max(table[i - 1][j], table[i][j - 1])) }
  return table
}
const torn = (word, lost) => ({ word, table: tableOf(word, lost) })
const provenOf = (word, table) => upTo(table[0].length).slice(1).map((j) => { const i = table.findIndex((row) => row[j] > row[j - 1]); return i < 0 ? '?' : word[i - 1] })
const hides = (text, part) => { let i = 0; for (const c of text) if (c === part[i]) i++; return i === part.length }
export default {
  level: 'easy',
  call: {
    name: 'sharedLetters',
    takes: {
      word: { type: 'string', label: 'The word that is left', least: 1, upTo: 300, most: 5, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      table: { type: 'int[][]', label: 'Finished table', min: 0, max: 300, least: 2, upTo: 301, most: 6 },
    },
    gives: 'string',
    valid: ({ word, table }) => (table.length !== word.length + 1 || table.some((row) => row.length !== table[0].length || row.length > 301) ? 'Table: it needs one row more than the word has letters, and all rows of one length.' : JSON.stringify(table) !== JSON.stringify(tableOf(word, provenOf(word, table))) ? 'Table: no second word gives these numbers.' : undefined),
  },
  examples: [
    { in: torn('cable', 'cleats'), out: 'cle', why: 'The last cell says 3. The numbers grow at c, l and e, so these letters are in the lost word too, in this order. (It was “cleats”.)' },
    { in: torn('no', 'on'), out: 'o', why: 'Only one letter can be shared, for o and n stand the other way round in the lost word. “n” is right as well.' },
    { in: torn('oar', 'tide'), out: '', why: 'All numbers are 0, so the words have nothing in common.' },
  ],
  same: (got, want, { word, table }) => typeof got === 'string' && got.length === table.at(-1).at(-1) && !got.includes('?') && hides(word, got) && hides(provenOf(word, table).join(''), got),
  hidden: [
    { name: 'One letter, and it is shared', in: torn('a', 'a'), breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'One letter, not shared', in: torn('a', 'b'), breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'The same word twice', in: torn('mast', 'mast'), breaks: 'Code that writes the letters in the order in which they are found.', catches: ['Writes the letters in the order in which they are found'] },
    { name: 'The lost word is hidden in the other', in: torn('anchor', 'acr'), breaks: 'Code that goes diagonally at every step.', catches: ['Writes the letters in the order in which they are found', 'Goes diagonally at every step'] },
    { name: 'The word is hidden in the lost one', in: torn('ape', 'maples'), breaks: 'Code that writes the letters in the order in which they are found.', catches: ['Writes the letters in the order in which they are found'] },
    { name: 'Read backwards', in: torn('abc', 'cba'), breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The same letter again and again', in: torn('aaa', 'aaaaa'), breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Shared only at the far end', in: torn('xyza', 'bcda'), breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Two letters in question for one place', in: torn('ember', 'beard'), breaks: 'Code that compares only with the number above.', catches: ['Compares only with the number above', 'Writes the letters in the order in which they are found', 'Reads only the last column and takes every row where it grows', 'Goes diagonally at every step'] },
    { name: 'Rows where nothing happens', in: torn('organ', 'ranger'), breaks: 'Code that reads only the last column and takes every row where it grows.', catches: ['Compares only with the number above', 'Writes the letters in the order in which they are found', 'Reads only the last column and takes every row where it grows', 'Goes diagonally at every step'] },
    { name: 'Random, size 300', size: 300, make: 'random', breaks: 'Code that compares only with the number above, or that reads only the last column and takes every row where it grows.', catches: ['Compares only with the number above', 'Writes the letters in the order in which they are found', 'Reads only the last column and takes every row where it grows', 'Goes diagonally at every step'] },
    { name: 'Hardest, size 300', size: 300, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.' },
  ],
  random: (r, n) => { const pool = n ? 'abcdef' : r.pick(['ab', 'abc', 'abcd']); return torn(r.word(n ?? r.int(1, 5), pool), r.word(n ?? r.int(1, 6), pool)) },
  worst: (n) => torn(`x${'a'.repeat(n - 1)}`, `x${'b'.repeat(Math.min(n, n > 300 ? 20 : 300) - 1)}`),
  approaches: [{ code: { js: `
function sharedLetters(word, table) {
  const letters = [];
  let i = word.length, j = table[0].length - 1;      //@ start
  while (table[i][j] > 0) {
    if (table[i - 1][j] === table[i][j]) {
      i--;                                           //@ up
    } else if (table[i][j - 1] === table[i][j]) {
      j--;                                           //@ left
    } else {
      letters.push(word[i - 1]);                     //@ corner
      i--; j--;                                      //@ corner
    }
  }
  return letters.reverse().join('');                 //@ end
}
` } }],
}
