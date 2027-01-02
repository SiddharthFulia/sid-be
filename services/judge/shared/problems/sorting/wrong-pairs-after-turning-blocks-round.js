// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['range-queries'],
  call: {
    name: 'wrongPairsAfterTurns',
    takes: {
      wagons: { type: 'int[]', label: 'Numbers of the wagons', min: 1, max: 1000000000, least: 1, upTo: 131072, most: 8 },
      turns: { type: 'int[]', label: 'Steps: blocks of 2^k wagons', min: 0, max: 17, least: 1, upTo: 100000, most: 5 },
    },
    gives: 'long[]',
    valid({ wagons, turns }) {
      if (wagons.length & (wagons.length - 1)) return 'The number of wagons has to be a power of two: 1, 2, 4, 8 and so on.'
      if (turns.some((k) => 2 ** k > wagons.length)) return 'No block can be longer than the train, so 2^k is at most the number of wagons.'
    },
  },
  examples: [
    { in: { wagons: [6, 2, 7, 7, 3, 9, 4, 1], turns: [1, 3, 2] }, out: [14, 13, 10], why: 'Blocks of 2 are turned first, and the train is 2 6 7 7 9 3 1 4. Then the whole train makes it 4 1 3 9 7 7 6 2, and blocks of 4 make it 9 3 1 4 2 6 7 7.' },
    { in: { wagons: [5, 8, 5, 2], turns: [2, 2, 0] }, out: [1, 4, 4], why: 'Turned round once the train is 2 5 8 5, and only 8 before 5 is wrong. Turned again it is as before. A block of one wagon looks the same from both sides.' },
  ],
  hidden: [
    { name: 'One wagon', in: { wagons: [4], turns: [0, 0] }, breaks: 'Cutting a train into halves that has none. There is no pair here, and nothing ever changes.' },
    { name: 'Blocks of one', in: { wagons: [3, 8, 1, 6], turns: [0, 0] }, breaks: 'Exchanging one size too many. Turning a single wagon changes nothing, and 3 pairs stay wrong.', catches: ['Exchanges one size of block too many'] },
    { name: 'All numbers equal', in: { wagons: [7, 7, 7, 7], turns: [1, 2] }, breaks: 'Taking every pair that is not wrong for one that gets wrong by turning. Equal numbers stay right on both sides.', catches: ['Takes equal numbers for a right pair'] },
    { name: 'Turned twice', in: { wagons: [2, 9, 5, 7], turns: [2, 2, 2] }, breaks: 'Beginning each step with the train as it came. After the second step it stands as at first, with 2 wrong pairs.', catches: ['Begins each step with the first train'] },
    { name: 'The whole train once', in: { wagons: [1, 2, 3, 4], turns: [2] }, breaks: 'Exchanging only the two halves. The wagons inside each half are turned round as well, so all 6 pairs get wrong.', catches: ['Exchanges only one size of block'] },
    { name: 'Small blocks after large ones', in: { wagons: [10, 30, 20, 20, 50, 40, 70, 60], turns: [3, 1, 2] }, breaks: 'Any mix-up of the sizes. The three steps exchange 3 sizes, then 1, then 2 of them, and the 20 stands there twice.', catches: ['Exchanges only one size of block', 'Takes equal numbers for a right pair', 'Begins each step with the first train', 'Exchanges one size of block too many'] },
    { name: 'Smallest and largest numbers', in: { wagons: [1000000000, 1], turns: [1, 0, 1] }, breaks: 'Counting the one pair of a train with two wagons wrongly. It is right after the first step and wrong after the last.', catches: ['Begins each step with the first train'] },
    { name: 'Two hundred wagons and more', size: 256, make: 'random', breaks: 'Any slip in a longer row of steps. Every size of block is turned many times here.', catches: ['Takes equal numbers for a right pair', 'Exchanges only one size of block', 'Begins each step with the first train'] },
    { name: 'Largest size, by chance', size: 131072, make: 'random', breaks: 'Sorting the train anew for each step. That is 100,000 times 17 rounds of merging.', catches: ['every-pair', 'merge-again', 'Counts in 32 bits'] },
    { name: 'Largest size, backwards', size: 131072, make: (r, n) => { const most = Math.floor(Math.log2(n)), size = 2 ** most; return { wagons: r.list(size, (i) => 7 * (size - i) + r.int(0, 6)), turns: r.list(Math.min(n, 100000), () => r.int(0, most)) } }, want: ({ wagons: { length: n }, turns }) => { let mask = 0; return turns.map((k) => (n / 2) * ((n - 1) ^ (mask ^= 2 ** k - 1))) }, breaks: 'Keeping the number of wrong pairs in 32 bits. At first all 8,589,869,056 pairs are wrong.', catches: ['every-pair', 'merge-again', 'Counts in 32 bits'] },
    { name: 'Largest size, always the whole train', size: 131072, make: (r, n) => { const most = Math.floor(Math.log2(n)); return { wagons: r.ints(2 ** most, 1, 1000), turns: Array(Math.min(n, 100000)).fill(most) } }, breaks: 'Moving wagons. Each step turns round all 131,072 of them, and there are many equal numbers.', catches: ['every-pair', 'merge-again', 'Counts in 32 bits', 'Takes equal numbers for a right pair'] },
    { name: 'Largest size, in order', size: 131072, make: 'worst', breaks: 'Counting for each step which pairs got wrong. Turning the whole train spoils all of them at once.', catches: ['every-pair', 'merge-again', 'Counts in 32 bits'] },
  ],
  random(r, n = r.int(1, 8)) {
    const most = Math.floor(Math.log2(n)), high = n > 1000 ? 1000000000 : n > 8 ? 40 : r.pick([3, 6, 30])
    return { wagons: r.ints(2 ** most, 1, high), turns: r.list(n > 8 ? Math.min(n, 100000) : r.int(1, 4), () => r.int(0, most)) }
  },
  worst(n) {
    const most = Math.floor(Math.log2(n))
    return { wagons: range(1, 2 ** most + 1), turns: range(0, Math.min(n, 100000)).map((i) => most - (i % 2)) }
  },
  approaches: [{ code: { js: `
function wrongPairsAfterTurns(wagons, turns) {
  const falls = [], rises = [], answer = [];     //@ begin
  const line = Int32Array.from(wagons), n = line.length;
  for (let half = 1; half < n; half *= 2) {
    let fall = 0, rise = 0;
    for (let start = 0; start < n; start += 2 * half) {
      const middle = start + half;               //@ halves
      let a = start, b = start;                  //@ halves
      for (let i = middle; i < middle + half; i++) {
        while (a < middle && line[a] < line[i]) a++;    //@ below
        while (b < middle && line[b] <= line[i]) b++;   //@ above
        rise += a - start;                       //@ below
        fall += middle - b;                      //@ above
      }
      line.subarray(start, start + 2 * half).sort();   //@ sort
    }
    falls.push(fall);                            //@ keep
    rises.push(rise);                            //@ keep
  }
  let wrong = falls.reduce((sum, x) => sum + x, 0);   //@ sum
  for (const k of turns) {
    for (let f = 0; f < k; f++) {
      wrong += rises[f] - falls[f];              //@ change
      [falls[f], rises[f]] = [rises[f], falls[f]];   //@ swap
    }
    answer.push(wrong);                          //@ save
  }
  return answer;                                 //@ end
}
` } }],
}
