// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['range-queries'],
  call: {
    name: 'samePictures',
    takes: {
      mine: { type: 'int[]', label: 'My cards', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 6 },
      yours: { type: 'int[]', label: 'Your cards', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 6 },
      questions: { type: 'int[][]', label: 'Questions', min: 0, max: 100000, least: 1, upTo: 100000, most: 5 },
    },
    gives: 'bool[]',
    valid: ({ mine, yours, questions }) => (questions.some((q) => q.length !== 2) ? 'Each question needs two numbers.' : questions.some(([a, b]) => a > mine.length || b > yours.length) ? 'A question asks for more cards than there are.' : undefined),
  },
  examples: [
    { in: { mine: [5, 3, 5, 8], yours: [3, 5, 5, 3, 8], questions: [[3, 2], [3, 5], [4, 5]] }, out: [true, false, true], why: 'My first 3 cards show 5 and 3, and so do your first 2. With 5 cards you have the 8 as well, and I get it only with my 4th card.' },
    { in: { mine: [1, 4], yours: [3, 2], questions: [[2, 2], [0, 0], [1, 0]] }, out: [false, true, false], why: '1 and 4 are not 3 and 2, although both pairs add up to 5. Two empty beginnings are the same.' },
  ],
  hidden: [
    { name: 'Nothing at all', in: { mine: [7], yours: [9], questions: [[0, 0], [1, 0], [0, 1], [1, 1]] }, breaks: 'Comparing only how many pictures there are. 7 and 9 are one picture each, but not the same one.', catches: ['Compares only how many pictures there are'] },
    { name: 'The same card again and again', in: { mine: [4, 4, 4], yours: [4], questions: [[3, 1], [2, 1], [0, 1]] }, breaks: 'Adding a card each time it comes. Three times the 4 is still one picture.', catches: ['Adds a card each time it comes'] },
    { name: 'The other way round', in: { mine: [10, 20, 30], yours: [30, 20, 10], questions: [[3, 3], [2, 2], [1, 3]] }, breaks: 'Comparing place by place. All three pictures are there in both lists, only backwards.', catches: ['Compares place by place'] },
    { name: 'Pairs with equal sums', in: { mine: [1, 6, 4], yours: [3, 4, 2], questions: [[2, 2], [3, 3], [1, 1]] }, breaks: 'Adding the card numbers themselves. 1 and 6 make 7, and so do 3 and 4.', catches: ['Adds the card numbers themselves'] },
    { name: 'Sums and squares agree', in: { mine: [1, 5, 6], yours: [2, 3, 7], questions: [[3, 3]] }, breaks: 'Comparing number, sum and sum of squares. Both sides have 3 pictures, the sum 12 and the squares 62.', catches: ['Compares number, sum and squares', 'Adds the card numbers themselves'] },
    { name: 'One picture more', in: { mine: [3, 3], yours: [3, 8], questions: [[1, 2], [2, 2], [2, 1]] }, breaks: 'Asking only whether my pictures are among yours. The 8 is missing on my side.', catches: ['Asks only whether mine are among yours'] },
    { name: 'The largest card numbers', in: { mine: [1000000000, 1, 999999999], yours: [1, 1000000000, 1000000000], questions: [[2, 3], [3, 3], [1, 1], [2, 2]] }, breaks: 'A list with one place for each possible card. It would need a billion places.', catches: ['Adds a card each time it comes', 'Compares place by place'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Collecting the pictures of both beginnings for each question: about 10 billion cards to look at.', catches: ['both-sets', 'Adds a card each time it comes', 'Compares only how many pictures there are'] },
    { name: 'Largest size, pairs the other way round', size: 100000, make: (r, n) => { const mine = r.shuffle(range(1, n + 1)); return { mine, yours: mine.map((_, i) => mine[i ^ 1] ?? mine[i]), questions: r.list(n, () => { const a = r.int(0, n); return [a, r.chance(0.8) ? a : r.int(0, n)] }) } }, want: ({ mine, questions }) => questions.map(([a, b]) => a === b && (a % 2 === 0 || a === mine.length)), breaks: 'Comparing counts. Every second time just one picture is another one, among up to 100,000 that agree.', catches: ['both-sets', 'Compares place by place', 'Compares only how many pictures there are'] },
    { name: 'Largest size, one picture only', size: 100000, make: (r, n) => ({ mine: Array(n).fill(1000000000), yours: Array(n).fill(1000000000), questions: r.list(n, () => [r.int(0, n), r.int(0, n)]) }), want: ({ questions }) => questions.map(([a, b]) => !a === !b), breaks: 'Adding the same number 100,000 times over, which also goes beyond 32 bits.', catches: ['both-sets', 'Adds a card each time it comes'] },
  ],
  random: (r, n = 0) => {
    if (n > 9) { const pool = r.ints(Math.ceil(n * 0.03), 1, 1000000000), list = () => r.list(n, () => r.pick(pool)); return { mine: list(), yours: list(), questions: r.list(n, () => [r.int(0, n), r.int(0, n)]) } }
    const kinds = r.int(2, 5), mine = r.ints(r.int(1, 6), 1, kinds), yours = r.ints(r.int(1, 6), 1, kinds)
    return { mine, yours, questions: r.list(r.int(1, 4), () => [r.int(0, mine.length), r.int(0, yours.length)]) }
  },
  approaches: [{ code: { js: `
function totalsOf(cards, number) {
  const seen = new Set(), totals = [0];
  let total = 0;
  for (const card of cards) {
    if (!seen.has(card)) {
      seen.add(card);
      if (!number.has(card)) {
        number.set(card, Math.floor(Math.random() * 2 ** 36));   //@ roll
      }
      total += number.get(card);                       //@ add
    }
    totals.push(total);                                //@ note
  }
  return totals;
}

function samePictures(mine, yours, questions) {
  const number = new Map();                            //@ begin
  const first = totalsOf(mine, number);
  const second = totalsOf(yours, number);
  return questions.map(([a, b]) => first[a] === second[b]);      //@ compare
}
` } }],
}
