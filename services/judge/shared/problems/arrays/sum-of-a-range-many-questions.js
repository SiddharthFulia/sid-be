// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['range-queries', 'design'],
  call: {
    name: 'sumRanges',
    takes: {
      nums: { type: 'int[]', label: 'Metres per stage', min: -1000, max: 1000, least: 1, upTo: 100000, most: 8 },
      questions: { type: 'int[][]', label: 'Questions', min: 0, max: 99999, least: 0, upTo: 100000, most: 6 },
    },
    gives: 'int[]',
    valid({ nums, questions }) {
      if (questions.some((q) => q.length !== 2)) return 'Questions: each needs two places, such as [1, 3].'
      const odd = questions.find(([a, b]) => a > b)
      if (odd) return `Questions: [${odd.join(', ')}] ends before it begins.`
      const far = questions.find(([, b]) => b >= nums.length)
      if (far) return `Questions: there is no place ${far[1]}. The last one is ${nums.length - 1}.`
    },
  },
  examples: [
    { in: { nums: [3, -1, 4, 2, -5, 6], questions: [[1, 3], [0, 5], [2, 2], [3, 4]] }, out: [5, 9, 4, -3], why: '−1 + 4 + 2 = 5. The whole list makes 9. From 2 to 2 there is only the 4. And 2 − 5 = −3.' },
    { in: { nums: [7, 7, 7], questions: [[0, 1], [1, 2]] }, out: [14, 14], why: 'Both ends belong to the range, so each question covers two numbers.' },
    { in: { nums: [-4], questions: [[0, 0]] }, out: [-4], why: 'One stage, and it goes down.' },
  ],
  hidden: [
    { name: 'No question', in: { nums: [1, 2, 3], questions: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'Only the first number', in: { nums: [5, 1, 1], questions: [[0, 0]] }, breaks: 'Code that has no total for ranges that begin at place 0.', catches: ['Leaves out the number at the right end', 'Takes away the number at the left end as well', 'Has no total for ranges that begin at place 0'] },
    { name: 'Only the last number', in: { nums: [1, 1, 5], questions: [[2, 2]] }, breaks: 'Code that leaves out the number at the right end.', catches: ['Leaves out the number at the right end', 'Takes away the number at the left end as well'] },
    { name: 'The same question twice', in: { nums: [2, 3, 4], questions: [[0, 1], [0, 1]] }, breaks: 'Code that takes away the number at the left end as well.', catches: ['Leaves out the number at the right end', 'Takes away the number at the left end as well', 'Has no total for ranges that begin at place 0'] },
    { name: 'The sum is 0', in: { nums: [4, -4, 0, 3], questions: [[0, 1], [2, 2], [0, 2]] }, breaks: 'Code that has no total for ranges that begin at place 0, or that leaves out the number at the right end.', catches: ['Leaves out the number at the right end', 'Takes away the number at the left end as well', 'Has no total for ranges that begin at place 0'] },
    { name: 'All ranges of three numbers', in: { nums: [1, 10, 100], questions: [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2], [2, 2]] }, breaks: 'Code that takes away the number at the left end as well, or that has no total for ranges that begin at place 0.', catches: ['Leaves out the number at the right end', 'Takes away the number at the left end as well', 'Has no total for ranges that begin at place 0'] },
    { name: 'Largest numbers', in: { nums: [1000, 1000, -1000, -1000], questions: [[0, 1], [2, 3], [1, 2]] }, breaks: 'Code that leaves out the number at the right end, or that takes away the number at the left end as well.', catches: ['Leaves out the number at the right end', 'Takes away the number at the left end as well', 'Has no total for ranges that begin at place 0'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Add up again for each question” runs out of time here in Python.', catches: ['add-each-time: python', 'Leaves out the number at the right end', 'Takes away the number at the left end as well', 'Has no total for ranges that begin at place 0'], near: ['add-each-time: js, java, cpp'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Add up again for each question” runs out of time here in some languages.', catches: ['add-each-time: js, python', 'Leaves out the number at the right end', 'Takes away the number at the left end as well', 'Has no total for ranges that begin at place 0'], near: ['add-each-time: java, cpp'] },
  ],
  random(r, n = r.int(1, 8)) {
    const big = n > 8, nums = r.ints(n, big ? -1000 : -9, big ? 1000 : 9)
    return { nums, questions: r.list(big ? n : r.int(1, 5), () => { const a = r.int(0, n - 1); return [a, r.int(a, n - 1)] }) }
  },
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => (i % 3 ? 7 : -5)), questions: Array.from({ length: n }, (_, i) => [i, n - 1]) }),
  approaches: [{ code: { js: `
function sumRanges(nums, questions) {
  const totals = [0];                                 //@ begin
  for (const number of nums) {
    totals.push(totals[totals.length - 1] + number);  //@ build
  }
  const answer = [];
  for (const [from, to] of questions) {
    answer.push(totals[to + 1] - totals[from]);       //@ ask
  }
  return answer;                                      //@ end
}
` } }],
}
