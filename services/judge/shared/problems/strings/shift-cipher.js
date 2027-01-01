// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ABC = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'easy',
  call: {
    name: 'shiftText',
    takes: {
      text: { type: 'string', label: 'Text', least: 0, upTo: 100000, most: 10, letters: 'a-z ', lettersSay: 'only small letters from a to z and spaces' },
      k: { type: 'int', label: 'Places to move (k)', min: -1000000000, max: 1000000000, most: 200 },
    },
    gives: 'string',
  },
  examples: [
    { in: { text: 'my yak', k: 3 }, out: 'pb bdn', why: 'm goes over n and o to p. y has only one letter behind it: over z and a it comes to b. The space stays.' },
    { in: { text: 'yes', k: 16 }, out: 'oui', why: 'By chance the English word moves to the French one. From y it is one step to z, and 15 more from there end at o.' },
    { in: { text: 'frog', k: -55 }, out: 'cold', why: 'Two whole rounds are 52 steps and change nothing. That leaves three steps back: from f to c.' },
  ],
  cases: [
    { name: 'Empty text', in: { text: '', k: 5 } },
    { name: 'No step at all', in: { text: 'as it was', k: 0 } },
    { name: 'One whole round', in: { text: 'zebra', k: 26 } },
    { name: 'A whole round back', in: { text: 'zebra', k: -26 } },
    { name: 'One step back from a', in: { text: 'abacus', k: -1 } },
    { name: 'One step on from z', in: { text: 'jazz', k: 1 } },
    { name: 'Half a round, the same both ways', in: { text: 'abcdefghijklmnopqrstuvwxyz', k: 13 } },
    { name: 'Many rounds', in: { text: 'far away', k: 1000 } },
    { name: 'Many rounds back', in: { text: 'far away', k: -1000 } },
  ],
  large: [1000, 100000],
  random(r, n) {
    const long = n ?? r.int(1, 10)
    const letters = r.list(long, (i) => (i && i < long - 1 && r.chance(0.15) ? ' ' : r.pick([...ABC])))
    return { text: letters.join(''), k: n ? -1000000000 : r.int(-60, 60) }
  },
  worst: (n) => ({ text: 'z'.repeat(n), k: 1000000000 }),
  approaches: [{ code: { js: `
function shiftText(text, k) {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  const jump = ((k % 26) + 26) % 26;               //@ begin
  const turned = alphabet.slice(jump) + alphabet.slice(0, jump);   //@ table
  let out = '';
  for (const letter of text) {
    if (letter === ' ') out += ' ';                //@ space
    else out += turned[letter.charCodeAt(0) - 97]; //@ look
  }
  return out;                                      //@ end
}
` } }],
}
