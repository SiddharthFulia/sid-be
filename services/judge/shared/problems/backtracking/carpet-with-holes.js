// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const rounds_ = (n) => (n === 1 ? '1 round' : `${n} rounds`)
const wool = (carpet, rows) => rows.flatMap((r) => [...(carpet[r] ?? '')].flatMap((x, c) => (x === '#' ? [[r, c]] : [])))
function drawn(r, k, wool) {
  const rows = upTo(k).map(() => upTo(k).map(() => (r.chance(wool) ? '#' : '.')))
  rows[r.int(0, k - 1)][r.int(0, k - 1)] = '#'
  return rows.map((row) => row.join(''))
}
export default {
  level: 'easy',
  sections: ['matrices', 'strings'],
  call: {
    name: 'weave',
    takes: {
      pattern: { type: 'string[]', label: 'Rows of the pattern', least: 2, upTo: 5, most: 3 },
      rounds: { type: 'int', label: 'Rounds', min: 0, max: 9, most: 3 },
    },
    gives: 'string[]',
    valid({ pattern, rounds }) {
      const k = pattern.length
      if (pattern.some((row) => row.length !== k)) return `Rows of the pattern: it has to be a square, so each row needs ${k} letters.`
      if (pattern.some((row) => /[^#.]/.test(row))) return 'Rows of the pattern: only # for wool and . for a hole.'
      if (k ** rounds > 729) return `After ${rounds_(rounds)} this carpet would have ${(k ** rounds).toLocaleString('en-US')} rows. 729 are allowed.`
    },
  },
  examples: [
    {
      in: { pattern: ['##.', '#.#', '###'], rounds: 2 },
      out: ['##.##....', '#.##.#...', '######...', '##....##.', '#.#...#.#', '###...###', '##.##.##.', '#.##.##.#', '#########'],
      why: 'After one round the carpet is the pattern itself. In the second round its 7 fields with wool become 7 small patterns, and its 2 holes become holes of 3 by 3.',
    },
    { in: { pattern: ['##', '.#'], rounds: 2 }, out: ['####', '.#.#', '..##', '...#'], why: 'The side doubles two times, from 1 to 4. The quarter at the bottom left is one large hole.' },
    { in: { pattern: ['.#', '.#'], rounds: 0 }, out: ['#'], why: 'No round was woven, so the carpet is still the single field from the beginning. The pattern has not been used yet.' },
  ],
  hidden: [
    { name: 'One round', in: { pattern: ['#..', '.#.', '##.'], rounds: 1 }, breaks: 'Weaving one round too many. After the first one the carpet is the pattern and nothing else.', catches: ['Mixes up rows and columns'] },
    { name: 'No round, a large pattern', in: { pattern: ['#..#', '....', '....', '#..#'], rounds: 0 }, breaks: 'Returning the pattern, or four holes. Before the first round there is one field with wool.', catches: ['Takes the pattern for no round'] },
    { name: 'No round, no wool in the pattern', in: { pattern: ['..', '..'], rounds: 0 }, breaks: 'Expecting holes only, because the pattern has nothing else. It was not used in any round, so the field with wool is still there.', catches: ['Takes the pattern for no round'] },
    { name: 'A hole at the top left', in: { pattern: ['.#', '##'], rounds: 2 }, breaks: 'Dividing row and column until both are 0, and then stopping. The large square at the top left is a hole too, and nobody has looked at it.', catches: ['Stops when row and column are 0'] },
    { name: 'Wool on one side', in: { pattern: ['..', '##'], rounds: 3 }, breaks: 'Mixing up rows and columns. Turned over, the wool would be a column on the right.', catches: ['Mixes up rows and columns', 'Looks at the last round only'] },
    { name: 'Nothing but holes', in: { pattern: ['..', '..'], rounds: 2 }, breaks: 'Skipping rows without wool. The carpet still has 4 rows of 4 holes.' },
    { name: 'No hole at all', in: { pattern: ['###', '###', '###'], rounds: 2 }, breaks: 'Expecting a hole in the middle because carpets like this often have one. Here all 81 fields have wool.' },
    { name: 'Four fields wide', in: { pattern: ['#..#', '.##.', '.#..', '####'], rounds: 2 }, breaks: 'A fixed side of 3. With four rows in the pattern the carpet has 16.', catches: ['Looks at the first round only', 'Mixes up rows and columns'] },
    { name: 'Six rounds of three', make: (r) => ({ pattern: drawn(r, 3, 0.75), rounds: 6 }), breaks: 'Looking at the large squares only, or at the small ones only. Here there are holes of six sizes, from 1 to 243 fields wide.', catches: ['Looks at the first round only', 'Looks at the last round only'] },
    { name: 'Nine rounds of two', make: () => ({ pattern: ['.#', '#.'], rounds: 9 }), breaks: 'Giving up after a fixed number of rounds. Nine are allowed, and the carpet has 512 rows.', catches: ['Stops when row and column are 0'] },
    { name: 'Four rounds of five', make: (r) => ({ pattern: drawn(r, 5, 0.7), rounds: 4 }), breaks: 'Mixing up rows and columns in a pattern that is not the same on both sides of its slanting line.', catches: ['Mixes up rows and columns'] },
    { name: 'Six rounds, wool everywhere', make: () => ({ pattern: ['###', '###', '###'], rounds: 6 }), breaks: 'Going over the whole carpet again for each field that is replaced. There are 531,441 fields.' },
  ],
  random: (r) => { const k = r.int(2, 3); return { pattern: drawn(r, k, r.pick([0.4, 0.7, 0.85])), rounds: k === 2 ? r.int(0, 3) : r.int(0, 2) } },
  approaches: [{ code: { js: `
function weave(pattern, rounds) {
  if (rounds === 0) return ['#'];                         //@ one
  const small = weave(pattern, rounds - 1);               //@ ask
  const hole = '.'.repeat(small.length);
  const carpet = [];
  for (const row of pattern) {
    for (const line of small) {
      const parts = [...row].map((field) => (field === '#' ? line : hole));   //@ join
      carpet.push(parts.join(''));                        //@ join
    }
  }
  return carpet;                                          //@ end
}
` } }],
}
