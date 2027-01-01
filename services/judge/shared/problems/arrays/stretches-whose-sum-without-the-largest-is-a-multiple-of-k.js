// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const ruler = (n) => range(1, n + 1).map((i) => { let k = 1; while (i % 2 === 0) { i /= 2; k++ } return k })
export default {
  level: 'very hard',
  sections: ['hashing', 'stacks-and-queues'],
  call: {
    name: 'payExactly',
    takes: {
      prices: { type: 'int[]', label: 'Price of each thing', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 8 },
      note: { type: 'int', label: 'Worth of a banknote', min: 1, max: 1000000000 },
    },
    gives: 'long',
  },
  examples: [
    { in: { prices: [7, 5, 2, 2, 7, 3], note: 4 }, out: 10, why: 'Each single thing is free, that makes 6. Of 5, 2, 2 you pay 4, and of 2, 2, 7 as well. Of 5, 2, 2, 7, 3 you pay 12. And of the first five only one 7 is free: 5 + 2 + 2 + 7 = 16.' },
    { in: { prices: [6, 6, 6], note: 6 }, out: 6, why: 'One 6 is always free, and the others cost 0, 6 or 12. So every choice works.' },
    { in: { prices: [1, 2, 4], note: 10 }, out: 3, why: 'Only the three single things. For two or more you would have to pay 1, 2 or 3.' },
  ],
  time: 1500,
  hidden: [
    { name: 'One thing', in: { prices: [7], note: 2 }, breaks: 'Asking for at least one banknote. The only thing is free, and nothing is left to pay.' },
    { name: 'Three equally dear things', in: { prices: [4, 4, 4], note: 8 }, breaks: 'Giving a choice to each of its dearest things, which counts it several times. Or letting all of them go for free.', catches: ['Counts ties for the largest several times', 'Takes away all of the largest ones'] },
    { name: 'A note worth 1', in: { prices: [5, 9, 2], note: 1 }, breaks: 'Counting only choices whose dearest thing stands in the left half. With notes worth 1 everything can be paid.', catches: ['Forgets a dearer one on the right'] },
    { name: 'The dearest one at the end', in: { prices: [1, 2, 1, 6], note: 3 }, breaks: 'Taking the free price away from a remainder and landing below 0. Then the lookup does not find what is there.', catches: ['Lets a remainder fall below 0', 'Forgets a dearer one on the right'] },
    { name: 'The note is larger than everything', in: { prices: [1, 2, 3, 4], note: 1000000000 }, breaks: 'Paying for the dearest thing as well. Here only single things work, because only they cost nothing.', catches: ['Pays for the largest as well'] },
    { name: 'Another dearest thing in each part', in: { prices: [2, 4, 9, 3, 3], note: 2 }, breaks: 'Giving away the dearest thing of the whole row. In the first two the 4 is free, and in the last two a 3.', catches: ['Takes the largest of the whole row'] },
    { name: 'Dear things', in: { prices: [1000000000, 1000000000, 1000000000], note: 1000000000 }, breaks: 'A sum in a signed number of 32 bits. Three of these things cost 3 billion before the free one is taken off.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, dearer and dearer', size: 100000, make: (r, n) => ({ prices: range(1, n + 1), note: 1000 }), breaks: 'Walking all beginnings of each thing. The free one is always the last, so there are as many beginnings as things before it, and just one end.', catches: ['every-choice', 'Forgets a dearer one on the right'] },
    { name: 'Largest size, cheaper and cheaper', size: 100000, make: (r, n) => ({ prices: range(1, n + 1).reverse(), note: 1000 }), breaks: 'The same the other way round: now each thing has one beginning and very many ends.', catches: ['every-choice'] },
    { name: 'Largest size, all equally dear', size: 100000, make: (r, n) => ({ prices: Array(n).fill(1000000000), note: 1000000000 }), want: ({ prices: { length: n } }) => (n * (n + 1)) / 2, breaks: 'Every choice works, 5 billion of them. A count in 32 bits is too small, and ties are everywhere.', catches: ['every-choice', 'Adds up in 32 bits'] },
    { name: 'Largest size, halves within halves', size: 100000, make: (r, n) => ({ prices: ruler(n), note: 97 }), breaks: 'Hoping that one side is always short. Each dearest thing stands in the middle of its part here, which is the worst case for walking one side.', catches: ['every-choice', 'Takes the largest of the whole row'] },
    { name: 'Largest size, by chance, a small note', size: 100000, make: (r, n) => ({ prices: r.ints(n, 1, 1000000000), note: 7 }), breaks: 'Every mistake with remainders. About one choice in seven can be paid.', catches: ['every-choice', 'Lets a remainder fall below 0', 'Pays for the largest as well'] },
    { name: 'Largest size, by chance, a large note', size: 100000, make: (r, n) => ({ prices: r.ints(n, 1, 1000000000), note: 999999937 }), breaks: 'A box for each possible remainder, set up anew for each part. There are nearly a billion remainders, and hardly one comes twice.', catches: ['every-choice', 'Adds up in 32 bits'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ prices: r.ints(n, 1, n > 8 ? 1000000000 : r.pick([3, 6, 9])), note: n > 8 ? r.int(1, 1000) : r.int(1, 7) }),
  worst: (n) => ({ prices: ruler(n), note: 97 }),
  approaches: [{ code: { js: `
function payExactly(prices, note) {
  const rest = [0];
  for (let i = 0; i < prices.length; i++) rest.push((rest[i] + prices[i]) % note);  //@ rest

  function count(a, b) {
    if (b - a === 1) return 1;                               //@ one
    const mid = (a + b) >> 1;
    let found = count(a, mid) + count(mid, b);               //@ halves
    let seen = new Map();
    for (let i = mid - 1, j = mid, top = 0; i >= a; i--) {
      if (prices[i] > top) top = prices[i];                  //@ left
      while (j < b && prices[j] <= top) {                    //@ left
        j++;                                                 //@ enterl
        seen.set(rest[j], (seen.get(rest[j]) || 0) + 1);     //@ enterl
      }
      found += seen.get((rest[i] + top) % note) || 0;        //@ left
    }
    seen = new Map();
    for (let j = mid, i = mid, top = 0; j < b; j++) {
      if (prices[j] > top) top = prices[j];                  //@ right
      while (i > a && prices[i - 1] < top) {                 //@ right
        i--;                                                 //@ enterr
        seen.set(rest[i], (seen.get(rest[i]) || 0) + 1);     //@ enterr
      }
      found += seen.get(((rest[j + 1] - top) % note + note) % note) || 0;  //@ right
    }
    return found;
  }

  return count(0, prices.length);                            //@ end
}
` } }],
}
