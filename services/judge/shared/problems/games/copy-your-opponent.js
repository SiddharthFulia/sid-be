// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'easy',
  call: {
    name: 'reply',
    takes: {
      coins: { type: 'long', label: 'Coins in the ring', min: 1, max: 1000000000000000, most: 12 },
      taken: { type: 'long[]', label: 'Taken by the other one', min: 1, max: 1000000000000000, least: 1, upTo: 2, most: 2 },
    },
    gives: 'long[]',
    valid: ({ coins, taken }) => (taken.some((c) => c > coins) ? 'There is no coin with such a large number.' : taken.length === 2 && (coins < 2 || taken[1] !== (taken[0] % coins) + 1) ? 'Two coins have to lie side by side, in clockwise order.' : undefined),
  },
  examples: [
    { in: { coins: 9, taken: [8] }, out: [3, 4], why: 'The coins 9, 1 and 2 lie on one side then, and 5, 6 and 7 on the other. Whatever the other one takes on one side, you take the same on the other side.' },
    { in: { coins: 6, taken: [1] }, out: [4], why: 'Five coins are left, and coin 4 is the middle one. It leaves 2 and 3 on one side, 5 and 6 on the other.' },
    { in: { coins: 2, taken: [1, 2] }, out: [], why: 'The other one has taken both coins at once and won.' },
  ],
  hidden: [
    { name: 'A ring of one coin', in: { coins: 1, taken: [1] }, breaks: 'Naming a coin although none is left. The game was over after the first move.', catches: ['Answers although nothing is left'] },
    { name: 'Both coins are gone', in: { coins: 2, taken: [2, 1] }, breaks: 'The same with two coins, taken the other way round. That is clockwise as well: after coin 2 comes coin 1.', catches: ['Answers although nothing is left'] },
    { name: 'Your two coins lie around the seam', in: { coins: 9, taken: [5] }, breaks: 'Adding 1 for the second coin. Behind coin 9 there is no coin 10, it goes on with coin 1.', catches: ['Adds 1 to the last coin of the ring'] },
    { name: 'The gap lies across the seam', in: { coins: 10, taken: [10, 1] }, breaks: 'Walking on from the first of the two coins that are gone. What is left begins behind the second one.', catches: ['Walks on from the first of two coins'] },
    { name: 'Two are gone and five are left', in: { coins: 7, taken: [2, 3] }, breaks: 'Taking two because the other one took two. Five coins have a single one in the middle.', catches: ['Takes as many coins as the other one'] },
    { name: 'One is gone and six are left', in: { coins: 7, taken: [3] }, breaks: 'Walking past the left one of the two middle coins. That leaves three coins on one side and one on the other.', catches: ['Walks one coin too far'] },
    { name: 'Only two are left', in: { coins: 3, taken: [2] }, breaks: 'Leaving one of the last two coins to the other player. They lie side by side, across the seam.', catches: ['Takes as many coins as the other one', 'Adds 1 to the last coin of the ring'] },
    { name: 'A large ring, somewhere', size: 200001, make: (r, n) => { const at = r.int(1, n); return { coins: n, taken: [at, (at % n) + 1] } }, breaks: 'Answering two with two, in a ring that nobody can draw any more. The rest is odd here.', catches: ['Takes as many coins as the other one'] },
    { name: 'The seam once more, far out', size: 999999999999999, make: (r, n) => { const coins = n - 1 + (n % 2); return { coins, taken: [(coins + 1) / 2] } }, want: ({ coins }) => [coins, 1], breaks: 'Adding 1 to the very last coin of a huge ring. Its neighbour is coin 1.', catches: ['lay-out-the-rest', 'Adds 1 to the last coin of the ring'] },
    { name: 'As many coins as allowed', size: 1000000000000000, make: (r, n) => ({ coins: n, taken: [n] }), want: ({ coins }) => [coins / 2], breaks: 'Writing down all coins that are left. There are a million times a billion of them.', catches: ['lay-out-the-rest'] },
    { name: 'The middle lies far behind the seam', size: 999999999999999, make: (r, n) => ({ coins: n, taken: [n - 2, n - 1] }), want: ({ coins }) => [(coins - 3) / 2], breaks: 'Numbers that run on behind the last coin instead of beginning again at 1.', catches: ['lay-out-the-rest', 'Goes on counting behind the last coin', 'Takes as many coins as the other one'] },
  ],
  random: (r, n = r.int(1, 10)) => { const at = r.int(1, n); return { coins: n, taken: n > 1 && r.chance(0.5) ? [at, (at % n) + 1] : [at] } },
  worst: (n) => ({ coins: n, taken: [n] }),
  approaches: [{ code: { js: `
function reply(coins, taken) {
  const rest = coins - taken.length;                 //@ rest
  if (rest === 0) return [];                         //@ none
  const last = taken[taken.length - 1];
  const first = (last + Math.floor((rest - 1) / 2)) % coins + 1;   //@ first
  if (rest % 2 === 1) return [first];                //@ one
  return [first, first % coins + 1];                 //@ two
}
` } }],
}
