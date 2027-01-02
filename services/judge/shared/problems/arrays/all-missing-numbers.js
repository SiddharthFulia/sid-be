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
  hidden: [
    { name: 'One sticker, one place', in: { stickers: [1] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Only the first is missing', in: { stickers: [2, 3, 4, 2] }, breaks: 'Code that skips a sticker that is turned over already.', catches: ['Turns a sticker back when its number comes again', 'Looks only between the smallest and the largest sticker', 'Returns the stickers that lie face up, not their places', 'Skips a sticker that is turned over already'] },
    { name: 'Only the last is missing', in: { stickers: [3, 1, 2, 1] }, breaks: 'Code that looks only between the smallest and the largest sticker.', catches: ['Turns a sticker back when its number comes again', 'Looks only between the smallest and the largest sticker', 'Returns the stickers that lie face up, not their places', 'Skips a sticker that is turned over already'] },
    { name: 'Everything there, backwards', in: { stickers: [6, 5, 4, 3, 2, 1] }, breaks: 'Code that skips a sticker that is turned over already.', catches: ['Skips a sticker that is turned over already'] },
    { name: 'All of them pairs', in: { stickers: [2, 4, 6, 2, 4, 6] }, breaks: 'Code that turns a sticker back when its number comes again.', catches: ['Turns a sticker back when its number comes again', 'Looks only between the smallest and the largest sticker', 'Returns the stickers that lie face up, not their places'] },
    { name: 'Always the first sticker', in: { stickers: [1, 1, 1, 1] }, breaks: 'Code that returns the stickers that lie face up, not their places.', catches: ['Turns a sticker back when its number comes again', 'Looks only between the smallest and the largest sticker', 'Returns the stickers that lie face up, not their places'] },
    { name: 'A gap of three', in: { stickers: [1, 5, 1, 5, 6, 6] }, breaks: 'Code that turns a sticker back when its number comes again.', catches: ['Turns a sticker back when its number comes again', 'Returns the stickers that lie face up, not their places'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Ways that are right but too slow. “Search the pile for each number” runs out of time here in Python.', catches: ['search-the-pile: python', 'Turns a sticker back when its number comes again', 'Returns the stickers that lie face up, not their places', 'Skips a sticker that is turned over already'], near: ['search-the-pile: js, cpp'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Search the pile for each number” runs out of time here in Python.', catches: ['search-the-pile: python', 'Turns a sticker back when its number comes again', 'Looks only between the smallest and the largest sticker', 'Returns the stickers that lie face up, not their places'], near: ['search-the-pile: js, cpp'] },
  ],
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
