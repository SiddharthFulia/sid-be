// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'cleanOverlaps',
    takes: { strip: { type: 'string', label: 'Word on the strip', least: 1, upTo: 2000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int[]',
  },
  examples: [
    { in: { strip: 'alfalfa' }, out: [1, 4], why: 'With a width of 1 an a lies on an a. With 4 it is “alfa” on “alfa”: the word begins with it and ends with it, and the two share the a in the middle.' },
    { in: { strip: 'onion' }, out: [2], why: '“onion” begins and ends with “on”. With a width of 1 an o lies on an n.' },
    { in: { strip: 'comet' }, out: [], why: 'The word ends with t, and there is no other t in it.' },
  ],
  hidden: [
    { name: 'A single letter', in: { strip: 'k' }, breaks: 'Returning the whole strip. One letter has no smaller width, so the list is empty.', catches: ['Takes the whole strip when nothing else fits'] },
    { name: 'More than half the word', in: { strip: 'rorororo' }, breaks: 'Trying widths up to the middle only. The two pieces may share letters: 6 of 8 fit here.', catches: ['Tries only up to the middle'] },
    { name: 'Nothing fits', in: { strip: 'planet' }, breaks: 'Returning the full length, or a 0, when no width is clean. The list is empty then.', catches: ['Takes the whole strip when nothing else fits'] },
    { name: 'The ends agree, the middle does not', in: { strip: 'abcaxbxabxa' }, breaks: 'Looking only at the first and the last letter of the two pieces.', catches: ['Compares only the ends of the pieces'] },
    { name: 'A gap between two widths', in: { strip: 'tartar' }, breaks: 'Stopping at the first width that does not fit. Here 1 and 2 do not fit, but 3 does.', catches: ['Stops at the first width that does not fit'] },
    { name: 'The same from both sides', in: { strip: 'noon' }, breaks: 'Comparing the beginning with the ending read backwards. That always fits here, although only a width of 1 is right.', catches: ['Compares the ending backwards'] },
    { name: '300 letters, two kinds', size: 300, make: (r, n) => { const piece = r.word(Math.max(1, n >> 2), 'ab'); return { strip: piece.repeat(Math.ceil(n / piece.length) + 1).slice(0, n) } }, breaks: 'Every shortcut. One piece stands there four times, so the widths 75, 150 and 225 fit, and perhaps some small ones.', catches: ['Tries only up to the middle', 'Compares only the ends of the pieces', 'Stops at the first width that does not fit'] },
    { name: 'Largest size, one letter all through', size: 2000, make: (r, n) => ({ strip: 'e'.repeat(n) }), breaks: 'Leaving out widths above the middle. All 1,999 of them fit.', catches: ['Tries only up to the middle'] },
    { name: 'Largest size, letters by chance', size: 2000, make: (r, n) => ({ strip: r.word(n, 'abcdefghijklmnopqrstuvwxyz') }), breaks: 'Taking the whole strip when nothing else is found.' },
    { name: 'Largest size, one other letter inside', size: 2000, make: (r, n) => ({ strip: `${'e'.repeat(n >> 1)}f${'e'.repeat(n - (n >> 1) - 1)}` }), breaks: 'Looking only at the ends of the two pieces. Up to 999 letters everything fits, and from then on the f lies on an e.', catches: ['Compares only the ends of the pieces'] },
    { name: 'Largest size, one piece many times', size: 2000, make: (r, n) => ({ strip: 'abaab'.repeat(Math.ceil(n / 5)).slice(0, n) }), breaks: 'Stopping too early. Many widths fit, with gaps between them.', catches: ['Stops at the first width that does not fit', 'Tries only up to the middle', 'Compares the ending backwards'] },
  ],
  random: (r, n = r.int(1, 8)) => {
    const piece = r.word(r.int(1, Math.max(1, n)), r.pick(['ab', 'abc']))
    return { strip: r.chance(0.6) ? piece.repeat(n).slice(0, n) : r.word(n, 'ab') }
  },
  worst: (n) => ({ strip: 'e'.repeat(n) }),
  approaches: [{ code: { js: `
function cleanOverlaps(strip) {
  const table = [0], widths = [];                         //@ begin
  let width = 0;                                          //@ begin
  for (let i = 1; i < strip.length; i++) {
    while (width > 0 && strip[i] !== strip[width]) width = table[width - 1];  //@ shrink
    if (strip[i] === strip[width]) width++;               //@ grow
    table.push(width);                                    //@ grow
  }
  while (width > 0) {                                     //@ read
    widths.push(width);                                   //@ read
    width = table[width - 1];                             //@ read
  }
  return widths.reverse();                                //@ end
}
` } }],
}
