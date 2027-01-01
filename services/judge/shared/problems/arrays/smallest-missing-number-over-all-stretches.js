// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const outwards = (n) => { const shelf = Array(n), c = n >> 1; for (let k = 0; k < n; k++) shelf[k % 2 ? c - (k + 1) / 2 : c + k / 2] = k; return shelf }
export default {
  level: 'hard',
  call: {
    name: 'volumesRead',
    takes: { shelf: { type: 'int[]', label: 'Volume at each place', min: 0, max: 199999, least: 1, upTo: 200000, most: 9 } },
    gives: 'long',
    valid: ({ shelf }) => (new Set(shelf).size === shelf.length && shelf.every((x) => x < shelf.length) ? undefined : `With ${some(shelf.length, 'volume')} on the shelf, each number from 0 to ${shelf.length - 1} has to stand there once.`),
  },
  examples: [
    { in: { shelf: [3, 0, 2, 1, 4] }, out: 19, why: 'The five choices that begin at the first place let you read 0, 1, 1, 4 and 5 volumes, the four from the second on 1, 1, 3 and 3. All others lack volume 0. That makes 11 + 8.' },
    { in: { shelf: [1, 0] }, out: 3, why: 'With volume 1 alone you read nothing, with volume 0 alone one, and with both two.' },
    { in: { shelf: [0, 1, 2] }, out: 6, why: 'From the first place on you read 1, 2 and 3 volumes. Every other choice begins behind volume 0 and brings nothing.' },
  ],
  hidden: [
    { name: 'One volume', in: { shelf: [0] }, breaks: 'Forgetting the choice that takes the whole shelf. Here it is the only one, and it lets you read volume 0.' },
    { name: 'Backwards', in: { shelf: [4, 3, 2, 1, 0] }, breaks: 'A window that grows only to the right. All volumes come in from the left here.', catches: ['Grows the window to the right only'] },
    { name: 'Volumes 0 and 1 at the two ends', in: { shelf: [0, 3, 2, 4, 1] }, breaks: 'Passing over volumes that already lie inside the window. Only the whole shelf reaches volumes 1 to 4, and it is still worth one for each.', catches: ['Passes over volumes inside the window'] },
    { name: 'Outwards from the middle', in: { shelf: [5, 3, 1, 0, 2, 4] }, breaks: 'Looking at the place of each volume alone. Volume 3 is read only if 0, 1 and 2 are there as well.', catches: ['Counts each volume by itself', 'Grows the window to the right only'] },
    { name: 'Volume 0 at the end', in: { shelf: [2, 1, 3, 0] }, breaks: 'Beginning to read at the smallest volume that is there. Without volume 0 the result is 0.', catches: ['Reads from the smallest one on', 'Begins the window at the first place'] },
    { name: 'Largest size, in order', size: 200000, make: (r, n) => ({ shelf: range(0, n) }), want: ({ shelf: { length: n } }) => (n * (n + 1)) / 2, breaks: 'Looking at every choice. Only those that begin at the first place bring anything, and they bring 1, 2, 3 and so on.', catches: ['every-choice', 'Adds up in 32 bits', 'Reads from the smallest one on'] },
    { name: 'Largest size, backwards', size: 200000, make: (r, n) => ({ shelf: range(0, n).reverse() }), want: ({ shelf: { length: n } }) => (n * (n + 1)) / 2, breaks: 'The same from the other side: volume 0 stands at the far end, and most beginnings have a long way to it.', catches: ['every-choice', 'Grows the window to the right only'] },
    { name: 'Largest size, outwards from the middle', size: 200000, make: (r, n) => ({ shelf: outwards(n) }), want({ shelf: { length: n } }) { const m = n / 2; return (m * (m + 1) * (2 * m + 1)) / 3 + (m * (m + 1)) / 2 }, breaks: 'Sums in 32 bits. No shelf of this size brings more, about 667,000 billion.', catches: ['every-choice', 'Adds up in 32 bits'] },
    { name: 'Largest size, 0 and 1 at the ends', size: 200000, make: (r, n) => ({ shelf: [0, ...range(2, n), 1] }), want: ({ shelf: { length: n } }) => 2 * n - 1, breaks: 'Passing over what lies inside. After volume 1 the window is the whole shelf, and all others are inside it.', catches: ['every-choice', 'Passes over volumes inside the window', 'Counts each volume by itself'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Everything that only works for shelves with a pattern, and looking at every choice.', catches: ['every-choice', 'Counts each volume by itself', 'Grows the window to the right only'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ shelf: r.shuffle(range(0, n)) }),
  worst: (n) => ({ shelf: outwards(n - (n % 2)) }),
  approaches: [{ code: { js: `
function volumesRead(shelf) {
  const n = shelf.length, places = new Int32Array(n);
  for (let i = 0; i < n; i++) places[shelf[i]] = i;      //@ place
  let left = n, right = -1, total = 0;                   //@ begin
  for (const p of places) {
    left = Math.min(left, p);                            //@ grow
    right = Math.max(right, p);                          //@ grow
    total += (left + 1) * (n - right);                   //@ count
  }
  return total;                                          //@ end
}
` } }],
}
