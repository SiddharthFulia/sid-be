// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const inOrder = (list) => list.every((x, i) => i === 0 || list[i - 1] <= x)
const byWeight = (list) => list.sort((a, b) => a - b)
export default {
  level: 'easy',
  sections: ['sorting', 'two-pointers'],
  call: {
    name: 'lighterOnes',
    takes: {
      first: { type: 'int[]', label: 'First farm, lightest first', min: 1, max: 1000000, least: 1, upTo: 200000, most: 8 },
      second: { type: 'int[]', label: 'Second farm, lightest first', min: 1, max: 1000000, least: 1, upTo: 200000, most: 8 },
    },
    gives: 'int[]',
    valid({ first, second }) {
      if (!inOrder(first)) return 'First farm: the weights have to go from light to heavy.'
      if (!inOrder(second)) return 'Second farm: the weights have to go from light to heavy.'
    },
  },
  examples: [
    { in: { first: [2, 5, 5, 8, 11], second: [5, 6, 6, 12, 14] }, out: [1, 3, 3, 5, 5], why: 'Only the 2 is lighter than the first 5, since the other two fives weigh the same. Three are lighter than 6, and all five are lighter than 12 and 14.' },
    { in: { first: [7, 9], second: [3, 7, 8] }, out: [0, 0, 1], why: 'Nothing is lighter than 3, and 7 is not lighter than 7.' },
  ],
  hidden: [
    { name: 'One on each farm', in: { first: [4], second: [4] }, breaks: 'Counting a pumpkin of the same weight.', catches: ['Counts equal ones too'] },
    { name: 'Several become lighter at once', in: { first: [1, 2, 3, 4, 9], second: [5, 5] }, breaks: 'Moving on by one pumpkin only for each of the second farm. Four are lighter than the first 5 at once.', catches: ['Moves one step for each'] },
    { name: 'The first farm runs out', in: { first: [1, 2], second: [3, 4, 5] }, breaks: 'Stopping when one of the rows is through. The rest of the second farm still needs its answers, 2 each.', catches: ['Leaves zeros for the rest'] },
    { name: 'Nobody is lighter', in: { first: [6, 7, 8], second: [1, 2, 6] }, breaks: 'Expecting at least one lighter pumpkin. Three times the answer is 0.' },
    { name: 'The same weight again and again', in: { first: [2, 3], second: [4, 4, 4] }, breaks: 'Counting only what has come in since the last pumpkin. All three have the same two before them.', catches: ['Counts only the new ones'] },
    { name: 'Many lighter ones at home', in: { first: [5], second: [1, 2, 3, 6] }, breaks: 'Counting the lighter ones of both farms. Only the first farm matters, so the last answer is 1.', catches: ['Counts both farms'] },
    { name: 'The heaviest allowed', in: { first: [999999, 1000000, 1000000], second: [1000000] }, breaks: 'A pumpkin of a million grams that is counted as lighter than another one of a million grams.', catches: ['Counts equal ones too'] },
    { name: 'Largest size, in turn', size: 200000, make: (r, n) => ({ first: range(0, n).map((i) => 2 * i + 1), second: range(0, n).map((i) => 2 * i + 2) }), want: ({ second }) => second.map((_, k) => k + 1), breaks: 'Counting from the front for each pumpkin. The weights lie between each other like the teeth of a zip.', catches: ['count-from-the-front', 'Counts both farms'] },
    { name: 'Largest size, all lighter', size: 200000, make: (r, n) => ({ first: range(0, n).map(() => 1), second: range(0, n).map(() => 1000000) }), want: ({ first, second }) => second.map(() => first.length), breaks: 'Counting from the front for each pumpkin. All 200,000 are lighter than each of them, which makes 40 billion looks.', catches: ['count-from-the-front', 'Moves one step for each', 'Leaves zeros for the rest', 'Counts only the new ones'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Counting from the front for each pumpkin. On average half of the first farm is looked at.', catches: ['count-from-the-front', 'Counts equal ones too'] },
  ],
  random(r, size) {
    const far = size ? 1000000 : r.pick([5, 12])
    return { first: byWeight(r.list(size ?? r.int(1, 8), () => r.int(1, far))), second: byWeight(r.list(size ?? r.int(1, 8), () => r.int(1, far))) }
  },
  worst: (n) => ({ first: range(0, n).map((i) => i + 1), second: range(0, n).map(() => n + 1) }),
  approaches: [{ code: { js: `
function lighterOnes(first, second) {
  const answers = [];                                 //@ begin
  let i = 0;                                          //@ begin
  for (const weight of second) {                      //@ next
    while (i < first.length && first[i] < weight) {
      i++;                                            //@ move
    }
    answers.push(i);                                  //@ note
  }
  return answers;                                     //@ end
}
` } }],
}
