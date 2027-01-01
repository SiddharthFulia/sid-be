// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['hashing'],
  call: {
    name: 'hidingPlaces',
    takes: {
      belt: { type: 'string', label: 'Belt', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 100000, most: 10 },
      word: { type: 'string', label: 'Word', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 50000, most: 10 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { belt: 'nosoonsnoo', word: 'soon' }, out: [0, 2, 3, 6], why: '“noso”, “soon”, “oons” and “snoo” each have one s, one n and two o. “onsn” at place 4 has the same three kinds of letters, but only one o.' },
    { in: { belt: 'eeee', word: 'ee' }, out: [0, 1, 2], why: 'The arm may grab at every place that has another e behind it. The three grabs overlap, and each of them counts.' },
    { in: { belt: 'acbbca', word: 'bb' }, out: [2], why: 'Two b lie side by side only once. The letters a and c stand on either side of b in the alphabet, but together they do not make two of them.' },
    { in: { belt: 'am', word: 'mama' }, out: [], why: 'The belt has fewer letters than the word, so nothing fits.' },
  ],
  cases: [
    { name: 'The whole belt is the word', in: { belt: 'stone', word: 'notes' } },
    { name: 'A word of one letter', in: { belt: 'banana', word: 'a' } },
    { name: 'The right kinds, the wrong number', in: { belt: 'abbabb', word: 'aab' } },
    { name: 'Neighbours in the alphabet', in: { belt: 'bdcccb', word: 'ccc' } },
    { name: 'Every place overlaps the next', in: { belt: 'abababa', word: 'ab' } },
    { name: 'Only at the very end', in: { belt: 'bbbbcab', word: 'abc' } },
    { name: 'A foreign letter in the middle', in: { belt: 'abcxcba', word: 'cab' } },
    { name: 'One letter short', in: { belt: 'tea', word: 'team' } },
    { name: 'All 26 letters', in: { belt: 'zyxwvutsrqponmlkjihgfedcbazy', word: 'abcdefghijklmnopqrstuvwxyz' } },
    { name: 'The text is shorter than the word', in: { belt: 'a', word: 'ab' } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 10)) => {
    const letters = r.pick(['ab', 'abc', 'abc', 'abcd']), belt = r.word(n, n > 10 ? 'ab' : letters), m = n > 10 ? n >> 3 : r.int(1, Math.min(4, n)), at = r.int(0, n - m)
    return { belt, word: n <= 10 && r.chance(0.3) ? r.word(m, letters) : r.shuffle([...belt.slice(at, at + m)]).join('') }
  },
  worst: (n) => ({ belt: 'e'.repeat(n), word: 'e'.repeat(Math.max(1, n >> 1)) }),
  approaches: [{ code: { js: `
function hidingPlaces(belt, word) {
  const supply = {}, places = [];
  for (const c of word) supply[c] = (supply[c] ?? 0) + 1;   //@ begin
  let left = 0;
  for (let right = 0; right < belt.length; right++) {
    const letter = belt[right];
    supply[letter] = (supply[letter] ?? 0) - 1;    //@ take
    while (supply[letter] < 0) {                   //@ drop
      supply[belt[left]]++;                        //@ drop
      left++;                                      //@ drop
    }
    if (right - left + 1 === word.length) places.push(left);   //@ hit
  }
  return places;                                   //@ end
}
` } }],
}
