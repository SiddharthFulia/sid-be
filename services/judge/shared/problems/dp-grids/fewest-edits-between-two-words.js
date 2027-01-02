// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'hard',
  sections: ['strings'],
  call: {
    name: 'fewestEdits',
    takes: {
      word: { type: 'string', label: 'Word', least: 0, upTo: 1000, most: 7, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      goal: { type: 'string', label: 'Goal', least: 0, upTo: 1000, most: 7, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'int',
  },
  examples: [
    { in: { word: 'cloth', goal: 'lotus' }, out: 3, why: 'Take the c away, exchange the h for a u, and put an s at the end.' },
    { in: { word: 'bread', goal: 'beard' }, out: 2, why: 'Take the r away and put it in again before the d. Moving a letter is not one move.' },
    { in: { word: '', goal: 'sun' }, out: 3, why: 'The door is empty, so three letters have to be put in.' },
  ],
  hidden: [
    { name: 'Both empty', in: { word: '', goal: '' }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'The goal is empty', in: { word: 'moon', goal: '' }, breaks: 'Code that begins the first row and the first column with 0.', catches: ['Begins the first row and the first column with 0'] },
    { name: 'Nothing to do', in: { word: 'lamp', goal: 'lamp' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'No letter in common', in: { word: 'big', goal: 'lamp' }, breaks: 'Code that only deletes and inserts.', catches: ['Only deletes and inserts', 'Begins the first row and the first column with 0'] },
    { name: 'One letter in front', in: { word: 'late', goal: 'plate' }, breaks: 'Code that compares place by place and adds the difference in length.', catches: ['Compares place by place and adds the difference in length', 'Begins the first row and the first column with 0'] },
    { name: 'Two neighbours swapped', in: { word: 'form', goal: 'from' }, breaks: 'Code that subtracts the longest common subsequence from the longer length.', catches: ['Subtracts the longest common subsequence from the longer length'] },
    { name: 'One of two equal letters is missing', in: { word: 'baloon', goal: 'balloon' }, breaks: 'Code that compares place by place and adds the difference in length.', catches: ['Compares place by place and adds the difference in length'] },
    { name: 'Only letters to take away', in: { word: 'stream', goal: 'tea' }, breaks: 'Code that begins the first row and the first column with 0, or that compares place by place and adds the difference in length.', catches: ['Compares place by place and adds the difference in length', 'Begins the first row and the first column with 0'] },
    { name: 'Exchange two, keep the rest', in: { word: 'carpet', goal: 'corner' }, breaks: 'Code that only deletes and inserts.', catches: ['Only deletes and inserts'] },
    { name: 'Random, size 1,000', size: 1000, make: 'random', breaks: 'Ways that are right but too slow. “Try all three moves at the end” runs out of time here.', catches: ['try-all-three-moves', 'Compares place by place and adds the difference in length', 'Only deletes and inserts', 'Subtracts the longest common subsequence from the longer length'] },
    { name: 'Hardest, size 1,000', size: 1000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try all three moves at the end” runs out of time here.', catches: ['try-all-three-moves', 'Compares place by place and adds the difference in length', 'Only deletes and inserts', 'Subtracts the longest common subsequence from the longer length', 'Begins the first row and the first column with 0'] },
  ],
  random: (r, n) => {
    if (!n) { const pool = r.pick(['ab', 'abc', 'abcde']); return { word: r.word(r.int(0, 7), pool), goal: r.word(r.int(0, 7), pool) } }
    const word = r.word(n, 'abcdefgh'), goal = [...word].map((x) => { const k = r.int(0, 9); return k < 1 ? '' : k < 3 ? r.word(1, 'abcdefgh') : k < 4 ? x + r.word(1, 'abcdefgh') : x }).join('')
    return { word, goal: goal.slice(0, 1000) }
  },
  worst: (n) => ({ word: upTo(n).map((i) => 'abcd'[i % 4]).join(''), goal: upTo(n).map((i) => 'dcbae'[i % 5]).join('') }),
  approaches: [{ code: { js: `
function fewestEdits(word, goal) {
  const row = Array.from({ length: goal.length + 1 }, (_, j) => j);   //@ begin
  for (let i = 1; i <= word.length; i++) {
    let diagonal = row[0];                               //@ letter
    row[0] = i;                                          //@ letter
    for (let j = 1; j <= goal.length; j++) {
      const above = row[j];
      if (word[i - 1] === goal[j - 1]) {
        row[j] = diagonal;                               //@ same
      } else {
        row[j] = 1 + Math.min(diagonal, above, row[j - 1]);   //@ best
      }
      diagonal = above;                                  //@ aside
    }
  }
  return row[goal.length];                               //@ end
}
` } }],
}
