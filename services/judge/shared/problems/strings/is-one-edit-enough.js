// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const without = (text, place) => text.slice(0, place) + text.slice(place + 1)
export default {
  level: 'medium',
  call: {
    name: 'oneEditEnough',
    takes: {
      word: { type: 'string', label: 'First word', least: 0, upTo: 20000, most: 8 },
      other: { type: 'string', label: 'Second word', least: 0, upTo: 20000, most: 8 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { word: 'stream', other: 'steam' }, out: true, why: 'Without the r, “stream” is “steam”. All letters behind it move up by one place.' },
    { in: { word: 'form', other: 'from' }, out: false, why: 'The letters are the same, but o and r have changed places. That takes two edits.' },
    { in: { word: 'card', other: 'card' }, out: true, why: 'Nothing has to be changed, and that is less than one edit.' },
    { in: { word: 'plan', other: 'planet' }, out: false, why: 'Two letters are missing at the end, so one edit is not enough.' },
  ],
  cases: [
    { name: 'Both empty', in: { word: '', other: '' } },
    { name: 'One letter from nothing', in: { word: '', other: 'a' } },
    { name: 'Two letters from nothing', in: { word: 'ab', other: '' } },
    { name: 'First letter replaced', in: { word: 'hand', other: 'sand' } },
    { name: 'One letter put in front', in: { word: 'lack', other: 'black' } },
    { name: 'One letter taken off the end', in: { word: 'cart', other: 'car' } },
    { name: 'A double letter', in: { word: 'hoping', other: 'hopping' } },
    { name: 'The first letter moved to the end', in: { word: 'spot', other: 'pots' } },
    { name: 'Removed and replaced', in: { word: 'stream', other: 'stead' } },
    { name: 'Lengths far apart', in: { word: 'k'.repeat(150), other: 'k' } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(0, 7)) {
    const word = r.word(n, 'abc')
    let other = word
    for (let edits = r.pick([0, 1, 1, 1, 2, 2, 3]); edits; edits--) {
      const at = r.int(0, other.length), kind = r.int(0, 2), x = r.pick([...'abc'])
      if (kind === 0 && other.length < Math.max(8, n)) other = other.slice(0, at) + x + other.slice(at)
      else if (kind === 1) other = without(other, at)
      else other = other.slice(0, at) + (at < other.length ? x : '') + other.slice(at + 1)
    }
    return { word, other }
  },
  worst: (n) => ({ word: `${'a'.repeat(Math.max(0, n - 2))}bc`.slice(0, n), other: `${'a'.repeat(Math.max(0, n - 2))}cb`.slice(0, n) }),
  approaches: [{ code: { js: `
function oneEditEnough(word, other) {
  const [longer, shorter] = word.length >= other.length ? [word, other] : [other, word];
  const n = longer.length, m = shorter.length;
  if (n - m > 1) return false;                                  //@ length too-far
  let place = 0;
  while (place < m && longer[place] === shorter[place]) {       //@ equal
    place++;                                                    //@ equal
  }
  let j = n === m ? place + 1 : place;                          //@ skip
  for (let i = place + 1; i < n; i++, j++) {
    if (longer[i] !== shorter[j]) return false;                 //@ rest second
  }
  return true;                                                  //@ end
}
` } }],
}
