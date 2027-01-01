// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'rowInTheEnd',
    takes: { row: { type: 'string', label: 'The pushes', least: 1, upTo: 100000, most: 8, letters: 'LR.', lettersSay: 'only L, R and the dot' } },
    gives: 'string',
  },
  examples: [
    { in: { row: '.L.R...L' }, out: 'LL.RR.LL', why: 'The first L knocks over the domino at place 0. Place 2 stands between two that fall away from it. Between the R and the last L the middle one is hit from both sides at once and stays up.' },
    { in: { row: '..R....L' }, out: '..RRRLLL', why: 'Four dominoes stand between the R and the L. Two fall to each side, and the middle two lean against each other. Nobody touches the first two.' },
    { in: { row: 'L..R..' }, out: 'L..RRR', why: 'The two between the L and the R stay up, because both fall away from them. Behind the R all go down to the end of the row.' },
  ],
  cases: [
    { name: 'Nobody pushes', in: { row: '....' } },
    { name: 'A single domino', in: { row: 'R' } },
    { name: 'One push runs to the right end', in: { row: '.R....' } },
    { name: 'One push runs to the left end', in: { row: '....L.' } },
    { name: 'All pushed', in: { row: 'LRRLLR' } },
    { name: 'Two pushed the same way', in: { row: 'R...R.' } },
    { name: 'Towards each other, two between', in: { row: 'R..L' } },
    { name: 'Towards each other, five between', in: { row: 'R.....L' } },
    { name: 'Away from each other', in: { row: 'L...R' } },
    { name: 'A single one in the middle', in: { row: 'R.L.R.L' } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 8)) {
    const quiet = n > 8 ? 0.9 : r.pick([0.4, 0.6, 0.8])
    return { row: range(0, n).map(() => (r.chance(quiet) ? '.' : r.pick(['L', 'R']))).join('') }
  },
  worst: (n) => ({ row: `R${'.'.repeat(n - 1)}` }),
  approaches: [{ code: { js: `
function rowInTheEnd(row) {
  const s = ['L', ...row, 'R'];                //@ begin
  let a = 0;
  for (let b = 1; b < s.length; b++) {
    if (s[b] === '.') continue;
    if (s[a] === s[b]) {                       //@ kind
      for (let i = a + 1; i < b; i++) s[i] = s[a];   //@ same
    } else if (s[a] === 'R') {                 //@ ask
      let lo = a + 1, hi = b - 1;              //@ in
      while (lo < hi) {                        //@ close
        s[lo++] = 'R';                         //@ meet
        s[hi--] = 'L';                         //@ meet
      }
    }
    a = b;
  }
  return s.slice(1, -1).join('');              //@ end
}
` } }],
}
