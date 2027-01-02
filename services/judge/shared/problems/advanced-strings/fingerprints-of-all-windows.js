// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'easy',
  sections: ['sliding-window', 'hashing'],
  call: {
    name: 'allFingerprints',
    takes: {
      text: { type: 'string', label: 'Text', least: 1, upTo: 100000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      k: { type: 'int', label: 'Letters in the window', min: 1, max: 100000, most: 10 },
    },
    gives: 'int[]',
    valid: ({ text, k }) => (k <= text.length ? undefined : 'The window cannot be longer than the text.'),
  },
  examples: [
    { in: { text: 'badcab', k: 3 }, out: [1957, 1088, 3938, 2916], why: '“bad” is 2 · 961 + 1 · 31 + 4 = 1957. Then come “adc”, “dca” and “cab”.' },
    { in: { text: 'zebra', k: 1 }, out: [26, 5, 2, 18, 1], why: 'With one letter in the window the fingerprint is the digit itself.' },
    { in: { text: 'nanana', k: 2 }, out: [435, 45, 435, 45, 435], why: '“na” is 14 · 31 + 1 and “an” is 1 · 31 + 14. Equal windows are listed each time.' },
  ],
  hidden: [
    { name: 'A single letter', in: { text: 'q', k: 1 }, breaks: 'Counting n − k windows. Here that would be none, but one letter is one window.' },
    { name: 'The window is the whole text', in: { text: 'melon', k: 5 }, breaks: 'Waiting for a letter that leaves before anything is written down. Here nothing ever leaves.', catches: ['Gives the first letter the smallest place'] },
    { name: 'One letter at a time', in: { text: 'azcb', k: 1 }, breaks: 'Taking the leaving letter with 31 to the power of k. In a window of one letter it is worth just its digit.', catches: ['Takes the leaving letter one power too high'] },
    { name: 'Only the letter a', in: { text: 'aaaaa', k: 2 }, breaks: 'Listing a fingerprint only when it is new. The four windows are equal, and still each one gets its number.', catches: ['Lists equal windows only once'] },
    { name: 'Seven of nine letters', in: { text: 'raindrops', k: 7 }, breaks: 'Forgetting that the difference of two remainders can be negative. It is, as soon as the first letter is taken out.', catches: ['Keeps a negative remainder'] },
    { name: 'The largest digits', in: { text: 'zzzzzzzzz', k: 7 }, breaks: 'Multiplying in 32 bits. 31 times a remainder can reach 31 billion, and the upper bits get lost.', catches: ['Multiplies in 32 bits'] },
    { name: 'The same piece again and again', in: { text: 'dadadadad', k: 4 }, breaks: 'Skipping windows that were there before, as in a search for different pieces. Here only two kinds take turns.', catches: ['Lists equal windows only once'] },
    { name: 'Largest size, half the text seen', size: 100000, make: (r, n) => ({ text: r.word(n, ALPHABET), k: n >> 1 }), breaks: 'Reading every window from its first letter on: 50,001 windows of 50,000 letters each.', catches: ['each-window-anew', 'Keeps a negative remainder', 'Multiplies in 32 bits'] },
    { name: 'Largest size, z all through', size: 100000, make: (r, n) => ({ text: 'z'.repeat(n), k: Math.max(1, Math.floor(n * 0.4)) }), breaks: 'Any slip that adds up over many pulls. All windows are equal here, so all numbers have to be as well.', catches: ['each-window-anew', 'Takes the leaving letter one power too high', 'Lists equal windows only once'] },
    { name: 'Largest size, one window', size: 100000, make: (r, n) => ({ text: r.word(n, ALPHABET), k: n }), breaks: 'Keeping the products in 32 bits. Every one of the 100,000 steps multiplies a remainder of up to a billion by 31.', catches: ['Multiplies in 32 bits'] },
    { name: 'Largest size, two letters seen', size: 100000, make: (r, n) => ({ text: r.word(n, ALPHABET), k: 2 }), breaks: 'Listing each number once. Of 99,999 windows with two letters at most 676 are different.', catches: ['Lists equal windows only once', 'Takes the leaving letter one power too high'] },
  ],
  random: (r, n = r.int(1, 10)) => ({ text: r.word(n, n > 10 ? ALPHABET : 'abcz'), k: n > 10 ? r.int(1, n) : r.chance(0.5) ? Math.max(1, n - r.int(0, 3)) : r.int(1, n) }),
  worst: (n) => ({ text: Array.from({ length: n }, (_, i) => 'zyxab'[i % 5]).join(''), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function allFingerprints(text, k) {
  const prime = 1000000007;                                  //@ first
  let value = 0, top = 1;                                    //@ first
  for (let i = 0; i < k; i++) {                              //@ first
    value = (value * 31 + text.charCodeAt(i) - 96) % prime;  //@ first
  }
  const prints = [value];                                    //@ first
  for (let i = 1; i < k; i++) top = (top * 31) % prime;      //@ top
  for (let i = k; i < text.length; i++) {
    let rest = value - (((text.charCodeAt(i - k) - 96) * top) % prime);  //@ out
    if (rest < 0) rest += prime;                             //@ out
    value = (rest * 31 + text.charCodeAt(i) - 96) % prime;   //@ in
    prints.push(value);                                      //@ in
  }
  return prints;                                             //@ end
}
` } }],
}
