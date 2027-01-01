// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'emptyPlaces',
    takes: { stickers: { type: 'int[]', label: 'Stickers', min: 1, max: 50000, least: 1, upTo: 50000, most: 8 } },
    gives: 'int[]',
    valid: ({ stickers }) => (stickers.some((x) => x > stickers.length) ? `Stickers: with ${stickers.length} of them the numbers go from 1 to ${stickers.length}.` : undefined),
  },
  examples: [
    { in: { stickers: [4, 3, 7, 3, 2, 8, 2, 3] }, out: [1, 5, 6], why: 'Eight stickers for eight places. The 2 is there twice and the 3 three times, so three places stay empty.' },
    { in: { stickers: [1, 1] }, out: [2], why: 'The first number is there, the last one is not. It counts like any other.' },
    { in: { stickers: [3, 1, 2] }, out: [], why: 'No sticker twice, so nothing is missing.' },
    { in: { stickers: [5, 5, 5, 5, 5] }, out: [1, 2, 3, 4], why: 'Bad luck: five times the same sticker.' },
  ],
  cases: [
    { name: 'One sticker, one place', in: { stickers: [1] } },
    { name: 'Only the first is missing', in: { stickers: [2, 3, 4, 2] } },
    { name: 'Only the last is missing', in: { stickers: [3, 1, 2, 1] } },
    { name: 'Everything there, backwards', in: { stickers: [6, 5, 4, 3, 2, 1] } },
    { name: 'All of them pairs', in: { stickers: [2, 4, 6, 2, 4, 6] } },
    { name: 'Always the first sticker', in: { stickers: [1, 1, 1, 1] } },
    { name: 'A gap of three', in: { stickers: [1, 5, 1, 5, 6, 6] } },
  ],
  large: [1000, 50000],
  random: (r, n = r.int(1, 8)) => ({ stickers: r.ints(n, 1, n) }),
  worst: (n) => ({ stickers: Array(n).fill(1) }),
  approaches: [{ code: { js: `
function emptyPlaces(stickers) {
  const n = stickers.length;                       //@ begin
  for (let i = 0; i < n; i++) {
    const number = Math.abs(stickers[i]);          //@ number
    stickers[number - 1] = -Math.abs(stickers[number - 1]);   //@ turn
  }
  const missing = [];
  for (let i = 0; i < n; i++) {
    if (stickers[i] > 0) {                         //@ check
      missing.push(i + 1);                         //@ write
    }
  }
  return missing;                                  //@ end
}
` } }],
}
