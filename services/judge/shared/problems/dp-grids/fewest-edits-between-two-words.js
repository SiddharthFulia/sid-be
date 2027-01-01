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
  cases: [
    { name: 'Both empty', in: { word: '', goal: '' } },
    { name: 'The goal is empty', in: { word: 'moon', goal: '' } },
    { name: 'Nothing to do', in: { word: 'lamp', goal: 'lamp' } },
    { name: 'No letter in common', in: { word: 'big', goal: 'lamp' } },
    { name: 'One letter in front', in: { word: 'late', goal: 'plate' } },
    { name: 'Two neighbours swapped', in: { word: 'form', goal: 'from' } },
    { name: 'One of two equal letters is missing', in: { word: 'baloon', goal: 'balloon' } },
    { name: 'Only letters to take away', in: { word: 'stream', goal: 'tea' } },
    { name: 'Exchange two, keep the rest', in: { word: 'carpet', goal: 'corner' } },
  ],
  large: [200, 1000],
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
