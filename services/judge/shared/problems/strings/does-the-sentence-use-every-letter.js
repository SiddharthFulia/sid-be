// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ABC = 'abcdefghijklmnopqrstuvwxyz'
const without = (c) => ABC.replace(c, '')
export default {
  level: 'easy',
  sections: ['hashing', 'bits'],
  call: {
    name: 'usesEveryLetter',
    takes: { sentence: { type: 'string', label: 'Sentence', letters: 'a-zA-Z ,.', lettersSay: 'only letters from a to z, small or capital, spaces, commas and dots', least: 1, upTo: 100000, most: 60 } },
    gives: 'bool',
  },
  examples: [
    { in: { sentence: 'Javi quickly fixed my warped bronze tap hinges' }, out: true, why: 'All 26 letters are there. The only j is a capital, and that counts.' },
    { in: { sentence: 'Javi quickly fixed my warped front hinges, bit by bit.' }, out: false, why: 'This sentence is longer, but it has no z.' },
    { in: { sentence: 'No, no, no.' }, out: false, why: 'Only n and o occur. The other 24 letters are missing.' },
  ],
  hidden: [
    { name: 'One letter', in: { sentence: 'A' }, breaks: 'A flag that starts as true and is never set to false, because the loop only looks at letters that are there.' },
    { name: 'Nothing but signs', in: { sentence: ' ., ., ' }, breaks: 'Code that expects a letter in every sentence. Here the collection stays empty.' },
    { name: 'The alphabet in capitals', in: { sentence: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' }, breaks: 'Searching for small letters without changing the capitals first. Not one of the 26 would be found.', catches: ['Looks for small letters only'] },
    { name: 'Every letter small and large', in: { sentence: 'aAbBcCdDeEfFgGhHiIjJkKlLmMnNoOpPqQrRsStTuUvVwWxXyYzZ' }, breaks: 'Taking a and A for two letters. Then 52 different ones are found, and 52 is not 26.', catches: ['Counts capital and small letters apart', 'Turns bits over with XOR'] },
    { name: 'The alphabet without its end', in: { sentence: 'abcdefghijklmnopqrstuvwxy' }, breaks: 'A loop over the alphabet that ends one letter too early and never asks for the z.', catches: ['Never asks for the z'] },
    { name: 'A dot where the n should be', in: { sentence: 'abcdefghijklm.opqrstuvwxyz' }, breaks: 'Counting the dot as a letter: there are 26 different signs here, but only 25 letters.', catches: ['Counts every different sign', 'Lets signs switch on bits'] },
    { name: 'Commas, but no l', in: { sentence: 'Six drab quartz wigs, much above for, never just joking, pay.' }, breaks: 'A shift by a negative number. A comma minus the code of a is -53, which lands on the bit of the l in JavaScript and Java.', catches: ['Lets signs switch on bits'] },
    { name: 'Many letters, few different ones', in: { sentence: 'Banana, banana, banana, banana, banana.' }, breaks: 'Counting how many letters there are. Thirty of them stand here, but only three different ones.', catches: ['Counts all letters, also those that come again'] },
    { name: 'Largest size, the last sign decides', size: 100000, make: (r, n) => ({ sentence: `${without('q')}${r.word(Math.max(0, n - 26), without('q'))}Q`.slice(-n) }), want: ({ sentence }) => sentence.length >= 26, breaks: 'Stopping one sign too early. The only q is a capital and stands at the very end.', catches: ['Looks for small letters only'] },
    { name: 'Largest size, no z', size: 100000, make: (r, n) => ({ sentence: r.word(n, `${without('z')}${without('z').toUpperCase()}  ,.`) }), want: () => false, breaks: 'Changing the whole sentence to small letters again for every sign: 100,000 times 100,000 letters.', catches: ['Never asks for the z', 'Counts every different sign'] },
    { name: 'Largest size, dots but no n', size: 100000, make: 'worst', want: () => false, breaks: 'Taking signs for letters once more. Every sign has to be read, because the n never comes.', catches: ['Lets signs switch on bits', 'Counts all letters, also those that come again'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Comparing the number of different signs with 26. Small and capital letters, the space, the comma and the dot make 55 here.', catches: ['Counts capital and small letters apart'] },
  ],
  random: (r, n = r.int(18, 48)) => {
    const both = (c) => (r.chance(0.3) ? c.toUpperCase() : c)
    if (n > 60) return { sentence: r.word(n, `${ABC}${ABC.toUpperCase()}   ,.`) }
    const some = r.chance(0.5) ? without(ABC[r.int(0, 25)]) : ABC
    return { sentence: r.shuffle([...some, ...r.word(Math.max(0, n - some.length), `${some}    ,.`)]).slice(0, n).map(both).join('') }
  },
  worst: (n) => ({ sentence: Array.from({ length: n }, (_, i) => (i % 9 === 8 ? ' .'[(i / 9 & 1)] : without('n')[(i * 7) % 25])).join('') }),
  approaches: [{ code: { js: `
function usesEveryLetter(sentence) {
  const small = sentence.toLowerCase();
  const every = (1 << 26) - 1;                       //@ begin
  let seen = 0;                                      //@ begin
  for (let i = 0; i < small.length; i++) {
    const place = small.charCodeAt(i) - 97;          //@ tick
    if (place >= 0 && place < 26) {                  //@ tick
      seen |= 1 << place;                            //@ bit
      if (seen === every) return true;               //@ full
    }
  }
  return false;                                      //@ end
}
` } }],
}
