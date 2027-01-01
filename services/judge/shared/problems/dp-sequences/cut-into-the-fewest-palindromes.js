// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['dp-grids'],
  call: {
    name: 'fewestPieces',
    takes: { garland: { type: 'string', label: 'Garland', least: 1, upTo: 1500, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int',
  },
  examples: [
    { in: { garland: 'aabbbcb' }, out: 3, why: 'aa, bb and bcb. Whoever cuts off bbb, the longest piece behind the aa, needs four: aa, bbb, c, b.' },
    { in: { garland: 'abccba' }, out: 1, why: 'The whole garland looks the same from both sides, so nothing is cut.' },
    { in: { garland: 'abca' }, out: 4, why: 'It begins and ends with a, but b and c in between are different. No piece has more than one flag.' },
  ],
  cases: [
    { name: 'One flag', in: { garland: 'z' } },
    { name: 'Two different flags', in: { garland: 'az' } },
    { name: 'All alike', in: { garland: 'aaaaaaaa' } },
    { name: 'A long piece in the middle is a trap', in: { garland: 'aabaca' } },
    { name: 'A long piece at the front is a trap', in: { garland: 'abbacab' } },
    { name: 'Only pairs', in: { garland: 'aabbccdd' } },
    { name: 'The same three flags twice', in: { garland: 'abcabc' } },
    { name: 'Three words that mirror', in: { garland: 'racecarannakayak' } },
    { name: 'Trap at the end', in: { garland: 'bcbbbaa' } },
  ],
  large: [200, 1500],
  random(r, n = null) {
    if (!n) return { garland: r.word(r.int(1, 9), r.pick(['ab', 'abc', 'aabc', 'abcd'])) }
    let garland = ''
    while (garland.length < n) {
      const half = r.word(r.int(1, 30), 'abc')
      garland += half + [...half].reverse().join('').slice(r.int(0, 1))
    }
    return { garland: garland.slice(0, n) }
  },
  worst: (n) => ({ garland: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function fewestPieces(garland) {
  const n = garland.length;
  const pieces = Array.from({ length: n + 1 }, (_, i) => i);   //@ begin
  for (let middle = 0; middle < n; middle++) {
    for (const first of [middle - 1, middle]) {
      let left = first, right = middle;
      while (left >= 0 && right < n && garland[left] === garland[right]) {   //@ grow
        pieces[right + 1] = Math.min(pieces[right + 1], pieces[left] + 1);   //@ grow better
        left--;
        right++;
      }
    }
  }
  return pieces[n];                                  //@ end
}
` } }],
}
