// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['binary-search', 'sorting'],
  call: {
    name: 'crankTurns',
    takes: {
      pillars: { type: 'int[]', label: 'Heights of the pillars', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 7 },
      wishes: { type: 'int[]', label: 'Wished heights', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'long[]',
  },
  examples: [
    { in: { pillars: [7, 2, 9, 4, 4, 12], wishes: [4, 10, 1] }, out: [18, 26, 32], why: 'For height 4 the pillars need 3 + 2 + 5 + 0 + 0 + 8 = 18 turns. For height 10 five of them go up and one goes down. For height 1 all go down.' },
    { in: { pillars: [5, 5], wishes: [5, 0] }, out: [0, 10], why: 'Both pillars stand at 5 already. To bring them down to 0 takes 5 turns each.' },
  ],
  hidden: [
    { name: 'One pillar, already right', in: { pillars: [6], wishes: [6] }, breaks: 'Turning a pillar that stands at the wished height already. It needs nothing.' },
    { name: 'All too low, all too high', in: { pillars: [3, 1, 2], wishes: [9, 0] }, breaks: 'An empty side. At height 9 no pillar goes down, at height 0 none goes up.', catches: ['Counts only the pillars that go up'] },
    { name: 'One up, one down', in: { pillars: [0, 10], wishes: [5] }, breaks: 'Letting up and down cancel each other. The heights add up to what is wanted, but both pillars need 5 turns.', catches: ['Compares only the two sums'] },
    { name: 'Several at exactly this height', in: { pillars: [4, 6, 4, 4], wishes: [4] }, breaks: 'Putting pillars of the wished height on no side in the count, but on one side in the sum.', catches: ['Counts equal heights on one side only'] },
    { name: 'The same wish three times', in: { pillars: [2, 8], wishes: [5, 5, 5] }, breaks: 'Counting from the height of the wish before. Each time the pillars start at 2 and 8, so it is 6 each time.', catches: ['Starts where the last wish ended'] },
    { name: 'Wishes from high to low', in: { pillars: [1, 4], wishes: [9, 4, 0] }, breaks: 'Returning the answers in the order of the sorted wishes.', catches: ['Answers in sorted order'] },
    { name: 'Pillars in no order', in: { pillars: [9, 1, 8, 2], wishes: [5, 3] }, breaks: 'Halving a list that is not sorted. The low pillars have to stand in front.', catches: ['Does not sort the pillars'] },
    { name: 'Three pillars down to the ground', in: { pillars: [1000000000, 1000000000, 1000000000], wishes: [0, 1000000000] }, breaks: 'A sum in 32 bits. Three billion turns are too many for it.', catches: ['Adds up in 32 bits'] },
    { name: 'Two thousand pillars', size: 2000, make: 'random', breaks: 'Any slip at the border between low and high. A thousand wishes give it many chances.' },
    { name: 'Largest size, like a staircase', size: 200000, make: (r, n) => ({ pillars: r.shuffle(range(1, n + 1)), wishes: r.list(Math.max(1, n >> 1), () => r.int(1, n)) }), want: ({ pillars: { length: n }, wishes }) => wishes.map((w) => (w * (w - 1) + (n - w) * (n - w + 1)) / 2), breaks: 'Going through all pillars for each wish. The heights are 1 to 200,000 in no order, so each answer follows from a formula.', catches: ['add-all-differences', 'Adds up in 32 bits'] },
    { name: 'Largest size, only top and bottom', size: 200000, make: (r, n) => ({ pillars: range(0, n).map((i) => (i % 2 ? 1000000000 : 0)), wishes: r.list(Math.max(1, n >> 1), () => r.int(0, 1000000000)) }), want: ({ pillars: { length: n }, wishes }) => wishes.map((w) => Math.ceil(n / 2) * w + Math.floor(n / 2) * (1000000000 - w)), breaks: 'Going through all pillars for each wish, and sums beyond 32 bits. Half of the pillars go up and half go down.', catches: ['add-all-differences', 'Adds up in 32 bits', 'Counts only the pillars that go up'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Going through all pillars for each wish. That is 20 billion subtractions.', catches: ['add-all-differences', 'Adds up in 32 bits'] },
  ],
  random(r, size) {
    const far = size ? 1000000000 : r.pick([4, 12])
    return { pillars: r.list(size ?? r.int(1, 7), () => r.int(0, far)), wishes: r.list(size ? Math.max(1, size >> 1) : r.int(1, 6), () => r.int(0, far)) }
  },
  worst: (n) => ({ pillars: range(0, n).map((i) => (i * 37) % 1000), wishes: range(0, Math.max(1, n >> 1)).map((i) => (i * 53) % 1000) }),
  approaches: [{ code: { js: `
function crankTurns(pillars, wishes) {
  const heights = [...pillars].sort((a, b) => a - b), n = heights.length;  //@ sort
  const turn = wishes.map((_, q) => q).sort((a, b) => wishes[a] - wishes[b]);  //@ sort
  const total = heights.reduce((a, b) => a + b, 0);   //@ begin
  const answers = new Array(wishes.length).fill(0);   //@ begin
  let k = 0, low = 0;                                 //@ begin
  for (const q of turn) {                             //@ wish
    const w = wishes[q];                              //@ wish
    while (k < n && heights[k] <= w) {
      low += heights[k];                              //@ pass
      k++;                                            //@ pass
    }
    const up = w * k - low;                           //@ up
    const down = total - low - w * (n - k);           //@ down
    answers[q] = up + down;                           //@ note
  }
  return answers;                                     //@ end
}
` } }],
}
