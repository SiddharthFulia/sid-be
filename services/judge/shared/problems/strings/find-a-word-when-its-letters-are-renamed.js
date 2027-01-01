// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['advanced-strings', 'hashing'],
  call: {
    name: 'placesOfWord',
    takes: {
      message: { type: 'int[]', label: 'Signs of the message', min: 1, max: 100000, least: 1, upTo: 200000, most: 10 },
      word: { type: 'int[]', label: 'Letters of the word', min: 1, max: 100000, least: 1, upTo: 100000, most: 5 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { message: [1, 3, 2, 3, 2, 4, 2, 1, 3], word: [8, 5, 18, 5] }, out: [0, 3], why: 'The word is “here”, each letter as its number in the alphabet. At place 0 stand 1, 3, 2, 3 and at place 3 stand 3, 2, 4, 2. In both the second and the last sign are equal, and the others differ.' },
    { in: { message: [7, 7, 7], word: [1, 2] }, out: [], why: 'The word has two different letters, and they cannot both have become a 7.' },
    { in: { message: [2, 9, 9, 2, 2, 9], word: [15, 20, 20, 15] }, out: [0, 2], why: 'The word is “otto”. At place 0 the o is a 2 and the t a 9, at place 2 it is the other way round.' },
  ],
  hidden: [
    { name: 'One letter', in: { message: [5, 5, 3], word: [9] }, breaks: 'Asking for a copy that lies in front of the piece. One letter can be any sign, so every place works.', catches: ['Counts copies in front of the piece', 'Cuts the steps only once'] },
    { name: 'More word than message', in: { message: [4], word: [1, 2] }, breaks: 'Reading signs that do not exist. One sign cannot hide two letters.' },
    { name: 'Two letters, one sign', in: { message: [6, 7, 7], word: [1, 2] }, breaks: 'Looking only from letter to sign. At place 1 both letters would be a 7.', catches: ['Lets two letters share a sign'] },
    { name: 'One letter, two signs', in: { message: [7, 8, 8], word: [3, 3] }, breaks: 'Looking only from sign to letter. At place 0 the same letter would be a 7 and an 8.', catches: ['Lets a letter have two signs'] },
    { name: 'The copy stands in front', in: { message: [5, 6, 5], word: [1, 2] }, breaks: 'Comparing steps that leave the piece. At place 1 the 5 is new, although another one stands two steps back.', catches: ['Counts copies in front of the piece', 'Renames the whole message at once'] },
    { name: 'The cut comes with going back', in: { message: [5, 6, 5, 7], word: [1, 2, 3] }, breaks: 'Cutting the steps once per sign. With 5, 6 in front the last 5 has a copy, and after going back to 6 it has none.', catches: ['Cuts the steps only once'] },
    { name: 'Two places that overlap', in: { message: [4, 4, 4, 6], word: [2, 2] }, breaks: 'Beginning anew after a hit. The second 4 ends the first place and begins the next one.', catches: ['Begins anew after a hit'] },
    { name: 'Smallest and largest number', in: { message: [100000, 1, 100000, 100000, 1], word: [1, 100000, 1] }, breaks: 'A table for the last copies that ends one number too early. 100,000 is allowed in both rows.' },
    { name: 'Long message, short word', size: 200000, make: (r, n) => ({ message: r.ints(n, 1, 3), word: [1, 2, 1, 3, 1] }), breaks: 'Losing a place after a hit or a failure. With three signs there are about 5,000 places, and some hundred of them overlap.', catches: ['Lets two letters share a sign', 'Counts copies in front of the piece', 'Cuts the steps only once', 'Begins anew after a hit'] },
    { name: 'Largest size, one sign only', size: 200000, make: (r, n) => ({ message: Array(n).fill(7), word: Array(n >> 1).fill(3) }), want: ({ message, word }) => range(0, message.length - word.length + 1), breaks: 'Reading each piece from its first sign. All of them fit, so each is read to the end.', catches: ['maps-at-every-place'] },
    { name: 'Largest size, no sign comes twice', size: 200000, make: (r, n) => ({ message: range(0, n).map((i) => (i % (n >> 1)) + 1), word: range(0, n >> 1).map((i) => (n >> 1) - i) }), want: ({ message, word }) => range(0, message.length - word.length + 1), breaks: 'Counting the copy exactly 100,000 steps back. It always stands just in front of the piece, so every place works.', catches: ['maps-at-every-place', 'Counts copies in front of the piece'] },
    { name: 'Largest size, only the end is wrong', size: 200000, make: (r, n) => ({ message: range(0, n).map((i) => (i % 1000) + 1), word: [...range(0, (n >> 1) - 1).map((i) => (i % 1000) + 1), 5000] }), want: () => [], breaks: 'Reading each piece from its first sign. Each fails, but only at the last of 100,000 letters.', catches: ['maps-at-every-place'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Missing the one place where the word was taken from the message. Its letters have other numbers there.', catches: ['Counts copies in front of the piece'] },
  ],
  random(r, n = r.int(1, 10)) {
    const big = n > 10, kinds = big ? 10 : r.int(1, 4), message = r.ints(n, 1, kinds), m = big ? n >> 1 : r.int(1, Math.min(n + 1, 5))
    const names = r.shuffle(range(1, 27)), from = r.int(0, Math.max(0, n - m))
    return { message, word: m <= n && (big || r.chance(0.7)) ? message.slice(from, from + m).map((sign) => names[sign]) : r.ints(m, 1, 3) }
  },
  worst: (n) => ({ message: Array(n).fill(7), word: Array(Math.max(1, n >> 1)).fill(3) }),
  approaches: [{ code: { js: `
function stepsBack(row) {
  const last = new Map();
  return row.map((sign, i) => {                      //@ steps
    const steps = i - (last.get(sign) ?? i);         //@ steps
    last.set(sign, i);                               //@ steps
    return steps;                                    //@ steps
  });
}

function placesOfWord(message, word) {
  const m = word.length, row = stepsBack(message), pattern = stepsBack(word);
  const fits = (steps, k) => {
    const inside = steps <= k ? steps : 0;           //@ cut
    return inside === pattern[k];                    //@ cut
  };
  const back = new Array(m).fill(0), places = [];
  for (let at = 1, k = 0; at < m; at++) {            //@ table
    while (!fits(pattern[at], k)) {                  //@ table
      k = back[k - 1];                               //@ shorter
    }
    back[at] = ++k;                                  //@ enter
  }
  for (let at = 0, k = 0; at < row.length; at++) {   //@ next
    while (k === m || !fits(row[at], k)) {           //@ next
      k = back[k - 1];                               //@ back
    }
    k++;                                             //@ grow
    if (k === m) {                                   //@ grow
      places.push(at - m + 1);                       //@ found
    }
  }
  return places;                                     //@ end
}
` } }],
}
