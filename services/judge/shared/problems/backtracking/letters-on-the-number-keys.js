// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = (word) => word || 'nothing'
export default {
  level: 'medium',
  call: {
    name: 'possibleWords',
    takes: { digits: { type: 'string', label: 'Keys pressed', least: 1, upTo: 7, most: 3, letters: '2-9', lettersSay: 'only the digits 2 to 9 carry letters' } },
    gives: 'string[]',
  },
  examples: [
    { in: { digits: '43' }, out: ['gd', 'ge', 'gf', 'hd', 'he', 'hf', 'id', 'ie', 'if'], why: 'Three letters on the 4 and three on the 3: 3 · 3 = 9 rows. Three of them are words: he, id and if.' },
    { in: { digits: '7' }, out: ['p', 'q', 'r', 's'], why: 'The 7 carries four letters, as the 9 does.' },
    { in: { digits: '55' }, out: ['jj', 'jk', 'jl', 'kj', 'kk', 'kl', 'lj', 'lk', 'll'], why: 'The same key twice, but each press may mean another letter.' },
  ],
  hidden: [
    { name: 'One key with three letters', in: { digits: '2' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Both keys with four letters', in: { digits: '97' }, breaks: 'Code that puts the new letter in front of the others.', catches: ['Also returns beginnings that are not finished', 'Gives every key three letters', 'Puts the new letter in front of the others'] },
    { name: 'Three different keys', in: { digits: '843' }, breaks: 'Code that also returns beginnings that are not finished.', catches: ['Also returns beginnings that are not finished', 'Gives every key three letters', 'Puts the new letter in front of the others'] },
    { name: 'The last key twice', in: { digits: '899' }, breaks: 'Code that always reads the same key as the same letter.', catches: ['Also returns beginnings that are not finished', 'Gives every key three letters', 'Always reads the same key as the same letter', 'Puts the new letter in front of the others'] },
    { name: 'Five digits', in: { digits: '46783' }, breaks: 'Code that gives every key three letters.', catches: ['Also returns beginnings that are not finished', 'Gives every key three letters', 'Puts the new letter in front of the others'] },
    { name: 'Seven keys, three letters each', in: { digits: '2345682' }, breaks: 'Code that always reads the same key as the same letter, or that puts the new letter in front of the others.', catches: ['Also returns beginnings that are not finished', 'Gives every key three letters', 'Always reads the same key as the same letter', 'Puts the new letter in front of the others'] },
    { name: 'Seven times four letters, 16,384 rows', in: { digits: '7979797' }, breaks: 'Code that also returns beginnings that are not finished, or that gives every key three letters.', catches: ['Also returns beginnings that are not finished', 'Gives every key three letters', 'Always reads the same key as the same letter'] },
  ],
  same: 'any order',
  random: (r) => ({ digits: r.word(r.int(1, 3), r.pick(['23', '4579', '23456789'])) }),
  approaches: [{ code: { js: `
const LETTERS = {
  2: 'abc', 3: 'def', 4: 'ghi', 5: 'jkl', 6: 'mno', 7: 'pqrs', 8: 'tuv', 9: 'wxyz',
};

function possibleWords(digits) {
  const words = [], word = [];                //@ begin

  function write(place) {
    if (place === digits.length) {
      words.push(word.join(''));              //@ full
      return;
    }
    for (const letter of LETTERS[digits[place]]) {
      word.push(letter);                      //@ add
      write(place + 1);
      word.pop();                             //@ back
    }
  }

  write(0);
  return words;                               //@ end
}
` } }],
}
