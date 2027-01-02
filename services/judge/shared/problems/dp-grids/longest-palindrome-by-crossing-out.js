// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  sections: ['strings'],
  call: {
    name: 'longestMirror',
    takes: { string: { type: 'string', label: 'Beads on the string', least: 1, upTo: 1000, most: 7, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int',
  },
  examples: [
    { in: { string: 'kettle' }, out: 4, why: 'Take off the k and the l. “ette” is left, and it reads the same from both ends.' },
    { in: { string: 'garage' }, out: 5, why: 'Only the last bead goes. “garag” has the r in the middle.' },
    { in: { string: 'plum' }, out: 1, why: 'All letters are different, so no two of them can face each other. One bead stays.' },
  ],
  hidden: [
    { name: 'One bead', in: { string: 'a' }, breaks: 'Code that counts the bead in the middle twice.', catches: ['Counts the bead in the middle twice'] },
    { name: 'Two equal beads', in: { string: 'oo' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Two different beads', in: { string: 'up' }, breaks: 'Code that counts the bead in the middle twice.', catches: ['Counts the bead in the middle twice'] },
    { name: 'It reads the same already', in: { string: 'stats' }, breaks: 'Code that counts the bead in the middle twice.', catches: ['Counts the bead in the middle twice'] },
    { name: 'One letter many times', in: { string: 'aaaaaa' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The pattern stands at the front', in: { string: 'abbaxy' }, breaks: 'Code that counts pairs of equal letters, wherever they stand.', catches: ['Counts pairs of equal letters, wherever they stand'] },
    { name: 'The pattern stands at the end', in: { string: 'xyabba' }, breaks: 'Code that always takes off the bead on the right when the ends differ.', catches: ['Counts pairs of equal letters, wherever they stand', 'If the ends differ, always takes off the bead on the right'] },
    { name: 'The outer pair is a trap', in: { string: 'abccbdba' }, breaks: 'Code that looks for the longest piece without gaps.', catches: ['Looks for the longest piece without gaps', 'Counts pairs of equal letters, wherever they stand'] },
    { name: 'Long gaps between the pairs', in: { string: 'axxbyycyzbzwa' }, breaks: 'Code that always takes off the bead on the right when the ends differ.', catches: ['Looks for the longest piece without gaps', 'Counts pairs of equal letters, wherever they stand', 'If the ends differ, always takes off the bead on the right', 'Counts the bead in the middle twice'] },
    { name: 'The same row twice', in: { string: 'abcabcabc' }, breaks: 'Code that looks for the longest piece without gaps.', catches: ['Looks for the longest piece without gaps', 'Counts pairs of equal letters, wherever they stand', 'Counts the bead in the middle twice'] },
    { name: 'Random, size 1,000', size: 1000, make: 'random', breaks: 'Ways that are right but too slow. “Compare the two ends and try both sides” runs out of time here.', catches: ['take-off-at-the-ends', 'Looks for the longest piece without gaps', 'Counts pairs of equal letters, wherever they stand', 'If the ends differ, always takes off the bead on the right', 'Counts the bead in the middle twice'] },
    { name: 'Hardest, size 1,000', size: 1000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Compare the two ends and try both sides” runs out of time here.', catches: ['take-off-at-the-ends', 'Looks for the longest piece without gaps', 'Counts pairs of equal letters, wherever they stand', 'Counts the bead in the middle twice'] },
  ],
  random: (r, n) => ({ string: n ? r.word(n - r.int(0, 3), 'abcdefgh') : r.word(r.int(1, 7), r.pick(['ab', 'abc', 'abcde'])) }),
  worst: (n) => ({ string: upTo(n).map((i) => 'abcdefghijklmnopqrstuvwxyz'[i % 26]).join('') }),
  approaches: [{ code: { js: `
function longestMirror(string) {
  const turned = [...string].reverse();
  let above = new Array(string.length + 1).fill(0);  //@ begin
  for (const bead of string) {
    const row = [0];
    for (let j = 1; j <= turned.length; j++) {
      if (bead === turned[j - 1]) {
        row.push(above[j - 1] + 1);                  //@ equal
      } else {
        row.push(Math.max(above[j], row[j - 1]));    //@ differ
      }
    }
    above = row;
  }
  return above[string.length];                       //@ end
}
` } }],
}
