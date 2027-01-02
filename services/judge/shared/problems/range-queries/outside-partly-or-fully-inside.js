// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'judgeBlocks',
    takes: {
      first: { type: 'int', label: 'First day asked for', min: 0, max: 1000000000 },
      last: { type: 'int', label: 'Last day asked for', min: 0, max: 1000000000, most: 16 },
      blocks: { type: 'int[][]', label: 'Blocks (first day, last day)', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 8 },
    },
    gives: 'string[]',
    valid({ first, last, blocks }) {
      if (first > last) return 'The question ends before it begins.'
      for (const block of blocks) {
        if (block.length !== 2) return 'A block has two numbers, its first and its last day.'
        if (block[0] > block[1]) return `The block ${block.join(' to ')} ends before it begins.`
      }
      return undefined
    },
  },
  examples: [
    { in: { first: 4, last: 9, blocks: [[0, 11], [0, 5], [6, 8], [9, 9], [3, 3], [9, 11]] }, out: ['partly', 'partly', 'inside', 'inside', 'outside', 'partly'], why: 'The first block reaches beyond the question on both sides. 0 to 5 shares days 4 and 5 with it, 9 to 11 only day 9. Day 3 ends just before the question begins.' },
    { in: { first: 7, last: 7, blocks: [[6, 7], [7, 7], [8, 10]] }, out: ['partly', 'inside', 'outside'], why: 'Only one day is asked for. The block 6 to 7 has it, but day 6 as well.' },
    { in: { first: 2, last: 9, blocks: [[2, 9], [1, 9], [2, 10], [3, 8]] }, out: ['inside', 'partly', 'partly', 'inside'], why: 'The first block is the question itself. One more day on either side is enough to make it `partly`.' },
  ],
  hidden: [
    { name: 'One day, one block', in: { first: 3, last: 3, blocks: [[3, 3]] }, breaks: 'Working out the length without the + 1. From day 3 to day 3 that gives 0, and the block seems to lie outside.', catches: ['Forgets that both ends count'] },
    { name: 'A block around everything', in: { first: 40, last: 60, blocks: [[0, 100]] }, breaks: 'Looking only at the two ends of the block. Neither day 0 nor day 100 is asked for, but all days of the question lie in it.', catches: ['Looks only at the ends of the block', 'Asks it the wrong way round'] },
    { name: 'Right beside each other', in: { first: 10, last: 19, blocks: [[0, 9], [20, 29]] }, breaks: 'Taking neighbours for an overlap. Day 9 and day 10 are two different days, so both blocks are outside.' },
    { name: 'One day in common', in: { first: 10, last: 19, blocks: [[0, 10], [19, 30]] }, breaks: 'Writing “smaller or equal” in the test for outside. Each block shares one day with the question.', catches: ['Takes a common end for outside', 'Forgets that both ends count'] },
    { name: 'Flush with the ends', in: { first: 6, last: 11, blocks: [[6, 11], [6, 8], [9, 11]] }, breaks: 'Asking for a block that begins later and ends earlier than the question. These three lie flush with an end and are still inside.', catches: ['Wants room on both sides'] },
    { name: 'One day too many', in: { first: 6, last: 11, blocks: [[5, 11], [6, 12], [5, 12]] }, breaks: 'Testing whether the question lies in the block. It does each time, but then the total of the block has a day too many.', catches: ['Asks it the wrong way round'] },
    { name: 'The days at the edge', in: { first: 0, last: 0, blocks: [[0, 0], [0, 1], [1, 1], [0, 30]] }, breaks: 'Code that treats day 0 as “nothing”. It is a day like all others, and here it is the only one that is asked for.', catches: ['Takes a common end for outside', 'Wants room on both sides'] },
    { name: 'The very last day', in: { first: 1000000000, last: 1000000000, blocks: [[999999990, 1000000000], [1000000000, 1000000000], [999999990, 999999999]] }, breaks: 'Calling a day outside because it is an end of the block and an end of the question at once. There is no later day to compare it with.', catches: ['Takes a common end for outside', 'Forgets that both ends count'] },
    { name: 'Largest size, very long blocks', size: 100000, make: (r, n) => ({ first: 1000, last: 999999000, blocks: Array.from({ length: n }, (_, i) => [i % 2000, 1000000000 - ((i * 7) % 2000)]) }), breaks: 'Going through the days of a block. 100,000 blocks of nearly a billion days each are 100 trillion steps.', catches: ['day-by-day', 'Asks it the wrong way round'] },
    { name: 'Largest size, single days', size: 100000, make: (r, n) => ({ first: n >> 2, last: 3 * (n >> 2), blocks: Array.from({ length: n }, (_, i) => [i, i]) }), breaks: 'A single day at the very end of the question. Of 100,000 blocks only two show that mistake.', catches: ['Takes a common end for outside', 'Wants room on both sides'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Any case that was forgotten. Blocks lie before, behind, inside, around and across both ends of the question.', catches: ['day-by-day', 'Looks only at the ends of the block'] },
  ],
  random: (r, n = 0) => {
    const top = n ? 1000000000 : 12, pair = () => [r.int(0, top), r.int(0, top)].sort((x, y) => x - y), [first, last] = pair()
    return { first, last, blocks: r.list(n || r.int(1, 6), pair) }
  },
  worst: (n) => ({ first: 10, last: 2 * n, blocks: Array.from({ length: n }, (_, i) => [i, i + 20]) }),
  approaches: [{ code: { js: `
function judgeBlocks(first, last, blocks) {
  const words = [];                                             //@ begin
  for (const [a, b] of blocks) {
    if (b < first || last < a) words.push('outside');           //@ miss
    else if (first <= a && b <= last) words.push('inside');     //@ fits
    else words.push('partly');                                  //@ rest
  }
  return words;                                                 //@ end
}
` } }],
}
