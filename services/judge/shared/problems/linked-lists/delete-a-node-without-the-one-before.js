// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function wayOf(cards) {
  const led = new Set(cards.map((c) => c[1])), way = [], seen = new Set()
  for (let at = cards.findIndex((_, i) => !led.has(i)); cards[at] && !seen.has(at); at = cards[at][1]) { seen.add(at); way.push(at) }
  return way
}
function cardsOf(way, riddles) {
  const cards = []
  way.forEach((place, i) => { cards[place] = [riddles[i], way[i + 1] ?? -1] })
  return cards
}
export default {
  level: 'easy',
  call: {
    name: 'dropRiddle',
    takes: {
      cards: { type: 'int[][]', label: 'Cards: riddle, next place', min: -1, max: 1000000, least: 2, upTo: 50000, most: 6 },
      node: { type: 'int', label: 'Your place', min: 0, max: 49999 },
    },
    gives: 'int[][]',
    valid({ cards, node }) {
      const n = cards.length
      if (cards.some((c) => c.length !== 2 || c[0] < 1)) return 'Each card needs a riddle from 1 up and the next place.'
      if (cards.some((c) => c[1] >= n) || node >= n) return `There are only the places 0 to ${n - 1}.`
      if (wayOf(cards).length !== n) return 'The cards have to form one single way through all places.'
      return cards[node][1] === -1 ? 'You may not stand at the last place of the way.' : undefined
    },
  },
  same(got, want, { cards, node }) {
    const way = wayOf(cards), riddles = way.filter((p) => p !== node).map((p) => cards[p][0])
    if (got.length !== cards.length) return false
    let at = way[0]
    for (const riddle of riddles) {
      if (!got[at] || got[at].length !== 2 || got[at][0] !== riddle) return false
      at = got[at][1]
    }
    return at === -1
  },
  examples: [
    { in: { cards: [[18, 4], [72, 2], [50, -1], [61, 0], [35, 1]], node: 4 }, out: [[18, 4], [72, 2], [50, -1], [61, 0], [72, 2]], why: 'The hunt begins at place 3 with the riddles 61, 18, 35, 72, 50. With the new cards it is 61, 18, 72, 50. Nobody comes to place 1 any more.' },
    { in: { cards: [[27, 1], [8, -1], [33, 0]], node: 2 }, out: [[27, 1], [8, -1], [27, 1]], why: 'You stand at the beginning itself. The hunt still begins at place 2, and there the riddle is now 27. Then comes 8.' },
    { in: { cards: [[5, -1], [6, 0]], node: 1 }, out: [[5, -1], [5, -1]], why: 'The 6 drops out. Only the 5 is left, and it has to be found at place 1, where the hunt begins.' },
  ],
  hidden: [
    { name: 'Only two places', in: { cards: [[1000000, 1], [4, -1]], node: 0 }, breaks: 'Looking for the place before. There is none, and the hunt has to begin with the 4 at place 0.', catches: ['Searches the place before'] },
    { name: 'At the beginning of a longer way', in: { cards: [[6, 3], [8, 0], [5, -1], [9, 2]], node: 1 }, breaks: 'Searching a card that leads to you. Nobody does, because the hunt begins where you stand.', catches: ['Searches the place before', 'Thinks the hunt begins at place 0'] },
    { name: 'The next one is the last', in: { cards: [[4, 2], [1, -1], [6, 1]], node: 2 }, breaks: 'Going two places on without looking. Behind you there is only one more, and its next place is -1.', catches: ['Reads the way after changing it', 'Loses the last riddle'] },
    { name: 'The way runs backwards', in: { cards: [[9, -1], [7, 0], [5, 1], [3, 2]], node: 2 }, breaks: 'Taking place 3 for the next one, because it has the next number. Only the card knows the way, and it says 1.', catches: ['Takes the place with the next number'] },
    { name: 'Many riddles behind you', in: { cards: [[3, 1], [6, 2], [9, 3], [8, 4], [2, -1]], node: 1 }, breaks: 'Ending the hunt at your place. Three riddles come behind it, and all of them have to be found.', catches: ['Ends the hunt at this place', 'Takes over only the way'] },
    { name: 'Three times the same riddle', in: { cards: [[3, 3], [4, 0], [2, -1], [3, 4], [3, 2]], node: 0 }, breaks: 'Throwing out every riddle that is equal to yours. Only one of them has to go, so the 3 is still found twice.', catches: ['Ends the hunt at this place', 'Loses the last riddle'] },
    { name: 'A thousand places by chance', size: 1000, make: 'random', breaks: 'Any card that is changed at the wrong place of a way that jumps to and fro.', catches: ['Takes the place with the next number', 'Takes over only the way'] },
    { name: 'Largest size, at the beginning', size: 50000, make: 'worst', breaks: 'A function that calls itself for each place. All 49,999 others lie behind you.', catches: ['Searches the place before', 'Ends the hunt at this place'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Taking place 0 for the beginning. With 50,000 places in any order it hardly ever is.', catches: ['Loses the last riddle', 'Reads the way after changing it'] },
  ],
  random(r, n = r.int(2, 6)) {
    const way = r.shuffle(range(0, Math.max(2, n)))
    return { cards: cardsOf(way, r.ints(way.length, 1, n > 120 ? 1000000 : n > 6 ? 9 : 5)), node: way[r.int(0, way.length - 2)] }
  },
  worst(n) {
    const way = range(0, Math.max(2, n)).reverse()
    return { cards: cardsOf(way, way.map((p) => 1 + ((p * 7919) % (n > 120 ? 999983 : 9)))), node: way[0] }
  },
  approaches: [{ code: { js: `
function dropRiddle(cards, node) {
  const behind = cards[node][1];               //@ next
  cards[node][0] = cards[behind][0];           //@ riddle
  cards[node][1] = cards[behind][1];           //@ way
  return cards;                                //@ end
}
` } }],
}
