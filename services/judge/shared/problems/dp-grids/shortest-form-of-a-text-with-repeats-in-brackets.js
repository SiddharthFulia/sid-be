// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const writeOut = (label, most) => {
  let text = label
  for (;;) {
    const hit = /([1-9][0-9]*)\[([a-z]+)\]/.exec(text)
    if (!hit) return text
    if (+hit[1] < 2 || hit[1] * hit[2].length > most) return null
    text = text.slice(0, hit.index) + hit[2].repeat(+hit[1]) + text.slice(hit.index + hit[0].length)
  }
}
const withRepeats = (r, n, kinds) => {
  if (n < 2 || r.chance(0.25)) return r.word(n, kinds)
  const times = r.int(2, Math.min(n, 11)), piece = withRepeats(r, r.int(1, Math.floor(n / times)), kinds)
  return piece.repeat(times) + withRepeats(r, n - times * piece.length, kinds)
}
export default {
  level: 'hard',
  sections: ['strings'],
  call: {
    name: 'shortestLabel',
    takes: { row: { type: 'string', label: 'The row of flowers', least: 1, upTo: 200, most: 12, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'string',
  },
  same: (got, want, { row }) => typeof got === 'string' && got.length === want.length && writeOut(got, row.length) === row,
  examples: [
    { in: { row: 'tlrlrlr' }, out: 't3[lr]', why: 'The tulip stands alone, and lr comes three times. That makes 6 signs for 7 flowers.' },
    { in: { row: 'cccccjcccccj' }, out: '2[5[c]j]', why: 'cccccj comes twice, and inside of it there are five c. With only one of both repeats the label has at least 9 signs.' },
    { in: { row: 'lolo' }, out: 'lolo', why: '2[lo] has 5 signs, one more than the row itself. So the label has no brackets at all.' },
  ],
  hidden: [
    { name: 'A single flower', in: { row: 't' }, breaks: 'Looking for a cut where there is none. One flower is its own label.' },
    { name: 'Too short for brackets', in: { row: 'lll' }, breaks: 'Folding every repeat. 3[l] has 4 signs and the row only 3.', catches: ['Folds whenever it can'] },
    { name: 'More than nine times', in: { row: 'ccccccccccc' }, breaks: 'A number with a single digit. 11[c] has 5 signs, and no label with two numbers is shorter.', catches: ['Folds only into two halves'] },
    { name: 'One flower over', in: { row: 'lrolrolrol' }, breaks: 'Folding three times lro and losing the last lily. The length of the piece has to divide the length of the stretch.', catches: ['Loses the rest behind the repeats'] },
    { name: 'Two repeats in a row', in: { row: 'llllllrrrrr' }, breaks: 'Looking only at the row as a whole. It is no repeat, but both of its parts are.', catches: ['Folds only the whole row'] },
    { name: 'Two alike', in: { row: 'oo' }, breaks: 'Taking the brackets as soon as something comes twice. 2[o] has 4 signs, twice as many as the row.', catches: ['Folds whenever it can'] },
    { name: 'A repeat in the piece', in: { row: 'tccccctccccc' }, breaks: 'Writing the piece between the brackets as it stands. 2[tccccc] has 9 signs, one more than needed.', catches: ['Leaves the piece as it is'] },
    { name: 'The first repeat is a trap', in: { row: 'llrllrllr' }, breaks: 'Folding the first repeat that comes along. It is ll, and then the three times llr are torn apart.', catches: ['Takes the first repeat it meets', 'Folds only into two halves'] },
    { name: 'Eleven flowers by chance', size: 11, make: (r, n) => ({ row: withRepeats(r, n, 'lrt') }), breaks: 'Any shortcut. In a short row with many repeats the possible brackets overlap.' },
    { name: 'Largest size, by chance', size: 200, make: 'random', breaks: 'Working out the same stretches again and again.', catches: ['every-cut-anew'] },
    { name: 'Largest size, all alike', size: 200, make: (r, n) => ({ row: 'o'.repeat(n) }), want: ({ row }) => `${row.length}[o]`, breaks: 'Two brackets inside each other, like 2[100[o]]. One number is enough.', catches: ['every-cut-anew', 'Folds only into two halves'] },
    { name: 'Largest size, hardly any repeats', size: 200, make: (r, n) => ({ row: r.word(n, 'abcdefghijklmnopqrstuvwxyz') }), breaks: 'Brackets that bring nothing. In this row neighbours are almost never the same.', catches: ['every-cut-anew'] },
    { name: 'Repeats inside each other, three times', size: 200, make: (r, n) => ({ row: `${`${'l'.repeat(9)}r`.repeat(4)}t`.repeat(n).slice(0, n) }), breaks: 'Shortening only from outside or only from inside. Here 9 lilies stand in a piece that comes 4 times in a piece that comes again.', catches: ['every-cut-anew', 'Folds only the whole row', 'Leaves the piece as it is', 'Loses the rest behind the repeats'] },
    { name: 'Repeats of many lengths', size: 200, make: (r, n) => { let [a, b] = ['l', 'lr']; while (b.length < n) [a, b] = [b, b + a]; return { row: b.slice(0, n) } }, breaks: 'Taking the nearest repeat. This row is full of pieces that come two or three times, and they all overlap.', catches: ['every-cut-anew', 'Takes the first repeat it meets'] },
  ],
  random: (r, n) => ({ row: withRepeats(r, n ?? r.int(1, 11), r.pick(['lr', 'lrt', 'lrtoc'])) }),
  worst: (n) => ({ row: 'llrt'.repeat(n).slice(0, n) }),
  approaches: [{ code: { js: `
function shortestLabel(row) {
  const n = row.length;
  const best = Array.from({ length: n + 1 }, () => new Array(n + 1).fill(''));
  for (let size = 1; size <= n; size++) {
    for (let i = 0; i + size <= n; i++) {
      const j = i + size, stretch = row.slice(i, j);       //@ stretch
      let label = stretch;                                 //@ plain
      for (let cut = i + 1; cut < j; cut++) {
        if (best[i][cut].length + best[cut][j].length < label.length) {   //@ cut
          label = best[i][cut] + best[cut][j];             //@ keep
        }
      }
      const piece = (stretch + stretch).indexOf(stretch, 1);   //@ fold
      if (piece < size) {
        const folded = \`\${size / piece}[\${best[i][i + piece]}]\`;
        if (folded.length < label.length) label = folded;   //@ wrap
      }
      best[i][j] = label;
    }
  }
  return best[0][n];                                       //@ end
}
` } }],
}
