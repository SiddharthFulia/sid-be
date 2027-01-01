// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (a, b) => (a === b ? `letter ${a}` : `letters ${a} to ${b}`)
const bordersOf = (text) => { const border = [0, 0]; let k = 0; for (let i = 2; i <= text.length; i++) { while (k && text[i - 1] !== text[k]) k = border[k]; if (text[i - 1] === text[k]) k++; border[i] = k } return border }
const printed = (r, stamp, n) => {
  const overlaps = [0], border = bordersOf(stamp)
  for (let k = border[stamp.length]; k > 0; k = border[k]) overlaps.push(k)
  let text = stamp
  while (text.length + stamp.length <= n) text += stamp.slice(r.pick(overlaps))
  return text
}
export default {
  level: 'very hard',
  sections: ['dp-sequences'],
  call: {
    name: 'shortestStamp',
    takes: { text: { type: 'string', label: 'Text on the strip', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 500000, most: 12 } },
    gives: 'int',
  },
  examples: [
    { in: { text: 'tattatat' }, out: 3, why: 'The stamp is “tat”. Its prints begin at the letters 1, 4 and 6, counted from 1. The last two overlap in one t.' },
    { in: { text: 'onion' }, out: 5, why: 'A stamp “on” fits at both ends, but it can never print the i. So the stamp has the whole word on it.' },
    { in: { text: 'lalalal' }, out: 3, why: 'A stamp “la” leaves the last l empty, or it would stand over the end. “lal” does it with three prints.' },
  ],
  hidden: [
    { name: 'A single letter', in: { text: 'q' }, breaks: 'Looking only at pieces that are shorter than the text. Here there is none, and the stamp is the letter itself.' },
    { name: 'The ends have nothing in common', in: { text: 'melon' }, breaks: 'Returning 0 when no piece stands at both ends. Then the whole text is on the stamp.' },
    { name: 'Prints that only touch', in: { text: 'murmur' }, breaks: 'Asking for an overlap each time. The second print may begin directly behind the first.', catches: ['Asks for an overlap each time'] },
    { name: 'The last print would stand over the end', in: { text: 'abcabcab' }, breaks: 'Taking “abc”, whose third print has only room for two letters. “abcab” fits, with an overlap.', catches: ['Lets the last print run over the end', 'Takes the shortest piece at both ends', 'Never lets prints overlap'] },
    { name: 'A hole between two good ends', in: { text: 'ingesting' }, breaks: 'Being content with “ing” at the beginning and at the end. Nobody has printed the letters between.', catches: ['Takes the shortest piece at both ends', 'Lets the last print run over the end'] },
    { name: 'A hole, and then it goes on', in: { text: 'papapxpap' }, breaks: 'Forgetting a hole once the stamp fits again behind it. The x is never printed by “pap”.', catches: ['Takes the shortest piece at both ends'] },
    { name: 'Short fails, longer works', in: { text: 'aabaaabaa' }, breaks: 'Stopping at the first failure. “a” and “aa” cannot print the b, but “aabaa” can print it all.', catches: ['Takes the shortest piece at both ends'] },
    { name: 'The longest piece is not the shortest', in: { text: 'papapapap' }, breaks: 'Trying only the longest piece that stands at both ends. “papapap” works, and so does “pap”.', catches: ['Tries only the longest piece at both ends', 'Remembers only the first print', 'Lets the last print run over the end'] },
    { name: 'A stamp of 601 letters', size: 500000, make: (r, n) => { const x = r.word(Math.min(300, (n >> 3) + 1), 'ab'); return { text: printed(r, `${x}c${x}`, n) } }, breaks: 'Giving up after a few lengths. 600 shorter ones fail before the right one comes.', catches: ['Takes the shortest piece at both ends', 'Remembers only the first print'] },
    { name: 'Largest size, one letter only', size: 500000, make: (r, n) => ({ text: 'o'.repeat(n) }), want: () => 1, breaks: 'Walking through all pieces that stand at both ends, for every letter again. Here each length is such a piece.', catches: ['Tries only the longest piece at both ends'] },
    { name: 'Largest size, another letter at the end', size: 500000, make: 'worst', want: ({ text }) => text.length, breaks: 'Trying one length after the other. Each stamp prints nearly all of the strip, and only the last letter says no.', catches: ['try-every-length'] },
    { name: 'Largest size, two long prints', size: 500000, make: (r, n) => { const x = r.word(Math.max(1, n >> 3), 'abc'), y = r.word(Math.max(1, n >> 2), 'abc'); return { text: x + y + x + y + x } }, breaks: 'Trying one length after the other. The first stamp that works has 250,000 letters.', catches: ['try-every-length'] },
    { name: 'Largest size, one hole in the middle', size: 500000, make: (r, n) => ({ text: `${'a'.repeat(n >> 1)}b${'a'.repeat(n - (n >> 1) - 1)}` }), want: ({ text }) => text.length, breaks: 'One walk along the strip for every piece that stands at both ends. That is nearly 250,000 walks.', catches: ['try-every-length', 'Takes the shortest piece at both ends'] },
    { name: 'Largest size, by chance', size: 500000, make: (r, n) => ({ text: r.word(n, 'ab') }), breaks: 'Trying one length after the other. Hardly any piece stands at both ends, and for these few lengths alone it pays to look.', catches: ['try-every-length'] },
  ],
  random(r, n = r.int(1, 12)) {
    const abc = r.pick(['a', 'ab', 'ab', 'abc'])
    if (r.chance(0.2)) return { text: r.word(n, abc) }
    const x = r.word(r.int(1, Math.max(1, n >> 2)), abc), stamp = r.pick([x, x + r.pick(['a', 'b']) + x, x + x]).slice(0, n), text = [...printed(r, stamp, n)]
    if (r.chance(0.25)) text[r.int(0, text.length - 1)] = r.pick(['a', 'b'])
    return { text: text.join('') }
  },
  worst: (n) => ({ text: `${'a'.repeat(n - 1)}b` }),
  approaches: [{ code: { js: `
function shortestStamp(text) {
  const n = text.length;
  const border = new Array(n + 1).fill(0), shortest = [...border], printedTo = [...border];
  let k = 0;
  for (let i = 1; i <= n; i++) {                         //@ border
    while (k > 0 && text[i - 1] !== text[k]) {           //@ border
      k = border[k];
    }
    if (i > 1 && text[i - 1] === text[k]) k++;           //@ border
    border[i] = k;                                       //@ border
    let size = shortest[k];                              //@ ask
    if (k === 0 || printedTo[size] < i - size) {         //@ ask
      size = i;                                          //@ new
    }
    shortest[i] = size;                                  //@ keep
    printedTo[size] = i;                                 //@ keep
  }
  return shortest[n];                                    //@ end
}
` } }],
}
