// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const gapsOf = (yours, his) => yours.map((a, i) => Math.abs(a - his[i]) - 1)
function strung(r, length, gaps) {
  const yours = [], his = []
  for (const g of gaps) { const low = r.int(0, length - g - 2), [a, b] = r.chance(0.5) ? [low, low + g + 1] : [low + g + 1, low]; yours.push(a); his.push(b) }
  return { length, yours, his }
}
export default {
  level: 'hard',
  call: {
    name: 'firstMove',
    takes: {
      length: { type: 'int', label: 'Places on a wire', min: 2, max: 1000000000, most: 12 },
      yours: { type: 'int[]', label: 'Places of your beads', least: 1, upTo: 100000, min: 0, max: 999999999, most: 6 },
      his: { type: 'int[]', label: 'Places of his beads', least: 1, upTo: 100000, min: 0, max: 999999999, most: 6 },
    },
    gives: 'int[]',
    valid({ length, yours, his }) {
      if (yours.length !== his.length) return 'Each wire needs one bead of yours and one of his.'
      for (let i = 0; i < yours.length; i++) {
        if (yours[i] >= length || his[i] >= length) return `A wire has only the places 0 to ${length - 1}.`
        if (yours[i] === his[i]) return `On wire ${i} both beads are at the same place.`
      }
    },
  },
  examples: [
    { in: { length: 6, yours: [0, 3, 5], his: [2, 1, 2] }, out: [1, 5], why: 'Slide your bead on wire 1 away from his, to the end. Then 1, 3 and 2 places lie between the beads, and every move of his has an answer. On wire 2 place 3 wins as well, but 1 is the smaller number.' },
    { in: { length: 8, yours: [1, 7], his: [5, 3] }, out: [], why: 'On both wires 3 places lie between the beads. Whatever you do on one wire, your brother can make both gaps equal again.' },
    { in: { length: 9, yours: [0, 8], his: [6, 5] }, out: [0, 3], why: 'The gaps are 5 and 2. From place 0 you go up to place 3, and both gaps are 2.' },
  ],
  hidden: [
    { name: 'No room at all', in: { length: 2, yours: [0, 1], his: [1, 0] }, breaks: 'Taking for granted that somebody can move. Every bead is stuck between the other one and the end, so you have lost at once.' },
    { name: 'You can only go back', in: { length: 5, yours: [2], his: [1] }, breaks: 'Believing that a move away saves you. Your brother follows, until you stand at the end of the wire.', catches: ['Goes back when nothing else helps'] },
    { name: 'A place beyond the end', in: { length: 6, yours: [4, 0], his: [2, 4] }, breaks: 'Sliding to a place that does not exist. On wire 0 a gap of 3 would win, but for that you would have to go to place 6.', catches: ['Forgets the end of the wire'] },
    { name: 'A place before the beginning', in: { length: 7, yours: [2, 6], his: [4, 0] }, breaks: 'Checking only the far end. On wire 0 you would have to go to place −2, so the move is on wire 1.', catches: ['Forgets the end of the wire'] },
    { name: 'Back to place 0', in: { length: 5, yours: [1, 0], his: [4, 4] }, breaks: 'Taking place 0 for the outside. Your bead on wire 0 just fits there, and then both gaps are 3.', catches: ['Goes only towards the other bead'] },
    { name: 'Your beads on the right', in: { length: 8, yours: [7, 6], his: [1, 4] }, breaks: 'Taking your bead for the left one on every wire. Here both of yours stand to the right of his.', catches: ['Takes your bead for the left one'] },
    { name: 'The gap, not the distance', in: { length: 7, yours: [0, 0, 0], his: [2, 3, 5] }, breaks: 'Joining the distances 2, 3 and 5 instead of the gaps 1, 2 and 4. Two beads side by side have a gap of 0, not of 1.', catches: ['Joins the distances'] },
    { name: 'Three gaps that cancel out', in: { length: 5, yours: [0, 4, 0], his: [2, 1, 4] }, breaks: 'Looking only for equal pairs. The gaps 1, 2 and 3 are all different, and you have lost all the same.', catches: ['Makes the largest gap as large as the second'] },
    { name: 'Back before forward', in: { length: 9, yours: [3, 1], his: [2, 7] }, breaks: 'Looking only for moves towards the other bead. One of them wins on wire 1, but going back to place 8 wins on wire 0.', catches: ['Goes only towards the other bead'] },
    { name: 'A hundred thousand wires, all in pairs', size: 100000, make: (r, n) => { const gaps = upTo(n >> 1).map(() => r.int(0, 999999000)); return strung(r, 1000000000, r.shuffle([...gaps, ...gaps, ...(n % 2 ? [0] : [])])) }, want: () => [], breaks: 'Listing the states of the frame. Every gap has a partner somewhere, so they cancel out and you lose.', catches: ['every-state', 'Goes back when nothing else helps'] },
    { name: 'Only the last wire wins', size: 100000, make: (r, n) => { const x = strung(r, 1000000000, []); for (let i = 0; i < n - 1; i++) { const g = r.int(0, 536870000), left = r.chance(0.5); x.yours.push(left ? 0 : 999999999); x.his.push(left ? g + 1 : 999999998 - g) } x.yours.push(0); x.his.push(999999999); return x }, want: ({ yours, his }) => { const others = gapsOf(yours, his).slice(0, -1).reduce((a, b) => a ^ b, 0); return [yours.length - 1, 999999998 - others] }, breaks: 'Sliding to a place that does not exist. All your other beads stand at an end, and only a larger gap would help there.', catches: ['every-state', 'Forgets the end of the wire'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ ...strung(r, 1000000000, [...upTo(n - 1).map(() => r.int(0, 999999998)), 0]), length: 1000000000 }), want: ({ length, yours, his }) => { const gaps = gapsOf(yours, his), x = gaps.reduce((a, b) => a ^ b, 0), fits = yours.findIndex((a, i) => { const room = a < his[i] ? his[i] : length - 1 - his[i]; return (gaps[i] ^ x) < room }); return [fits, his[fits] + Math.sign(yours[fits] - his[fits]) * ((gaps[fits] ^ x) + 1)] }, breaks: 'Trying every place on a wire. There are a thousand million of them.', catches: ['every-state'] },
  ],
  random: (r, n) => {
    if (n) return strung(r, 1000000000, upTo(n).map(() => r.int(0, 999999998)))
    const wires = r.int(1, 3), length = r.int(2, wires > 2 ? 4 : 6)
    return strung(r, length, upTo(wires).map(() => r.int(0, length - 2)))
  },
  worst: (n) => { const x = { length: 1000000000, yours: upTo(n).map(() => 0), his: upTo(n).map((i) => i + 1) }; x.his[n - 1] = 999999999; return x },
  approaches: [{ code: { js: `
function firstMove(length, yours, his) {
  const n = yours.length;
  let x = 0;
  for (let i = 0; i < n; i++) {
    x ^= Math.abs(yours[i] - his[i]) - 1;             //@ join
  }
  for (let i = 0; x !== 0 && i < n; i++) {
    const wish = (Math.abs(yours[i] - his[i]) - 1) ^ x;   //@ wish
    const place = yours[i] < his[i] ? his[i] - wish - 1 : his[i] + wish + 1;
    if (place >= 0 && place < length) return [i, place];  //@ move
  }
  return [];                                          //@ lost
}
` } }],
}
