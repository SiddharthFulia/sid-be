// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const ABC = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'medium',
  call: {
    name: 'largestRug',
    takes: { words: { type: 'string[]', label: 'Words', least: 1, upTo: 1000, most: 6 } },
    gives: 'int',
    valid({ words }) {
      const odd = words.find((w) => !/^[a-z]{1,40}$/.test(w))
      if (odd !== undefined) return `Words: “${odd.slice(0, 20)}” does not work, each word has 1 to 40 small letters from a to z.`
    },
  },
  examples: [
    { in: { words: ['planet', 'tap', 'lesson', 'potato', 'lens'] }, out: 24, why: '“potato” and “lens” have no letter in common, and 6 · 4 is 24. The three long words all share a letter with each other.' },
    { in: { words: ['book', 'tent', 'sky'] }, out: 16, why: '“book” and “tent” fit. The two letters o and the two letters t count as often as they stand there: 4 · 4 is 16.' },
    { in: { words: ['tap', 'apt', 'pat'] }, out: 0, why: 'All three are made of the same letters, so no two of them can share a rug.' },
  ],
  hidden: [
    { name: 'A single word', in: { words: ['alone'] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'The same word twice', in: { words: ['sun', 'sun'] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Two double letters', in: { words: ['noon', 'pet'] }, breaks: 'Code that adds the lamps instead of switching them on.', catches: ['Multiplies the numbers of different letters', 'Adds the lamps instead of switching them on'] },
    { name: 'One letter each', in: { words: ['a', 'b', 'c'] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'The first and the last letter of all', in: { words: ['azaz', 'fun', 'by'] }, breaks: 'Code that multiplies the numbers of different letters.', catches: ['Multiplies the numbers of different letters'] },
    { name: 'Many equal letters', in: { words: ['mmmmmmm', 'mmmm', 'mn'] }, breaks: 'Code that adds the lamps instead of switching them on.', catches: ['Adds the lamps instead of switching them on'] },
    { name: 'Two shorter words win', in: { words: ['marmalade', 'salt', 'pie'] }, breaks: 'Code that looks only for a partner of the longest word, or that compares only letters at the same place.', catches: ['Looks only for a partner of the longest word', 'Compares only letters at the same place'] },
    { name: 'Only the letter a in common', in: { words: ['banana', 'pal'] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'All 26 letters in one word', in: { words: ['abcdefghijklmnopqrstuvwxyz', 'zoo', 'ivy', 'a', 'b', 'c', 'd'] }, breaks: 'Code that looks only for a partner of the longest word, or that compares only letters at the same place.', catches: ['Looks only for a partner of the longest word', 'Multiplies the numbers of different letters', 'Compares only letters at the same place'] },
    { name: 'Random, size 1,000', size: 1000, make: 'random', breaks: 'Code that multiplies the numbers of different letters.', catches: ['Multiplies the numbers of different letters'] },
    { name: 'Hardest, size 1,000', size: 1000, make: 'worst', breaks: 'Code that multiplies the numbers of different letters.', catches: ['Multiplies the numbers of different letters'] },
  ],
  random(r, n) {
    if (!n) return { words: range(0, r.int(1, 6)).map(() => r.word(r.int(1, 6), r.shuffle([...'abcdefgh']).slice(0, r.int(1, 4)).join(''))) }
    return { words: range(0, n).map(() => r.word(r.int(1, 40), r.shuffle([...ABC]).slice(0, r.int(1, 12)).join(''))) }
  },
  worst: (n) => ({ words: range(0, n).map((i) => (i % 2 ? ABC.slice(13) : ABC.slice(0, 13)).repeat(4).slice(i % 13, (i % 13) + 40 - (i % 9))) }),
  approaches: [{ code: { js: `
function largestRug(words) {
  const rows = [];                                //@ begin
  for (const word of words) {
    let row = 0;
    for (const letter of word) {
      row |= 1 << (letter.charCodeAt(0) - 97);    //@ lamps
    }
    rows.push(row);
  }
  let best = 0;
  for (let i = 0; i < words.length; i++) {
    for (let j = i + 1; j < words.length; j++) {
      if ((rows[i] & rows[j]) === 0) {            //@ both
        best = Math.max(best, words[i].length * words[j].length);   //@ fit
      }
    }
  }
  return best;                                    //@ done
}
` } }],
}
