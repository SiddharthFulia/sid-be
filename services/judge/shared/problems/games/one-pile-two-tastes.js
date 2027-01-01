// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'leadOfNina',
    takes: {
      nina: { type: 'int[]', label: 'Points from Nina', min: 0, max: 1000, least: 1, upTo: 100000, most: 5 },
      tom: { type: 'int[]', label: 'Points from Tom', min: 0, max: 1000, least: 1, upTo: 100000, most: 5 },
    },
    gives: 'int',
    valid: ({ nina, tom }) => (nina.length === tom.length ? undefined : 'Every jar needs points from both, so the two lists have to be equally long.'),
  },
  examples: [
    { in: { nina: [1, 2, 8, 5], tom: [4, 9, 1, 4] }, out: 2, why: 'Nina first takes the jar with 2 and 9, although it gives her only 2 points. In the end she has 10 or 7 points and Tom 8 or 5. The lead is 2 in both cases.' },
    { in: { nina: [6], tom: [3] }, out: 6, why: 'There is one jar, and Nina takes it. Tom gets nothing.' },
    { in: { nina: [4, 1, 6], tom: [4, 1, 6] }, out: 3, why: 'Here both like the same jars. They take 6, 4 and 1 in this order: 6 - 4 + 1 = 3.' },
    { in: { nina: [1, 1], tom: [9, 8] }, out: -7, why: 'Nina gets 1 point for either jar. She takes the one with 9 for Tom, and he takes the one with 8: 1 - 8 = -7.' },
  ],
  cases: [
    { name: 'Tom has better points everywhere', in: { nina: [1, 2, 3], tom: [7, 8, 9] } },
    { name: 'All jars are worth the same together', in: { nina: [1, 5, 9, 3, 7], tom: [9, 5, 1, 7, 3] } },
    { name: 'No points at all', in: { nina: [0, 0], tom: [0, 0] } },
    { name: 'Three jars with equal sums, then one', in: { nina: [4, 2, 6, 3], tom: [4, 6, 2, 0] } },
    { name: 'Two groups of three equal sums', in: { nina: [3, 3, 3, 1, 1, 1], tom: [3, 3, 3, 1, 1, 1] } },
    { name: 'The largest points there are', in: { nina: [1000, 0, 1000], tom: [1000, 1000, 0] } },
    { name: 'Eight jars', in: { nina: [7, 2, 9, 4, 4, 1, 8, 3], tom: [1, 8, 9, 5, 2, 6, 3, 3] } },
  ],
  large: [1000, 100000],
  random(r, size) {
    const n = size ?? r.int(1, 5), high = size ? 1000 : r.pick([4, 9])
    return { nina: r.ints(n, 0, high), tom: r.ints(n, 0, high) }
  },
  worst: (n) => ({ nina: Array.from({ length: n }, (_, i) => (i * 389) % 1001), tom: Array.from({ length: n }, (_, i) => 1000 - ((i * 7) % 900)) }),
  approaches: [{ code: { js: `
function leadOfNina(nina, tom) {
  let lead = 0;
  const count = new Array(2001).fill(0);
  for (let i = 0; i < nina.length; i++) {
    lead -= tom[i];                                    //@ start
    count[nina[i] + tom[i]]++;                         //@ count
  }
  let ninasTurn = true;
  for (let value = 2000; value >= 0; value--) {
    const odd = count[value] % 2 === 1;
    let forNina = Math.floor(count[value] / 2);
    if (ninasTurn && odd) forNina++;
    lead += forNina * value;                           //@ share
    if (odd) ninasTurn = !ninasTurn;                   //@ turn
  }
  return lead;                                         //@ end
}
` } }],
}
