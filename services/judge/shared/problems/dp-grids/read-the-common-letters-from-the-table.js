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
  cases: [
    { name: 'One letter, and it is shared', in: torn('a', 'a') },
    { name: 'One letter, not shared', in: torn('a', 'b') },
    { name: 'The same word twice', in: torn('mast', 'mast') },
    { name: 'The lost word is hidden in the other', in: torn('anchor', 'acr') },
    { name: 'The word is hidden in the lost one', in: torn('ape', 'maples') },
    { name: 'Read backwards', in: torn('abc', 'cba') },
    { name: 'The same letter again and again', in: torn('aaa', 'aaaaa') },
    { name: 'Shared only at the far end', in: torn('xyza', 'bcda') },
    { name: 'Two letters in question for one place', in: torn('ember', 'beard') },
    { name: 'Rows where nothing happens', in: torn('organ', 'ranger') },
  ],
  large: [12, 300],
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
