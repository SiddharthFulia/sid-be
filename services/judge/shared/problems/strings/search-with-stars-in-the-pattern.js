// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'medium',
  call: {
    name: 'hasPassage',
    takes: {
      text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      pattern: { type: 'string', label: 'Pattern', least: 1, upTo: 25000, most: 9, letters: 'a-z*', lettersSay: 'only small letters and *' },
    },
    gives: 'bool',
  },
  examples: [
    { in: { text: 'bananabun', pattern: 'b*anab*n' }, out: true, why: 'Read it as b, an, anab, u, n. The first star stands for “an”, the second one for “u”.' },
    { in: { text: 'lemontea', pattern: 'tea*lemon' }, out: false, why: 'Both pieces are there, but “tea” comes behind “lemon” and not in front of it.' },
    { in: { text: 'tomato', pattern: 'tom*mato' }, out: false, why: 'Both pieces would need the same m. A letter can be used only once.' },
    { in: { text: 'carpet', pattern: 'ar*pe' }, out: true, why: 'The star stands for nothing here. The c and the t are left over, and that is allowed.' },
  ],
  cases: [
    { name: 'Only a star', in: { text: 'k', pattern: '*' } },
    { name: 'No star at all', in: { text: 'window', pattern: 'ind' } },
    { name: 'Stars at both ends, two side by side', in: { text: 'garden', pattern: '**ard*' } },
    { name: 'Two pieces want the same letter', in: { text: 'level', pattern: 'lev*vel' } },
    { name: 'The pieces are longer than the text', in: { text: 'aaa', pattern: 'aa*aa' } },
    { name: 'The first place is the only good one', in: { text: 'abcab', pattern: 'ab*c' } },
    { name: 'Two equal pieces side by side', in: { text: 'cocoa', pattern: 'co*co' } },
    { name: 'A piece begins in a false start', in: { text: 'baaab', pattern: 'b*aab' } },
    { name: 'Falling back twice at one letter', in: { text: 'aabaa', pattern: 'aaa' } },
    { name: 'A false start that keeps nothing', in: { text: 'aabaacabaacd', pattern: 'aabaacd' } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const long = n ?? r.int(1, 9), text = r.word(long, n ? 'aaab' : 'ab')
    const parts = []
    let at = r.int(0, Math.min(2, long - 1))
    while (at < long && parts.join('*').length < Math.min(n ? 25000 : 8, long) - 6) { const size = r.int(1, n ? 12 : 3); parts.push(text.slice(at, at + size)); at += size + r.int(0, n ? 20 : 2) }
    if (!parts.length) parts.push(r.word(r.int(1, 3), 'ab'))
    if (r.chance(0.4)) parts.push(r.word(n ? 30 : 2, 'ab'))
    if (!n && r.chance(0.3)) parts.reverse()
    return { text, pattern: `${r.chance(0.2) ? '*' : ''}${parts.join('*')}`.slice(0, n ? 25000 : 8) }
  },
  worst: (n) => ({ text: 'a'.repeat(n), pattern: `${'a'.repeat(Math.max(0, (n >> 1) - 1))}b` }),
  approaches: [{ code: { js: `
function bordersOf(part) {
  const border = new Array(part.length).fill(0);
  for (let i = 1, k = 0; i < part.length; i++) {
    while (k > 0 && part[i] !== part[k]) k = border[k - 1];
    if (part[i] === part[k]) k++;
    border[i] = k;
  }
  return border;
}

function hasPassage(text, pattern) {
  let i = 0;
  for (const part of pattern.split('*')) {
    const border = bordersOf(part);                  //@ table
    let k = 0;                                       //@ table
    while (k < part.length) {
      if (i === text.length) return false;           //@ none
      while (k > 0 && text[i] !== part[k]) {         //@ back
        k = border[k - 1];                           //@ back
      }
      if (text[i] === part[k]) k++;                  //@ fit grow
      i++;
    }
  }
  return true;                                       //@ end
}
` } }],
}
