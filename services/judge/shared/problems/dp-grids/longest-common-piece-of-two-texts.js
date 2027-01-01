// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'sharedTune',
    takes: {
      first: { type: 'string', label: 'First tune', least: 1, upTo: 1000, most: 8, letters: 'a-g', lettersSay: 'only the notes a to g' },
      second: { type: 'string', label: 'Second tune', least: 1, upTo: 1000, most: 8, letters: 'a-g', lettersSay: 'only the notes a to g' },
    },
    gives: 'string',
  },
  examples: [
    { in: { first: 'edcga', second: 'dcgeda' }, out: 'dcg', why: '“dcg” stands in the middle of the first tune and at the beginning of the second one. The a follows in both, but in the second one there are two notes in between.' },
    { in: { first: 'fgagf', second: 'gfg' }, out: 'fg', why: '“fg” and “gf” have the same length. In the first tune “fg” begins earlier, so it is the answer.' },
    { in: { first: 'cde', second: 'gab' }, out: '', why: 'No note of one tune occurs in the other.' },
  ],
  cases: [
    { name: 'One note each, equal', in: { first: 'c', second: 'c' } },
    { name: 'One note each, different', in: { first: 'c', second: 'd' } },
    { name: 'Another note in between', in: { first: 'cdfdc', second: 'cdgdc' } },
    { name: 'One tune inside the other', in: { first: 'ace', second: 'gbacefd' } },
    { name: 'End of one, beginning of the other', in: { first: 'gabcd', second: 'bcdef' } },
    { name: 'One note again and again', in: { first: 'aaaa', second: 'aaaaaa' } },
    { name: 'Two parts of the same length', in: { first: 'cdagfe', second: 'gfecda' } },
    { name: 'The first try stops too early', in: { first: 'cde', second: 'cdcde' } },
    { name: 'A second place further back', in: { first: 'bag', second: 'babag' } },
    { name: 'Backwards', in: { first: 'abcd', second: 'dcba' } },
  ],
  large: [200, 1000],
  random: (r, n) => {
    const size = () => (n ? n - r.int(0, 5) : r.int(1, 8)), pool = n ? 'cdefgab' : r.pick(['cd', 'ceg', 'cdega'])
    return { first: r.word(size(), pool), second: r.word(size(), pool) }
  },
  worst: (n) => ({ first: `${'c'.repeat(n - 1)}d`, second: `${'c'.repeat(n - 1)}e` }),
  approaches: [{ code: { js: `
function sharedTune(first, second) {
  const n = first.length, m = second.length;
  let size = 0, end = 0;                         //@ begin
  for (let shift = 1 - n; shift < m; shift++) {
    let run = 0;
    for (let i = Math.max(0, -shift); i < Math.min(n, m - shift); i++) {
      if (first[i] !== second[i + shift]) {
        run = 0;                                 //@ differ
        continue;
      }
      run++;                                     //@ equal
      if (run > size || (run === size && i + 1 < end)) {
        size = run;                              //@ best
        end = i + 1;
      }
    }
  }
  return first.slice(end - size, end);           //@ end
}
` } }],
}
