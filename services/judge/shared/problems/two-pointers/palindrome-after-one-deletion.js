// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const mirror = (half, middle = '') => half + middle + [...half].reverse().join('')
const put = (s, at, c) => s.slice(0, at) + c + s.slice(at)
export default {
  level: 'easy',
  sections: ['strings', 'greedy'],
  call: {
    name: 'canBeMirrored',
    takes: { beads: { type: 'string', label: 'Beads', least: 1, upTo: 100000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'bool',
  },
  examples: [
    { in: { beads: 'ygrrgry' }, out: true, why: 'Without the r at place 5 the row is y, g, r, r, g, y. That is the same from both ends.' },
    { in: { beads: 'rgbyr' }, out: false, why: 'The two r at the ends match, but g, b, y in between are three different colours. One of them can go, not two.' },
    { in: { beads: 'rbbr' }, out: true, why: 'It reads the same from both ends already. Nothing has to be taken out.' },
    { in: { beads: 'bbgrgb' }, out: true, why: 'There is one b too many on the left. Without it the row is b, g, r, g, b.' },
  ],
  cases: [
    { name: 'One bead', in: { beads: 'b' } },
    { name: 'Two different beads', in: { beads: 'rg' } },
    { name: 'Three different beads', in: { beads: 'rgb' } },
    { name: 'One bead too many at the end', in: { beads: 'ryyrg' } },
    { name: 'Two pairs side by side', in: { beads: 'rrgg' } },
    { name: 'The next bead points the wrong way', in: { beads: 'gbrbgb' } },
    { name: 'Two beads too many in front', in: { beads: 'gyrbbr' } },
    { name: 'Left one is the right choice', in: { beads: 'yrgrrgy' } },
    { name: 'Both neighbours fit at first', in: { beads: 'rgbbgbr' } },
    { name: 'Two flaws, one behind the other', in: { beads: 'rgbbyygr' } },
  ],
  large: [1000, 100000],
  random(r, n) {
    const size = n ?? r.int(1, 8), half = r.word(size >> 1, 'rgb')
    let s = mirror(half, size % 2 ? r.pick(['r', 'g', 'b']) : '')
    if (n) { s = put(s, r.int(0, n), 'y'); return { beads: (r.chance(0.5) ? s : put(s, r.int(0, n), 'g')).slice(0, n) } }
    for (let k = r.int(0, 2); k > 0; k--) s = put(s, r.int(0, s.length), r.pick(['r', 'g', 'b']))
    return { beads: s.slice(0, 10) }
  },
  worst(n) {
    if (n < 4) return { beads: 'r'.repeat(n) }
    const h = (n - 4) >> 1
    return { beads: `${'r'.repeat(h)}bbgg${'r'.repeat(n - 4 - h)}` }
  },
  approaches: [{ code: { js: `
function canBeMirrored(beads) {
  function fits(lo, hi, free) {
    while (lo < hi && beads[lo] === beads[hi]) {     //@ walk
      lo++;                                          //@ walk
      hi--;                                          //@ walk
    }
    if (lo >= hi) return true;                       //@ met
    if (free === 0) return false;                    //@ empty
    if (fits(lo + 1, hi, free - 1)) return true;     //@ left
    return fits(lo, hi - 1, free - 1);               //@ right
  }
  return fits(0, beads.length - 1, 1);               //@ begin
}
` } }],
}
