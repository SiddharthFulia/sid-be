// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const size = ([a, b]) => b - a + 1
export default {
  level: 'very hard',
  sections: ['advanced-strings', 'arrays'],
  call: {
    name: 'largestFrame',
    takes: { strip: { type: 'string', label: 'Strip', least: 2, upTo: 200000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'long',
  },
  examples: [
    { in: { strip: 'vvxvxoxv' }, out: 9, why: 'Cut out “vxv” and “xox”. The longest piece is “vxoxv” with five letters, but beside it only a single letter is left: 5.' },
    { in: { strip: 'oxvxowvvv' }, out: 15, why: '“oxvxo” and “vvv”. The w between them is left over.' },
    { in: { strip: 'oo' }, out: 1, why: 'The two letters together have no middle ornament. So each piece is a single letter.' },
  ],
  hidden: [
    { name: 'Two different letters', in: { strip: 'ow' }, breaks: 'Looking only for pieces of three letters and more. Two single letters are always there, so the area is at least 1.' },
    { name: 'Four equal letters', in: { strip: 'oooo' }, breaks: 'Allowing “oo” and “oo”, which would be 4. Both need a middle ornament, so it is 3 × 1.', catches: ['Allows even lengths'] },
    { name: 'The longest piece is the whole strip', in: { strip: 'vxoxv' }, breaks: 'Taking the longest piece first. Then nothing is left for the second one. “xox” and a v give 3.', catches: ['Takes the longest piece first'] },
    { name: 'The best pieces lie apart', in: { strip: 'oxovwxwo' }, breaks: 'Looking only at pieces that touch the cut. Between “oxo” and “wxw” the v is left over.', catches: ['Wants the pieces side by side'] },
    { name: 'A piece has to be shortened', in: { strip: 'oxooxoox' }, breaks: 'Knowing only the longest piece around each middle. The best frame is “oxo” twice, but around the second x the longest piece has seven letters.', catches: ['Knows only the longest piece around each middle'] },
    { name: 'One letter for both', in: { strip: 'oxoxo' }, breaks: 'Letting the left piece end where the right one begins. “oxo” and “oxo” share the middle letter.', catches: ['Lets both pieces share a letter'] },
    { name: 'The largest sum is not the largest area', in: { strip: 'vvvoxovv' }, breaks: 'Comparing the sums. 7 and 1 make 8, but 3 and 3 give the larger area.', catches: ['Compares the sums of the lengths'] },
    { name: 'Largest size, all letters equal', size: 200000, make: (r, n) => ({ strip: 'o'.repeat(n) }), want: ({ strip }) => { const h = strip.length >> 1; return h % 2 ? h * h : (h - 1) * (h + 1) }, breaks: 'Growing around each middle letter by letter. That takes 10 billion steps, and the area does not fit into 32 bits.', catches: ['grow-each-middle', 'Counts in 32 bits'] },
    { name: 'Largest size, half and half', size: 200000, make: (r, n) => ({ strip: 'o'.repeat(n >> 1) + 'x'.repeat(n - (n >> 1)) }), breaks: 'Growing around each middle. Both halves are long rows of equal letters.', catches: ['grow-each-middle', 'Counts in 32 bits'] },
    { name: 'Largest size, mirrored as a whole', size: 200000, make: (r, n) => { const half = r.word((n - 1) >> 1, 'oxv'); return { strip: half + 'w' + [...half].reverse().join('') } }, breaks: 'Taking the longest piece first. It is the whole strip, and all others around the same middle are shorter.', catches: ['Takes the longest piece first', 'Knows only the longest piece around each middle'] },
    { name: 'Largest size, two long pieces', size: 200000, make: (r, n) => { const k = (n >> 2) - 2, a = r.word(k, 'oxv'), b = r.word(k, 'oxv'), turn = (s) => [...s].reverse().join(''); return { strip: `${a}o${turn(a)}w${b}x${turn(b)}` } }, breaks: 'Counting in 32 bits. Two pieces of nearly 100,000 letters give almost 10 billion.', catches: ['Counts in 32 bits'] },
    { name: 'Largest size, two letters by chance', size: 200000, make: (r, n) => ({ strip: r.word(n, 'ox') }), breaks: 'Looking only at pieces that touch the cut. Long palindromes are rare here and lie far apart.', catches: ['Wants the pieces side by side'] },
    { name: 'Largest size, pieces inside pieces', size: 200000, make: (r, n) => { let a = 'o', b = 'ox'; while (b.length < n) [a, b] = [b, b + a]; return { strip: b.slice(0, n) } }, breaks: 'Losing time where long palindromes overlap at every size, or taking the longest one first.', catches: ['Takes the longest piece first'] },
  ],
  random(r, n = r.int(2, 9)) {
    const letters = r.pick(['ox', 'ox', 'oxv', 'oxvw'])
    if (n > 9) return { strip: r.word(n, 'oxvw') }
    let strip = r.word(1, letters)
    while (strip.length < n) strip += r.chance(0.5) ? [...strip].reverse().join('').slice(1, r.int(2, 5)) || r.word(1, letters) : r.word(r.int(1, 3), letters)
    return { strip: strip.slice(0, n) }
  },
  worst: (n) => ({ strip: 'o'.repeat(n) }),
  approaches: [{ code: { js: `
function longestUpTo(strip) {
  const n = strip.length;
  const reach = new Array(n).fill(0);                    //@ begin
  const longest = new Array(n).fill(1);                  //@ begin
  let middle = 0, edge = 0;                              //@ begin
  for (let mid = 1; mid < n; mid++) {                    //@ middle
    if (mid > edge) middle = edge = mid;                 //@ middle jump
    let k = Math.min(edge - mid, reach[2 * middle - mid]);     //@ take
    while (mid - k > 0 && mid + k + 1 < n && strip[mid - k - 1] === strip[mid + k + 1]) {  //@ take
      k++;                                               //@ grow
      middle = mid;                                      //@ grow
      edge = mid + k;                                    //@ grow
      longest[edge] = 2 * k + 1;                         //@ grow
    }
    reach[mid] = k;                                      //@ keep
  }
  for (let i = 1; i < n; i++) {                          //@ carry
    longest[i] = Math.max(longest[i], longest[i - 1]);   //@ carry
  }
  return longest;
}

function largestFrame(strip) {
  const left = longestUpTo([...strip]);
  const right = longestUpTo([...strip].reverse()).reverse();   //@ right
  let best = 0;
  for (let i = 0; i + 1 < strip.length; i++) {           //@ cut
    best = Math.max(best, left[i] * right[i + 1]);       //@ cut
  }
  return best;                                           //@ end
}
` } }],
}
