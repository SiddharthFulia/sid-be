// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (cards) => (cards.length > 7 ? `${cards.length} cards` : cards.length > 1 ? `the cards ${cards.slice(0, -1).join(', ')} and ${cards.at(-1)}` : `card ${cards[0]}`)
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'compareCards',
    takes: {
      collections: { type: 'int[][]', label: 'Cards of each child', min: 0, max: 51, least: 1, upTo: 10000, most: 4 },
      questions: { type: 'int[][]', label: 'Questions [first, second]', min: 0, max: 9999, least: 1, upTo: 50000, most: 4, width: 2 },
    },
    gives: 'long[][]',
    valid: ({ collections, questions }) => {
      if (collections.some((cards) => cards.length > 60)) return 'A child has at most 60 cards.'
      if (questions.some((q) => q.length !== 2)) return 'A question names two children.'
      if (questions.some((q) => q.some((child) => child >= collections.length))) return `The children have the numbers 0 to ${collections.length - 1}.`
    },
  },
  examples: [
    { in: { collections: [[5, 0, 3, 5], [3, 6, 0], [0, 3]], questions: [[0, 1], [2, 1], [1, 2]] }, out: [[9, 32, 0], [9, 0, 1], [9, 64, 0]], why: 'Child 0 and child 1 both have the cards 0 and 3: 1 + 8 = 9. Only child 0 has card 5, which counts 32. Child 2 has nothing that child 1 does not have, so its third number is 1. The other way round it is not true, because of card 6.' },
    { in: { collections: [[], [7, 2]], questions: [[0, 1], [1, 0], [1, 1]] }, out: [[0, 0, 1], [0, 132, 0], [132, 0, 1]], why: 'Child 0 has no card, and so there is none that the other one is missing. And each child has all cards that it has itself.' },
  ],
  hidden: [
    { name: 'A child and itself', in: { collections: [[4]], questions: [[0, 0]] }, breaks: 'Expecting that the second child has to have more. It is enough that no card is missing.' },
    { name: 'The same card three times', in: { collections: [[2, 2, 2], [2], [1, 1]], questions: [[0, 1], [2, 0], [0, 2]] }, breaks: 'Adding for every entry. Card 2 three times makes 12, and that is the number for the cards 2 and 3.', catches: ['Adds a card each time it is written down'] },
    { name: 'Nothing in common', in: { collections: [[1, 2], [4, 0]], questions: [[0, 1], [1, 0]] }, breaks: 'XOR for the cards that only the first child has. It also keeps those that only the second one has.', catches: ['Takes XOR for what only the first has'] },
    { name: 'No cards at all', in: { collections: [[], [3], []], questions: [[0, 1], [0, 2], [1, 0]] }, breaks: 'Answering 0 because there is nothing in common. Where no card is, none can be missing.', catches: ['Says no when nothing is in common'] },
    { name: 'Everything and a little more', in: { collections: [[6, 1, 4], [4, 1]], questions: [[1, 0], [0, 1]] }, breaks: 'Asking the wrong way round. Child 0 has all cards of child 1, and not the other way.', catches: ['Asks whether the second is in the first', 'Compares before it takes the AND'] },
    { name: 'Card 32 is not card 0', in: { collections: [[32], [0], [33, 1], [31], [51, 19]], questions: [[0, 1], [1, 2], [2, 1], [3, 3], [4, 0]] }, breaks: 'Moving a one by 32 places in 32 bits. It comes in again on the right and looks like card 0.', catches: ['Works with 32 bits only'] },
    { name: 'All 52 cards', in: { collections: [Array.from({ length: 52 }, (_, k) => k), Array.from({ length: 51 }, (_, k) => k), [51], [], [50, 51]], questions: [[0, 1], [1, 0], [0, 0], [4, 0], [3, 2]] }, breaks: 'Any loss at the upper end. The first two children differ only in card 51.', catches: ['Works with 32 bits only'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Numbers that are right for a few cards only. Here the children have up to 60, so there are many doubles and many high cards.', catches: ['Adds a card each time it is written down', 'Takes XOR for what only the first has', 'Works with 32 bits only'] },
    { name: 'Largest size, everybody has nearly all', size: 50000, make: (r, n) => {
      const many = Math.max(1, Math.floor(n / 5)), all = Array.from({ length: 52 }, (_, k) => k)
      const collections = r.list(many, (k) => { const gone = k % 3 ? r.int(0, 51) : -1; return r.shuffle([...all, ...r.ints(8, 0, 51)]).map((card) => (card === gone ? (gone + 1) % 52 : card)) })
      return { collections, questions: r.list(n, () => [r.int(0, many - 1), r.int(0, many - 1)]) }
    }, breaks: 'Searching in the written lists again for each question. And most answers hang on a single missing card.', catches: ['Adds a card each time it is written down', 'Compares before it takes the AND'] },
  ],
  random: (r, n) => {
    const many = n ? Math.max(1, Math.floor(n / 5)) : r.int(1, 4), top = n ? 51 : r.int(2, 7)
    const collections = r.list(many, () => r.ints(r.int(0, n ? 60 : 4), 0, top))
    return { collections, questions: r.list(n || r.int(1, 4), () => [r.int(0, many - 1), r.int(0, many - 1)]) }
  },
  approaches: [{ code: { js: `
function compareCards(collections, questions) {
  const codes = collections.map((cards) => {
    let code = 0n;
    for (const card of cards) code |= 1n << BigInt(card);   //@ code
    return code;                            //@ code keep
  });
  const answers = [];
  for (const [first, second] of questions) {
    const a = codes[first], b = codes[second];
    const both = a & b;                     //@ both
    const only = a & ~b;                    //@ only
    answers.push([Number(both), Number(only), both === a ? 1 : 0]);   //@ inside
  }
  return answers;                           //@ end
}
` } }],
}
