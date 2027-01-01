// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function attic(above) {
  const below = above.map(() => []), top = above.indexOf(-1), order = top < 0 ? [] : [top]
  above.forEach((p, i) => below[p]?.push(i))
  for (const v of order) for (const w of below[v]) order.push(w)
  const inside = (v) => [v, ...below[v].flatMap(inside)]
  return { below, top, order, inside }
}
const packed = (n, names, on, cards) => { const above = Array(n).fill(-1), card = Array(n); for (let i = 0; i < n; i++) { if (i) above[names[i]] = names[on(i)]; card[names[i]] = cards[i] } return { above, card } }
export default {
  level: 'hard',
  sections: ['hashing'],
  call: {
    name: 'smallestMissing',
    takes: {
      above: { type: 'int[]', label: 'Box i lies in box', min: -1, max: 99999, least: 1, upTo: 100000, most: 8 },
      card: { type: 'int[]', label: 'Number on its card', min: 1, max: 1000000, least: 1, upTo: 100000, most: 8 },
    },
    gives: 'int[]',
    valid({ above, card }) {
      if (above.length !== card.length) return 'Both rows need the same length, one entry for each box.'
      if (above.filter((p) => p === -1).length !== 1) return 'Exactly one box holds all the others. Write -1 there.'
      if (above.some((p) => p >= above.length)) return `The boxes have the numbers 0 to ${above.length - 1}.`
      if (attic(above).order.length < above.length) return 'Some boxes lie inside each other in a circle.'
      if (new Set(card).size < card.length) return 'No two cards may have the same number.'
      return undefined
    },
  },
  examples: [
    { in: { above: [5, 5, 0, -1, 6, 3, 3, 0], card: [4, 3, 2, 7, 5, 9, 12, 1] }, out: [3, 1, 1, 6, 1, 5, 1, 2], why: 'Box 0 holds boxes 2 and 7. Their cards and its own are 2, 1 and 4, so 3 is missing. Box 5 holds the card 3 as well, and there 5 is missing. Without card 1 the answer is always 1.' },
    { in: { above: [-1, 0, 1], card: [2, 3, 1] }, out: [4, 2, 2], why: 'Box 2 only has card 1. Box 1 has 1 and 3, so 2 is missing. In box 0 are all three, and the next number is 4.' },
    { in: { above: [1, -1, 1], card: [2, 6, 3] }, out: [1, 1, 1], why: 'Card 1 is nowhere in the attic.' },
  ],
  hidden: [
    { name: 'One box with card 1', in: { above: [-1], card: [1] }, breaks: 'Looking only at what lies inside and forgetting the card of the box itself. The answer is 2.', catches: ['Forgets the card of the box itself'] },
    { name: 'One box with a large number', in: { above: [-1], card: [1000000] }, breaks: 'A list of cards seen that is only as long as there are boxes. Card 1,000,000 has no place there and needs none.', catches: ['Counts the cards and adds one', 'Takes one more than the largest card'] },
    { name: 'No card 1 anywhere', in: { above: [1, 2, -1, 2], card: [3, 2, 4, 5] }, breaks: 'Beginning at the box with the smallest card if there is no 1. The answer is 1 everywhere.', catches: ['Takes the first gap after the smallest card'] },
    { name: 'Card 1 lies on top', in: { above: [1, 3, 1, -1, 3], card: [4, 2, 5, 1, 7] }, breaks: 'Looking only at the boxes from card 1 up to the outermost. That is box 3 alone here, but card 2 lies in it too, and 3 is missing.', catches: ['Looks only at the boxes around card 1'] },
    { name: 'The missing card comes from the side', in: { above: [3, 0, 3, -1, 2], card: [6, 1, 3, 4, 2] }, breaks: 'Leaving out side boxes, in which the cards 2 and 3 lie. Box 0 lacks 2, and box 3 only lacks 5.', catches: ['Looks only at the boxes around card 1'] },
    { name: 'A gap far down', in: { above: [-1, 0, 1, 2], card: [3, 5, 4, 1] }, breaks: 'Counting the cards, which gives 5 for the outermost box. But 2 is missing, and it stays missing.', catches: ['Counts the cards and adds one', 'Takes one more than the largest card'] },
    { name: 'Largest size, all in one box', size: 100000, make: (r, n) => ({ above: range(-1, n - 1).map((p) => Math.min(p, 0)), card: range(1, n + 1) }), want: ({ above: { length: n } }) => [n + 1, ...Array(n - 1).fill(1)], breaks: 'A box with 99,999 others directly in it. Only the outermost has card 1.', catches: ['Looks only at the boxes around card 1'] },
    { name: 'Largest size, one inside the other', size: 100000, make: (r, n) => ({ above: range(-1, n - 1), card: range(1, n + 1).reverse() }), want: ({ above: { length: n } }) => range(2, n + 2).reverse(), breaks: 'Looking through each box anew, 5 billion cards. Also counting from 1 again for each box. A recursion would go 100,000 boxes deep.', catches: ['look-into-every-box'] },
    { name: 'Largest size, no card 1', size: 100000, make: (r, n) => ({ above: [...range(1, n), -1], card: r.shuffle(range(2, n + 2)) }), want: ({ above: { length: n } }) => Array(n).fill(1), breaks: 'Looking through every box although nothing is to be found. Here the answer is known without a look.', catches: ['look-into-every-box'] },
    { name: 'Largest size, side boxes on a long way', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)), last = (n - 1) - ((n - 1) % 4), cards = r.shuffle(range(1, n + 1)), at = cards.indexOf(1); [cards[at], cards[last]] = [cards[last], cards[at]]; return packed(n, names, (i) => (i % 4 ? i - 1 : i - 4), cards) }, breaks: 'A long way outwards with three more boxes at each step. Whoever looks into all of them again at every step never comes to an end.', catches: ['look-into-every-box'] },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5), most = r.chance(0.7) ? n : n + 3, cards = r.shuffle(range(1, most + 1)).slice(0, n), one = cards.indexOf(1)
    if (one >= 0 && r.chance(0.6)) [cards[one], cards[n - 1]] = [cards[n - 1], cards[one]]
    return packed(n, r.shuffle(range(0, n)), (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1), cards)
  },
  worst: (n) => ({ above: range(-1, n - 1), card: range(1, n + 1).reverse() }),
  approaches: [{ code: { js: `
function smallestMissing(above, card) {
  const n = above.length;
  const below = above.map(() => []);
  above.forEach((outer, box) => { if (outer >= 0) below[outer].push(box); });
  const answer = Array(n).fill(1);                //@ ones
  const seen = Array(n + 2).fill(false);
  let box = card.indexOf(1);                      //@ start
  let missing = 1, before = -1;
  while (box >= 0) {
    const waiting = [box];                        //@ open
    while (waiting.length > 0) {
      const v = waiting.pop();
      if (card[v] <= n) {
        seen[card[v]] = true;                     //@ seen
      }
      for (const w of below[v]) {
        if (w !== before) waiting.push(w);
      }
    }
    while (seen[missing]) missing++;              //@ count
    answer[box] = missing;                        //@ write
    before = box;
    box = above[box];
  }
  return answer;                                  //@ end
}
` } }],
}
