// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
function least(n) { let q = 0; while (BigInt(n) * BigInt(q + 1) + BigInt(n % 2 ? q - 1 : 0) > 2n ** BigInt(q)) q++; return q }
export default {
  level: 'very hard',
  sections: ['binary-search', 'numbers'],
  call: {
    name: 'questionsNeeded',
    takes: { drawers: { type: 'long[]', label: 'Numbers of drawers', min: 1, max: 1000000000000000, least: 1, upTo: 1000, most: 5 } },
    gives: 'int[]',
  },
  examples: [
    { in: { drawers: [5, 12] }, out: [6, 7], why: '5 questions are too few for 5 drawers. After the first answer 3 drawers may fit and 2 not. Each of the 3 makes 5 cases, as none or one of 4 answers can still be false. So there are 3 · 5 + 2 = 17 cases, but 4 answers have only 16 patterns.' },
    { in: { drawers: [1, 2, 3] }, out: [0, 3, 5], why: 'With 2 drawers you ask three times for the first one and believe the majority. Two questions are not enough: if the answers differ, you know nothing.' },
    { in: { drawers: [28, 29] }, out: [8, 9], why: 'If all answers were true, 5 questions would do for both. Now 28 drawers make 28 · 9 = 252 cases, which fit into the 256 patterns of 8 answers. One drawer more makes 261, and that is too many.' },
  ],
  hidden: [
    { name: 'A single drawer', in: { drawers: [1] }, breaks: 'Asking at least once. There is nothing to find out, so the answer is 0.', catches: ['Asks every question twice'] },
    { name: 'Two drawers', in: { drawers: [2] }, breaks: 'Calling 2 questions enough. If one answer says yes and the other one no, nobody knows which was false.', catches: ['Adds three questions every time', 'Adds the extra for even numbers too'] },
    { name: 'Odd numbers at the border', in: { drawers: [3, 9, 51] }, breaks: 'Stopping when all cases fit. 9 drawers make 63 cases for 64 patterns, but the first question leaves up to 34 cases for 32 patterns.', catches: ['Forgets that odd numbers split unevenly'] },
    { name: 'Even numbers at the border', in: { drawers: [28, 2] }, breaks: 'Asking one question too many. 28 drawers make 252 cases for 256 patterns, and the first question splits them into two equal halves.', catches: ['Adds the extra for even numbers too'] },
    { name: 'A little more than a power of two', in: { drawers: [17, 33] }, breaks: 'Filling up with empty drawers to the next power of two. For 32 drawers 9 questions are needed, for 17 only 8.', catches: ['Rounds up to a power of two', 'Asks every question three times'] },
    { name: 'The same number again', in: { drawers: [6, 1, 6, 6] }, breaks: 'Returning each different number only once. The list of answers is as long as the list of drawers.', catches: ['Asks every question twice'] },
    { name: 'All numbers up to thirty', in: { drawers: upTo(30).map((i) => i + 1) }, breaks: 'A rule that was guessed from a few numbers. Here every small case is asked for at the same time.', catches: ['Forgets that odd numbers split unevenly', 'Adds the extra for even numbers too', 'Rounds up to a power of two', 'Adds three questions every time'] },
    { name: 'A thousand numbers by chance', size: 1000, make: 'random', breaks: 'Trying all ways to split the drawers into two parts. With more than a hundred drawers that takes longer than anybody waits.', catches: ['try-every-question', 'Counts in 32 bits', 'Asks every question three times', 'Asks every question twice', 'Rounds up to a power of two'] },
    { name: 'A thousand numbers at the borders', size: 1000, make: 'worst', breaks: 'Rounding. Each of these numbers lies next to the last one that a number of questions is enough for, so a single drawer decides.', catches: ['try-every-question', 'Counts in 32 bits', 'Adds the extra for even numbers too', 'Forgets that odd numbers split unevenly'] },
    { name: 'A large odd number at its border', size: 327534518354217, make: (r, n) => ({ drawers: [n, n + 1, Math.max(1, n - 1)] }), breaks: 'Stopping when all cases fit. For this odd number 54 questions would just do by that, but 55 are needed, and for one drawer less 54.', catches: ['try-every-question', 'Forgets that odd numbers split unevenly', 'Counts in 32 bits'] },
    { name: 'Most drawers', size: 1000000000000000, make: (r, n) => ({ drawers: [n, Math.max(1, n - 1)] }), breaks: 'Counting in 32 bits. A million billion drawers times 57 is a number with 17 digits.', catches: ['try-every-question', 'Counts in 32 bits'] },
  ],
  random: (r, n) => ({ drawers: n ? r.list(Math.min(1000, n), () => r.int(1, n < 1000 ? 40 : r.pick([1000000, 1000000000000, 1000000000000000]))) : r.list(r.int(1, 4), () => r.int(1, 30)) }),
  worst: (n) => ({ drawers: upTo(Math.min(1000, n)).map((i) => { const all = n < 1000 ? 7 : 54, q = 2 + (i % all); return Math.max(1, Number(2n ** BigInt(q) / BigInt(q + 1)) + (Math.floor(i / all) % 5) - 2) }) }),
  approaches: [{ code: { js: `
function questionsNeeded(drawers) {
  const out = [];
  for (const number of drawers) {
    const n = BigInt(number);   // the products pass 2 to the power of 53
    let q = 0n;
    while (n * (q + 1n) + (q - 1n) * (n % 2n) > 2n ** q) {   //@ weigh
      q++;                                           //@ more
    }
    out.push(Number(q));                             //@ enough
  }
  return out;                                        //@ end
}
` } }],
}
