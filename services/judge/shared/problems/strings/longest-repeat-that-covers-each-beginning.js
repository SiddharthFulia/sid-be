// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  call: {
    name: 'sumOfPatterns',
    takes: { ribbon: { type: 'string', label: 'Ribbon', least: 1, upTo: 200000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'long',
  },
  examples: [
    { in: { ribbon: 'rgrbrgr' }, out: 16, why: 'The longest shorter patterns have 0, 0, 2, 0, 4, 4 and 6 threads. All seven threads could come from “rgrb”, but also from “rgrbrg”, and that one is longer.' },
    { in: { ribbon: 'rgb' }, out: 0, why: 'Each thread has a new colour. No beginning comes from a shorter pattern.' },
    { in: { ribbon: 'ggggg' }, out: 10, why: 'Five green threads come from a pattern of four, four from a pattern of three, and so on: 0 + 1 + 2 + 3 + 4.' },
  ],
  hidden: [
    { name: 'A single thread', in: { ribbon: 'w' }, breaks: 'Counting the beginning as its own pattern. It must be shorter, so the sum is 0.' },
    { name: 'Two equal threads', in: { ribbon: 'bb' }, breaks: 'Starting with the third thread. Two blue ones already come from a pattern of one.' },
    { name: 'A border inside a border', in: { ribbon: 'rrgrr' }, breaks: 'Taking the shortest pattern. Five threads come from “rrg”, but also from “rrgr”.', catches: ['Takes the shortest pattern'] },
    { name: 'Three borders, one inside the other', in: { ribbon: 'rgrgrgr' }, breaks: 'Going down by one border only. The borders of all seven threads have 5, 3 and 1 threads.', catches: ['Goes down by one border only'] },
    { name: 'The pattern is never complete twice', in: { ribbon: 'gbrwgb' }, breaks: 'Asking for a pattern that is woven at least twice in full. Here only its first two threads come again.', catches: ['Wants the pattern twice in full', 'Wants only whole patterns'] },
    { name: 'A thread breaks a long border', in: { ribbon: 'rrgrrrg' }, breaks: 'Starting from nothing when a thread does not go on with the border. The sixth thread breaks “rr”, but “rr” also ends there.', catches: ['Starts from nothing when a thread does not fit'] },
    { name: 'The last thread is new', in: { ribbon: 'gggggb' }, breaks: 'Looking only at the whole ribbon. That one has no shorter pattern, but its beginnings have.', catches: ['Looks only at the whole ribbon', 'Counts the whole beginning when nothing shorter fits'] },
    { name: 'Largest size, all threads equal', size: 200000, make: (r, n) => ({ ribbon: 'y'.repeat(n) }), want: ({ ribbon }) => (ribbon.length * (ribbon.length - 1)) / 2, breaks: 'Going down all borders for each beginning. Here each one has as many borders as threads, and the sum needs more than 32 bits.', catches: ['every-border', 'Counts in 32 bits'] },
    { name: 'Largest size, half and half', size: 200000, make: (r, n) => ({ ribbon: 'y'.repeat(n >> 1) + 'v'.repeat(n - (n >> 1)) }), want: ({ ribbon }) => { const h = ribbon.length >> 1; return (h * (h - 1)) / 2 }, breaks: 'Trying each length. In the second half no pattern fits, and each try compares many equal threads first.', catches: ['every-length', 'every-border'] },
    { name: 'Largest size, two colours by chance', size: 200000, make: (r, n) => ({ ribbon: r.word(n, 'gr') }), breaks: 'Counting in 32 bits, or trying each length. Most beginnings have a pattern almost as long as themselves, but many thousands have none at all.', catches: ['every-length', 'Counts in 32 bits'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying each length. With 26 colours most beginnings have no shorter pattern, and only the last try shows it.', catches: ['every-length'] },
    { name: 'Largest size, a pattern inside a pattern', size: 200000, make: (r, n) => { let a = 'r', b = 'rg'; while (b.length < n) [a, b] = [b, b + a]; return { ribbon: b.slice(0, n) } }, breaks: 'Going down one border, or taking the longest. In this ribbon the borders lie inside each other at every size.', catches: ['Goes down by one border only', 'Takes the shortest pattern'] },
  ],
  random(r, n = r.int(1, 10)) {
    if (n > 10) return { ribbon: r.word(n, 'abcdefghijklmnopqrstuvwxyz') }
    const colours = r.pick(['rg', 'rg', 'rgb'])
    if (r.chance(0.3)) return { ribbon: r.word(n, colours) }
    const row = [...r.word(r.int(1, 5), colours).repeat(n).slice(0, n)]
    if (r.chance(0.4)) row[r.int(0, n - 1)] = r.pick([...colours])
    return { ribbon: row.join('') }
  },
  worst: (n) => ({ ribbon: 'y'.repeat(n >> 1) + 'v'.repeat(n - (n >> 1)) }),
  approaches: [{ code: { js: `
function sumOfPatterns(ribbon) {
  const n = ribbon.length;
  const border = new Array(n + 1).fill(0);               //@ begin
  const shortest = new Array(n + 1).fill(0);             //@ begin
  let total = 0, k = 0;                                  //@ begin
  for (let i = 2; i <= n; i++) {                         //@ next
    while (k > 0 && ribbon[i - 1] !== ribbon[k]) {       //@ next
      k = border[k];                                     //@ back
    }
    if (ribbon[i - 1] === ribbon[k]) k++;                //@ next grow
    border[i] = k;                                       //@ note
    if (k > 0) {                                         //@ note
      shortest[i] = shortest[k] > 0 ? shortest[k] : k;   //@ copy
      total += i - shortest[i];                          //@ copy
    }
  }
  return total;                                          //@ end
}
` } }],
}
