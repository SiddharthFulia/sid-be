// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['two-pointers'],
  call: {
    name: 'nearestRents',
    takes: {
      rents: { type: 'int[]', label: 'Rents, sorted', min: 0, max: 1000000, least: 1, upTo: 100000, most: 10 },
      k: { type: 'int', label: 'How many, k', min: 1, max: 100000 },
      wish: { type: 'int', label: 'Your wish', min: 0, max: 1000000 },
    },
    gives: 'int[]',
    valid({ rents, k }) {
      if (rents.some((x, i) => i && rents[i - 1] > x)) return 'Rents, sorted: no rent may be lower than the one before it.'
      if (k > rents.length) return `How many, k: there ${rents.length === 1 ? 'is only 1 flat' : `are only ${rents.length} flats`}.`
    },
  },
  examples: [
    { in: { rents: [3, 4, 6, 10, 13, 14, 15, 20, 22], k: 4, wish: 12 }, out: [10, 13, 14, 15], why: 'They are 2, 1, 2 and 3 away from 12. The next one would be the 6, and that is 6 away.' },
    { in: { rents: [4, 6, 8, 10], k: 3, wish: 7 }, out: [4, 6, 8], why: '4 and 10 are both 3 away from 7. The cheaper one is taken.' },
    { in: { rents: [5, 9, 9, 9, 11], k: 2, wish: 30 }, out: [9, 11], why: 'All flats are cheaper than the wish. The two at the end come closest to it.' },
  ],
  hidden: [
    { name: 'One flat', in: { rents: [8], k: 1, wish: 3 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'All flats are wanted', in: { rents: [2, 5, 6, 9], k: 4, wish: 100 }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Wish below all rents', in: { rents: [7, 8, 12, 15, 19], k: 3, wish: 1 }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Wish above all rents', in: { rents: [7, 8, 8, 8, 8, 19], k: 2, wish: 40 }, breaks: 'Code that compares the two distances without minding the side.', catches: ['Compares the two distances without minding the side'] },
    { name: 'Many equal rents before the nearest', in: { rents: [2, 5, 5, 5, 5, 8, 9], k: 2, wish: 9 }, breaks: 'Code that compares the two distances without minding the side.', catches: ['Compares the two distances without minding the side'] },
    { name: 'Many equal rents after the wish', in: { rents: [1, 2, 6, 6, 6, 6, 9], k: 3, wish: 5 }, breaks: 'Code that takes as many cheaper flats as dearer ones.', catches: ['Takes as many cheaper flats as dearer ones'] },
    { name: 'All rents alike', in: { rents: [5, 5, 5, 5], k: 2, wish: 5 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A tie at both ends of the window', in: { rents: [2, 4, 6, 8, 10], k: 2, wish: 6 }, breaks: 'Code that takes the dearer flat in a tie, or that compares the first and the last rent of the window.', catches: ['Takes the dearer flat in a tie', 'Compares the first and the last rent of the window'] },
    { name: 'All on one side of the wish', in: { rents: [1, 11, 12, 13, 14, 15], k: 4, wish: 9 }, breaks: 'Code that takes as many cheaper flats as dearer ones.', catches: ['Takes as many cheaper flats as dearer ones'] },
    { name: 'Lowest and highest rent', in: { rents: [0, 5, 1000000], k: 2, wish: 4 }, breaks: 'Code that compares the first and the last rent of the window.', catches: ['Compares the first and the last rent of the window'] },
    { name: 'The wish is 0', in: { rents: [2, 5, 9], k: 2, wish: 0 }, breaks: 'A window that is pushed to the left beyond the beginning of the list.' },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that takes as many cheaper flats as dearer ones.', catches: ['Takes as many cheaper flats as dearer ones'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.' },
  ],
  random(r, n) {
    const size = n ?? r.int(1, 9), top = n ? 1000000 : r.pick([6, 14, 25])
    return { rents: r.ints(size, 0, top).sort((a, b) => a - b), k: r.int(1, Math.min(size, 20000)), wish: n ? r.int(0, top) : r.int(0, top + 2) }
  },
  worst: (n) => ({ rents: range(0, n).map((i) => 3 * i), k: Math.min(n, 5), wish: 1000000 }),
  approaches: [{ code: { js: `
function nearestRents(rents, k, wish) {
  let lo = 0, hi = rents.length - k;          //@ begin
  while (lo < hi) {
    const middle = (lo + hi) >> 1;
    const leaves = rents[middle], comes = rents[middle + k];   //@ look
    if (wish - leaves > comes - wish) lo = middle + 1;   //@ right
    else hi = middle;                         //@ stay
  }
  return rents.slice(lo, lo + k);             //@ done
}
` } }],
}
