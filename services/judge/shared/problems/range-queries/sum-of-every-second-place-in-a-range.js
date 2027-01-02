// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length < 2 ? `${xs[0] ?? ''}` : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
const many = (n) => Math.max(1, Math.floor(n * 0.75))
const heavy = (r, n) => r.ints(n, 22000, 30000)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'weightOfRounds',
    takes: {
      grams: { type: 'int[]', label: 'Post for each house', min: 0, max: 30000, least: 1, upTo: 200000, most: 10 },
      rounds: { type: 'int[][]', label: 'Rounds: first, last', min: 0, max: 199999, least: 1, upTo: 150000, most: 5 },
    },
    gives: 'long[]',
    valid({ grams, rounds }) {
      if (rounds.some((x) => x.length !== 2)) return 'Each round has two numbers: the first house and the last one.'
      if (rounds.some(([a, b]) => a > b)) return 'A round ends before it begins.'
      if (rounds.some((x) => x[1] >= grams.length)) return `A round goes beyond the street. The last house is ${grams.length - 1}.`
      return undefined
    },
  },
  examples: [
    { in: { grams: [5, 2, 8, 1, 4, 7, 3, 6], rounds: [[1, 6], [2, 6], [4, 4], [0, 7]] }, out: [10, 15, 4, 20], why: 'From house 1 the postman stops at 1, 3 and 5: 2 + 1 + 7. House 6 is on the other side. From house 2 it is 8 + 4 + 3, this time with house 6.' },
    { in: { grams: [300, 50, 20], rounds: [[0, 1], [1, 2], [0, 2]] }, out: [300, 50, 320], why: 'Two neighbours are never in one round. Only from 0 to 2 there are two stops.' },
  ],
  hidden: [
    { name: 'One house', in: { grams: [7], rounds: [[0, 0]] }, breaks: 'A total that misses the very first house, or one that needs two houses.', catches: ['Forgets house 0 in its totals'] },
    { name: 'The last house is on the other side', in: { grams: [1, 10, 100, 1000], rounds: [[0, 3], [1, 2], [0, 1]] }, breaks: 'Adding house `last` in any case. From 0 to 3 the stops are 0 and 2, which makes 101.', catches: ['Always adds the last house'] },
    { name: 'The last house is a stop', in: { grams: [1, 10, 100, 1000, 2], rounds: [[0, 2], [1, 3], [0, 4]] }, breaks: 'Stopping before house `last`. It is a stop if it stands on the side of `first`.', catches: ['Leaves out the last house'] },
    { name: 'Rounds on the odd side', in: { grams: [4, 9, 4, 9, 4, 9], rounds: [[1, 5], [3, 5], [1, 4]] }, breaks: 'Serving the even houses in every round. The side is that of house `first`.', catches: ['Always serves the even side', 'Forgets which side the last house is on'] },
    { name: 'From the first house to the last', in: { grams: [3, 1, 4, 1, 5, 9, 2], rounds: [[0, 6], [0, 5], [1, 6]] }, breaks: 'A slip at the border of the list. The round 0 to 6 has four stops: 3 + 4 + 5 + 2 = 14.', catches: ['Forgets house 0 in its totals'] },
    { name: 'Houses without post', in: { grams: [0, 0, 30000, 0, 0], rounds: [[0, 4], [1, 3], [2, 2]] }, breaks: 'Serving both sides. From 1 to 3 the postman passes the heavy parcel and leaves it alone.', catches: ['Serves both sides of the street'] },
    { name: 'Three thousand houses, by chance', size: 3000, make: 'random', breaks: 'Mixing up the two sides in one of four cases: first even or odd, last even or odd.', catches: ['Forgets which side the last house is on', 'Always adds the last house'] },
    { name: 'Largest size, always the whole street', size: 200000, make: (r, n) => ({ grams: Array(n).fill(30000), rounds: r.list(many(n), (i) => [i % 2, n - 1 - (i % 3 === 0 ? 1 : 0)]) }), breaks: 'Going from stop to stop, about 100,000 of them in each of 150,000 rounds. And sums of 3 billion do not fit in 32 bits.', catches: ['stop-by-stop', 'Keeps the sums in 32 bits'] },
    { name: 'Largest size, long rounds', size: 200000, make: (r, n) => ({ grams: heavy(r, n), rounds: r.list(many(n), () => [r.int(0, n >> 4), r.int(n - 1 - (n >> 4), n - 1)]) }), breaks: 'Going from stop to stop. Nearly every round has other ends, so keeping old answers does not help.', catches: ['stop-by-stop', 'Keeps the sums in 32 bits'] },
    { name: 'Largest size, one side only', size: 200000, make: (r, n) => ({ grams: range(0, n).map((i) => (i % 2 ? 30000 - (i % 7) : 0)), rounds: r.list(many(n), () => [r.int(0, n >> 4), r.int(n - 1 - (n >> 4), n - 1)]) }), breaks: 'Going from stop to stop. The even side gets no post at all, so whoever mixes up the sides is far off.', catches: ['stop-by-stop', 'Keeps the sums in 32 bits'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 9), round = () => { const a = r.int(0, size - 1); return [a, r.int(a, size - 1)] }
    return { grams: r.ints(size, 0, n ? 30000 : 9), rounds: r.list(n ? many(n) : r.int(1, 5), round) }
  },
  worst: (n) => ({ grams: range(0, n).map((i) => (i * 7919) % 30001), rounds: range(0, many(n)).map(() => [0, n - 1]) }),
  approaches: [{ code: { js: `
function weightOfRounds(grams, rounds) {
  const before = [0, 0];                            //@ start
  grams.forEach((g, i) => before.push(before[i] + g));  //@ grow
  return rounds.map(([first, last]) => {            //@ end
    const stop = last - ((last - first) % 2);       //@ stop
    return before[stop + 2] - before[first];        //@ answer
  });
}
` } }],
}
