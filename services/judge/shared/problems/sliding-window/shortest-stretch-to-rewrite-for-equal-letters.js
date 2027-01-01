// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const fours = (n) => Math.max(4, n - (n % 4))
const mixed = (r, n, shares) => { const list = []; for (const [c, part] of Object.entries(shares)) for (let i = 0; i < Math.floor(part * n); i++) list.push(c); while (list.length < n) list.push('R'); return r.shuffle(list).join('') }
export default {
  level: 'medium',
  sections: ['strings'],
  call: {
    name: 'shortestPiece',
    takes: { lights: { type: 'string', label: 'Lights in order', letters: 'RGBY', lettersSay: 'only the letters R, G, B and Y', least: 4, upTo: 200000, most: 12 } },
    gives: 'int',
    valid: ({ lights }) => (lights.length % 4 ? `Lights in order: ${lights.length} lamps cannot be shared out equally among four colours. Take a number that 4 divides.` : undefined),
  },
  examples: [
    { in: { lights: 'RYGGGBRR' }, out: 3, why: 'With 8 lamps each colour may occur twice. There is one red and one green too many, and no red stands next to a green. “RYG” at the front holds both: written as “YBY” it makes two of each.' },
    { in: { lights: 'GRBGGYGG' }, out: 4, why: 'Three green lamps have to go. Three greens in a row do not exist, so the piece needs four lamps: “GGYG” or “GYGG”.' },
    { in: { lights: 'YGBRRYBG' }, out: 0, why: 'Each colour occurs twice already.' },
  ],
  hidden: [
    { name: 'Equal already', in: { lights: 'GGYRBRYB' }, breaks: 'Starting with the smallest piece of one lamp. Nothing has to be cut out here.', catches: ['Never returns 0'] },
    { name: 'One colour only', in: { lights: 'BBBB' }, breaks: 'Sharing the lamps out among the colours that occur. All four have to occur, also the three that are missing.', catches: ['Shares among the colours that occur'] },
    { name: 'Two colours, far apart', in: { lights: 'RRRBYGGG' }, breaks: 'Adding up what is too much. One red and one green are too many, but between them stand two other lamps.', catches: ['Adds up the surplus', 'Looks at the most frequent colour only'] },
    { name: 'The short piece comes last', in: { lights: 'RRBYBRGRRRRG' }, breaks: 'Giving back one lamp at most each time. The first piece that works has eight lamps, and such a window never shrinks to the four reds near the end.', catches: ['Gives back one lamp at most'] },
    { name: 'The short piece comes first', in: { lights: 'RRRRGBRYGBYR' }, breaks: 'Keeping the longest front that may stay, then the longest back. The front uses up the reds, and the best piece lies right there.', catches: ['Trims the left end first, then the right'] },
    { name: 'The best piece at the very end', in: { lights: 'YRGYBRYGBRYY' }, breaks: 'A loop that stops before the last lamp is inside. Only there stand two yellow lamps side by side.', catches: ['Gives back one lamp at most'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Walking on from every lamp. The shortest piece takes up nearly half of the row here, and every start has to go at least that far.', catches: ['from-every-lamp', 'Adds up the surplus'] },
    { name: 'Largest size, one colour', size: 200000, make: (r, n) => ({ lights: 'Y'.repeat(fours(n)) }), want: ({ lights }) => (lights.length / 4) * 3, breaks: 'Walking on from every lamp, and sharing among the colours that occur. Three quarters have to be written anew.', catches: ['from-every-lamp', 'Shares among the colours that occur'] },
    { name: 'Largest size, a wide gap', size: 200000, make: (r, n, q = fours(n) / 4) => ({ lights: 'R'.repeat(q + 1) + 'BY'.repeat(q - 1) + 'G'.repeat(q + 1) }), want: ({ lights }) => lights.length / 2, breaks: 'Adding up what is too much: that is 2. But the one red and the one green have half of the row between them.', catches: ['from-every-lamp', 'Adds up the surplus', 'Looks at the most frequent colour only'] },
    { name: 'Largest size, equal already', size: 200000, make: (r, n) => ({ lights: r.shuffle([...'RGBY'.repeat(fours(n) / 4)]).join('') }), want: () => 0, breaks: 'A window that is never allowed to be empty. All four colours occur 50,000 times.', catches: ['Never returns 0'] },
  ],
  random: (r, n = 4 * r.int(1, 3)) => (n > 12 ? { lights: mixed(r, fours(n), r.pick([{ R: 0.5, G: 0.25, B: 0.15, Y: 0.1 }, { Y: 0.45, B: 0.35, R: 0.15, G: 0.05 }])) } : { lights: r.word(n, r.pick(['RGBY', 'RRGBY', 'RRGGBY', 'GGGGBY'])) }),
  worst: (n) => ({ lights: Array.from({ length: fours(n) }, (_, i) => 'RGRBRGRY'[i % 8]).join('') }),
  approaches: [{ code: { js: `
function shortestPiece(lights) {
  const n = lights.length, quarter = n / 4;          //@ begin
  const outside = { R: 0, G: 0, B: 0, Y: 0 };        //@ begin
  for (const light of lights) outside[light]++;      //@ begin
  if (fits(outside, quarter)) return 0;              //@ begin even
  let left = 0, best = n;                            //@ begin
  for (let right = 0; right < n; right++) {
    outside[lights[right]]--;                        //@ take
    while (fits(outside, quarter)) {                 //@ take
      best = Math.min(best, right - left + 1);       //@ fits
      outside[lights[left]]++;                       //@ back
      left++;                                        //@ back
    }
  }
  return best;                                       //@ end
}

function fits(many, quarter) {
  return many.R <= quarter && many.G <= quarter && many.B <= quarter && many.Y <= quarter;
}
` } }],
}
