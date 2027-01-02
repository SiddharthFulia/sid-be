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
  hidden: [
    { name: 'One note each, equal', in: { first: 'c', second: 'c' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'One note each, different', in: { first: 'c', second: 'd' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Another note in between', in: { first: 'cdfdc', second: 'cdgdc' }, breaks: 'Code that allows other notes in between.', catches: ['Allows other notes in between', 'Takes the last one of several equally long parts'] },
    { name: 'One tune inside the other', in: { first: 'ace', second: 'gbacefd' }, breaks: 'Code that compares only notes at the same place.', catches: ['Compares only notes at the same place'] },
    { name: 'End of one, beginning of the other', in: { first: 'gabcd', second: 'bcdef' }, breaks: 'Code that compares only notes at the same place.', catches: ['Compares only notes at the same place'] },
    { name: 'One note again and again', in: { first: 'aaaa', second: 'aaaaaa' }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Two parts of the same length', in: { first: 'cdagfe', second: 'gfecda' }, breaks: 'Code that takes the last one of several equally long parts.', catches: ['Takes the last one of several equally long parts', 'Compares only notes at the same place'] },
    { name: 'The first try stops too early', in: { first: 'cde', second: 'cdcde' }, breaks: 'Code that looks for each note only at its first place in the second tune.', catches: ['Looks for each note only at its first place in the second tune', 'Compares only notes at the same place'] },
    { name: 'A second place further back', in: { first: 'bag', second: 'babag' }, breaks: 'Code that looks for each note only at its first place in the second tune, or that compares only notes at the same place.', catches: ['Looks for each note only at its first place in the second tune', 'Compares only notes at the same place'] },
    { name: 'Backwards', in: { first: 'abcd', second: 'dcba' }, breaks: 'Code that takes the last one of several equally long parts, or that compares only notes at the same place.', catches: ['Takes the last one of several equally long parts', 'Compares only notes at the same place'] },
    { name: 'Random, size 1,000', size: 1000, make: 'random', breaks: 'Code that allows other notes in between, or that looks for each note only at its first place in the second tune.', catches: ['Allows other notes in between', 'Looks for each note only at its first place in the second tune', 'Takes the last one of several equally long parts', 'Compares only notes at the same place'] },
    { name: 'Hardest, size 1,000', size: 1000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Walk on from every pair of places” runs out of time here in Python.', catches: ['walk-on-from-every-pair: python'], near: ['walk-on-from-every-pair: js, java'] },
  ],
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
