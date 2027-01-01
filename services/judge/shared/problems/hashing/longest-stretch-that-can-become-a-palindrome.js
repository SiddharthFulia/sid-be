// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const join = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)
const ABC = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'hard',
  sections: ['bits', 'strings'],
  call: {
    name: 'longestSection',
    takes: { wagons: { type: 'string', label: 'Colours of the wagons', least: 1, upTo: 150000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int',
  },
  examples: [
    { in: { wagons: 'rgbrrgyr' }, out: 5, why: 'The section gbrrg holds two g, two r and one b. Shunted into grbrg it looks the same from both ends. Every longer section has two or more colours without a partner.' },
    { in: { wagons: 'byby' }, out: 4, why: 'All four wagons, as byyb. On the track they do not look the same from both ends yet, but they may be shunted.' },
    { in: { wagons: 'rgb' }, out: 1, why: 'Three different colours. Only one wagon by itself works.' },
  ],
  hidden: [
    { name: 'One wagon', in: { wagons: 'k' }, breaks: 'Asking that every colour comes an even number of times. One wagon may stand in the middle alone.', catches: ['Allows no wagon in the middle'] },
    { name: 'Two and two', in: { wagons: 'ppqq' }, breaks: 'Looking only for sections that look the same already. Shunted into pqqp all four work.', catches: ['Only takes sections that look the same already'] },
    { name: 'All of them', in: { wagons: 'mnopmnop' }, breaks: 'Forgetting the place in front of the first wagon. Without it the best is 7.', catches: ['Forgets the empty beginning'] },
    { name: 'Equal wagons far apart', in: { wagons: 'xabcx' }, breaks: 'Picking wagons with a partner from anywhere. x, a and x would work, but b and c stand in between.', catches: ['Picks the wagons from anywhere'] },
    { name: 'First worse, then better', in: { wagons: 'stuts' }, breaks: 'Ending a section at the first misfit. stu has three colours without a partner, and two wagons later all is well.', catches: ['Ends a section at the first misfit'] },
    { name: 'The same pattern again and again', in: { wagons: 'hhhhhh' }, breaks: 'Writing down the last place of a pattern. Then no section is longer than 2.', catches: ['Keeps the last place instead of the first'] },
    { name: 'There and back again', in: { wagons: 'vwwvvw' }, breaks: 'Keeping the newest place of a pattern. Only v is odd after 1, 3 and 5 wagons, and the place 1 gives the longest section.', catches: ['Keeps the last place instead of the first'] },
    { name: 'The last letter in the middle', in: { wagons: 'dezde' }, breaks: 'Leaving out one of the 26 colours in the looks with one difference. Here the single wagon is a z.' },
    { name: 'Largest size, by chance', size: 150000, make: 'random', breaks: 'Going on from every wagon to the end of the track. Those are 11 billion steps.', catches: ['every-start'] },
    { name: 'Largest size, nothing fits', size: 150000, make: (r, n) => { const seen = new Set([0]), out = []; let odd = 0; while (out.length < n) { const c = r.int(0, 25), next = odd ^ (1 << c); let near = seen.has(next); for (let i = 0; i < 26 && !near; i++) if (i !== c) near = seen.has(next ^ (1 << i)); if (near) continue; out.push(ABC[c]); odd = next; seen.add(odd) } return { wagons: out.join('') } }, want: () => 1, breaks: 'Trying the longest sections first and hoping for an early hit. Here only single wagons work.', catches: ['every-start', 'longest-first', 'Allows no wagon in the middle'] },
    { name: 'Largest size, the whole track', size: 150000, make: (r, n) => { const half = r.list(n >> 1, () => r.int(0, 25)).map((i) => ABC[i]); return { wagons: [...half, ...(n & 1 ? ['q'] : []), ...r.shuffle(half)].join('') } }, want: ({ wagons }) => wagons.length, breaks: 'Forgetting the place in front of the first wagon. The second half brings a partner for each wagon of the first.', catches: ['every-start'] },
    { name: 'Largest size, one colour', size: 150000, make: (r, n) => ({ wagons: 'e'.repeat(n) }), want: ({ wagons }) => wagons.length, breaks: 'Going back through all earlier places of a pattern. There are only two patterns, each in 75,000 places.', catches: ['every-start'] },
  ],
  random: (r, n = 0) => ({ wagons: r.word(n || r.int(1, 8), n ? ABC.slice(0, 24) : r.pick(['ab', 'abc', 'abcd', 'abcde'])) }),
  worst: (n) => ({ wagons: range(0, n).map((i) => ABC[(i * i + 5 * i) % 26]).join('') }),
  approaches: [{ code: { js: `
function longestSection(wagons) {
  const first = new Map([[0, 0]]);                 //@ begin
  let odd = 0, best = 0;                           //@ begin
  for (let i = 1; i <= wagons.length; i++) {
    odd ^= 1 << (wagons.charCodeAt(i - 1) - 97);   //@ flip
    if (first.has(odd)) best = Math.max(best, i - first.get(odd));         //@ same
    else first.set(odd, i);                        //@ note
    for (let colour = 0; colour < 26; colour++) {  //@ one
      const place = first.get(odd ^ (1 << colour));        //@ one
      if (place !== undefined && i - place > best) best = i - place;       //@ one
    }
  }
  return best;                                     //@ end
}
` } }],
}
