// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const fullRow = (n) => Math.floor(((n - 1) * (n - 1)) / 4)
const twoAndAPause = (n) => range(0, n).reduce((sum, m) => sum + (m % 3 === 2 ? 0 : Math.floor(Math.min(m, n - 1 - m) / 3)), 0)
export default {
  level: 'very hard',
  sections: ['arrays', 'bits'],
  call: {
    name: 'regularTriples',
    takes: { beats: { type: 'string', label: 'Beats and pauses', least: 1, upTo: 150000, most: 8, letters: '01', lettersSay: 'only 0 and 1' } },
    gives: 'long',
  },
  examples: [
    { in: { beats: '11101' }, out: 2, why: 'The first three beats follow each other at once. The first, the third and the fifth sign are a group too, with steps of 2.' },
    { in: { beats: '1001001' }, out: 1, why: 'All three beats, with two pauses between each of them.' },
    { in: { beats: '110011' }, out: 0, why: 'Halfway between the first and the fifth sign is a pause, and so it is between the second and the last. All other pairs are an odd number of steps apart, so no sign is halfway.' },
    { in: { beats: '11111' }, out: 4, why: 'Three groups with steps of 1, and one with steps of 2.' },
  ],
  hidden: [
    { name: 'A single beat', in: { beats: '1' }, breaks: 'Counting a beat as the middle between itself and itself. Its place plus its place is twice its place as well.' },
    { name: 'Nothing in the middle', in: { beats: '10001' }, breaks: 'Counting pairs for every middle, also for a pause. Two beats are not three.', catches: ['Counts silent middles too'] },
    { name: 'No sign in the middle', in: { beats: '1101' }, breaks: 'Rounding the middle. Between the first and the last sign there are two in the middle, and neither is halfway.', catches: ['Rounds the middle'] },
    { name: 'Beats in between', in: { beats: '1101011' }, breaks: 'Comparing only beats that follow each other. The first, the fourth and the last are a group as well.', catches: ['Only looks at beats that follow each other'] },
    { name: 'First, middle and last', in: { beats: `1${'0'.repeat(60)}1${'0'.repeat(60)}1` }, breaks: 'Counting the pair once as first and last and once as last and first.', catches: ['Counts each pair twice'] },
    { name: 'Three hundred beats', in: { beats: '1'.repeat(300) }, breaks: 'Giving each place of the long number a single byte. Here a column counts up to 300 pairs, and the surplus runs into the next place.', catches: ['Gives each place one byte', 'Counts one group for each middle'] },
    { name: 'Six thousand signs', size: 6000, make: 'random', breaks: 'Pairs with an odd distance, pauses in the middle and too little room for a place, all at once.', catches: ['Gives each place one byte', 'Rounds the middle', 'Counts silent middles too'] },
    { name: 'Largest size, long pauses', size: 150000, make: (r, n) => { const signs = Array(n).fill('0'); for (let i = 0; i < Math.min(1500, n); i++) signs[r.int(0, n - 1)] = '1'; return { beats: signs.join('') } }, breaks: 'Comparing only beats that follow each other, or looking only at short distances. Most regular groups here are spread over the whole pattern.', catches: ['Only looks at beats that follow each other'] },
    { name: 'Largest size, no pause at all', size: 150000, make: (r, n) => ({ beats: '1'.repeat(n) }), want: ({ beats }) => fullRow(beats.length), breaks: 'Going through all pairs. There are 11 billion of them, and the answer does not fit into 32 bits.', catches: ['every-two-beats', 'Gives each place one byte'] },
    { name: 'Largest size, every third a pause', size: 150000, make: (r, n) => ({ beats: range(0, n).map((i) => (i % 3 === 2 ? '0' : '1')).join('') }), want: ({ beats }) => twoAndAPause(beats.length), breaks: 'Going through all pairs. There are 100,000 beats, and that still makes 5 billion pairs.', catches: ['every-two-beats', 'Counts silent middles too', 'Gives each place one byte'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ beats: Array.from({ length: n }, () => (r.chance(0.65) ? '1' : '0')).join('') }),
  worst: (n) => ({ beats: '1'.repeat(n) }),
  approaches: [{ code: { js: `
function regularTriples(beats) {
  const n = beats.length, places = [];           //@ write
  for (let i = n - 1; i >= 0; i--) {
    places.push(beats[i].padStart(6, '0'));      //@ write
  }
  const number = BigInt('0x' + places.join(''));   //@ write
  const square = (number * number).toString(16).padStart(12 * n, '0');   //@ square
  const columns = square.match(/.{12}/g);        // two in each piece, the last ones first
  let count = 0;
  for (let m = 0; m < n; m++) {
    if (beats[m] === '1') {                      //@ beat
      const pairs = parseInt(columns[n - 1 - m].slice(6), 16);   //@ count
      count += (pairs - 1) / 2;                  //@ count
    }
  }
  return count;                                  //@ end
}
` } }],
}
