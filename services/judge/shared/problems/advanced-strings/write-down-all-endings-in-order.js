// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'easy',
  sections: ['sorting', 'strings'],
  call: {
    name: 'nightsInOrder',
    takes: { sign: { type: 'string', label: 'Word on the sign', least: 1, upTo: 1000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int[]',
  },
  examples: [
    { in: { sign: 'tomato' }, out: [3, 2, 5, 1, 4, 0], why: 'In order: “ato”, “mato”, “o”, “omato”, “to”, “tomato”. Here “o” comes before “omato” and “to” before “tomato”, because the shorter one is the beginning of the longer one.' },
    { in: { sign: 'hotel' }, out: [3, 0, 4, 1, 2], why: '“el”, “hotel”, “l”, “otel”, “tel”. The whole word, with 0 dark letters, takes the second place.' },
    { in: { sign: 'eee' }, out: [2, 1, 0], why: '“e”, “ee”, “eee”: each one is the beginning of the next.' },
  ],
  hidden: [
    { name: 'A single letter', in: { sign: 'x' }, breaks: 'Stopping before the last night. With one letter there is one night, and 0 letters are dark.' },
    { name: 'The short one is the beginning', in: { sign: 'papa' }, breaks: 'Putting the longer text first when one begins the other. “a” comes before “apa”, and “pa” before “papa”.', catches: ['Puts the longer one first when one begins the other'] },
    { name: 'The first letter decides nothing', in: { sign: 'lullaby' }, breaks: 'Sorting by the first letter only. Three of the texts begin with l, and the letter behind it has to decide.', catches: ['Sorts by the first letter only'] },
    { name: 'The place of each night', in: { sign: 'garden' }, breaks: 'Returning for each night its place in the order. Asked for is the other way round: which night stands at each place.', catches: ['Returns the place of each night'] },
    { name: 'Twelve equal letters', in: { sign: 'nnnnnnnnnnnn' }, breaks: 'Comparing only ten letters. Here the texts with ten, eleven and twelve letters differ behind that.', catches: ['Compares ten letters and no more'] },
    { name: '60 letters, one piece again and again', size: 60, make: (r, n) => ({ sign: 'bongo'.repeat(Math.ceil(n / 5)).slice(0, n) }), breaks: 'Stopping a comparison too early. Texts that begin five letters apart agree until the shorter one is over.', catches: ['Compares ten letters and no more', 'Puts the longer one first when one begins the other', 'Sorts by the first letter only', 'Returns the place of each night'] },
    { name: 'Largest size, letters by chance', size: 1000, make: (r, n) => ({ sign: r.word(n, ALPHABET) }), breaks: 'Sorting by the first letter. Each of the 26 letters begins about 38 of the texts.', catches: ['Sorts by the first letter only', 'Returns the place of each night'] },
    { name: 'Largest size, one letter all through', size: 1000, make: (r, n) => ({ sign: 'e'.repeat(n) }), breaks: 'Any shortcut in the comparison. Each text is the beginning of all longer ones, so every comparison runs to the end.', catches: ['Compares ten letters and no more', 'Puts the longer one first when one begins the other'] },
    { name: 'Largest size, two letters', size: 1000, make: (r, n) => ({ sign: r.word(n, 'ab') }), breaks: 'Comparing ten letters only. With two letters many of the 1,000 texts agree for longer than that.', catches: ['Compares ten letters and no more', 'Sorts by the first letter only'] },
    { name: 'Largest size, another letter at the end', size: 1000, make: (r, n) => ({ sign: `${'b'.repeat(n - 1)}a` }), breaks: 'Mixing up the order when only the last letter differs. The a comes first, then the texts from short to long.', catches: ['Compares ten letters and no more'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ sign: r.word(n, r.pick(['ab', 'abc', 'abcdefgh'])) }),
  worst: (n) => ({ sign: 'e'.repeat(n) }),
  approaches: [{ code: { js: `
function nightsInOrder(sign) {
  const order = [];                                       //@ begin
  const place = Array(sign.length + 1).fill(-1);          //@ begin
  const before = (a, b) => (sign[a] === sign[b]           //@ walk
    ? place[a + 1] < place[b + 1]                         //@ walk
    : sign[a] < sign[b]);                                 //@ walk
  for (let dark = sign.length - 1; dark >= 0; dark--) {
    let at = 0;                                           //@ walk
    while (at < order.length && before(order[at], dark)) at++;  //@ walk
    order.splice(at, 0, dark);                            //@ put
    for (let i = at; i < order.length; i++) place[order[i]] = i;  //@ put
  }
  return order;                                           //@ end
}
` } }],
}
