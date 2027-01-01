// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const countsOf = (text) => { const counts = new Map(); for (const c of [...text].sort()) counts.set(c, (counts.get(c) ?? 0) + 1); return counts }
const sorted = (text) => [...text].sort().join('')
export default {
  level: 'medium',
  sections: ['greedy'],
  call: {
    name: 'threadBeads',
    takes: { word: { type: 'string', label: 'Beads', least: 1, upTo: 100000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'string',
  },
  same(got, want, { word }) {
    const can = Math.max(...countsOf(word).values()) <= Math.ceil(word.length / 2)
    if (!can) return got === ''
    if (typeof got !== 'string' || got.length !== word.length || sorted(got) !== sorted(word)) return false
    for (let i = 1; i < got.length; i++) if (got[i] === got[i - 1]) return false
    return true
  },
  examples: [
    { in: { word: 'success' }, out: 'scsusec', why: 'Three s, two c, one u and one e are all there, and no letter stands beside its own kind. Other rows are right as well.' },
    { in: { word: 'ooops' }, out: 'oposo', why: 'Three o in a row of five just fit: at both ends and in the middle.' },
    { in: { word: 'hmmmm' }, out: '', why: 'One h can keep only two m apart. With four of them two always touch.' },
  ],
  cases: [
    { name: 'One bead', in: { word: 'k' } },
    { name: 'Two equal beads', in: { word: 'ee' } },
    { name: 'Right from the start', in: { word: 'abcab' } },
    { name: 'All equal ones at the end', in: { word: 'abccc' } },
    { name: 'One too many of one colour', in: { word: 'aabbbbb' } },
    { name: 'Exactly half of one colour', in: { word: 'abbbcd' } },
    { name: 'The frequent one is in the middle', in: { word: 'mnnno' } },
    { name: 'Two colours, equally many', in: { word: 'yyyxxx' } },
    { name: 'All colours twice', in: { word: 'aabbccdd' } },
    { name: 'The whole alphabet', in: { word: 'abcdefghijklmnopqrstuvwxyzz' } },
  ],
  large: [100000],
  random(r, n = null) {
    if (n) return { word: r.word(n, r.pick(['abcdefghijklmnopqrstuvwxyz', 'aaaabcde'])) }
    return { word: r.word(r.int(1, 9), r.pick(['ab', 'aab', 'aabc', 'abc', 'abcd'])) }
  },
  worst: (n) => ({ word: 'z'.repeat(Math.ceil(n / 2)) + 'abcdefg'.repeat(n).slice(0, Math.floor(n / 2)) }),
  approaches: [{ code: { js: `
function threadBeads(word) {
  const n = word.length, counts = new Map();
  for (const letter of word) {                          //@ count
    counts.set(letter, (counts.get(letter) ?? 0) + 1);  //@ count
  }
  let most = word[0];
  for (const [letter, count] of counts) {               //@ count
    if (count > counts.get(most)) most = letter;
  }
  if (counts.get(most) > (n + 1) >> 1) return '';       //@ check no
  const row = new Array(n);
  let place = 0;
  const thread = (letter) => {
    for (let k = counts.get(letter); k > 0; k--) {
      row[place] = letter;                              //@ fill
      place += 2;                                       //@ fill
      if (place >= n) place = 1;                        //@ fill wrap
    }
  };
  thread(most);
  for (const letter of counts.keys()) if (letter !== most) thread(letter);
  return row.join('');                                  //@ end
}
` } }],
}
