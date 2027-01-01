// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['strings', 'binary-search'],
  call: {
    name: 'writtenTwice',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 20000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'string',
  },
  examples: [
    { in: { text: 'startarts' }, out: 'tar', why: '“tar” stands at the places 1 to 3 and again at 4 to 6. “art” is doubled too, but begins later. “tart” also comes twice, but both use the t at place 4.' },
    { in: { text: 'bookkeeper' }, out: 'o', why: 'Only single letters are doubled: o, k and e. The o comes first.' },
    { in: { text: 'decide' }, out: '', why: '“de” comes twice, but there is a “ci” between the two.' },
    { in: { text: 'pompom' }, out: 'pom', why: 'The whole text is one piece and its copy. No doubled piece can be longer than half of the text.' },
  ],
  hidden: [
    { name: 'One letter', in: { text: 'm' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Two pieces of the same length', in: { text: 'titikoko' }, breaks: 'Code that returns the last one of several equally long pieces.', catches: ['Of equally long pieces returns the last one'] },
    { name: 'All letters equal, an odd number', in: { text: 'zzzzzzz' }, breaks: 'Code that lets the piece and its copy share letters.', catches: ['Lets the piece and its copy share letters'] },
    { name: 'The copy ends the text', in: { text: 'mnpqtoto' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'It begins between two posts', in: { text: 'abcdefgdefghi' }, breaks: 'Code that looks only at pieces that begin at a post.', catches: ['Looks only at pieces that begin at a post'] },
    { name: 'A longer one behind a shorter one', in: { text: 'aabcabcd' }, breaks: 'Code that looks only at pieces that begin at a post.', catches: ['Looks only at pieces that begin at a post'] },
    { name: 'The same piece four times', in: { text: 'lalalala' }, breaks: 'Code that lets the piece and its copy share letters.', catches: ['Lets the piece and its copy share letters'] },
    { name: 'One letter too few for a copy', in: { text: 'abcabx' }, breaks: 'Code that lets other letters stand between the two.', catches: ['Lets other letters stand between the two'] },
    { name: 'One wrong letter in the copy', in: { text: 'abcdeabcxe' }, breaks: 'Code that lets other letters stand between the two.', catches: ['Lets other letters stand between the two'] },
    { name: 'Three kinds of letters, nothing doubled', in: { text: 'cbacabcbabcacbacabcacbabcb' }, breaks: 'Code that lets other letters stand between the two.', catches: ['Lets other letters stand between the two'] },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Code that looks only at pieces that begin at a post.', catches: ['Looks only at pieces that begin at a post'], near: ['text-below-itself: python'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Lay the text below itself, moved by the length” runs out of time here in Python.', catches: ['text-below-itself: python'], near: ['text-below-itself: js'] },
  ],
  random(r, n = r.int(1, 10)) {
    if (n < 12) return { text: r.word(n, r.pick(['ab', 'abc', 'abc', 'abcd'])) }
    const size = r.int(2, Math.floor(n / 3)), start = r.int(0, n - 2 * size), kinds = r.pick(['abc', 'abcdefghijklmnopqrstuvwxyz'])
    const row = [...r.word(n, kinds)]
    for (let i = start; i < start + size; i++) row[i + size] = row[i]
    if (r.chance(0.3)) row[start + size + r.int(0, size - 1)] = 'q'
    return { text: row.join('') }
  },
  worst(n) {
    const odd = (x) => { let b = 0; for (; x; x >>= 1) b ^= x & 1; return b }
    return { text: range(0, n).map((i) => 'abc'[odd(i + 1) - odd(i) + 1]).join('') }
  },
  approaches: [{ code: { js: `
const PRIME = 1000000007, BASE = 31;
// A product of two remainders has up to 60 bits. Two parts keep it exact.
const times = (a, b) => (((a * (b >>> 16)) % PRIME) * 65536 + a * (b & 65535)) % PRIME;

function writtenTwice(text) {
  const n = text.length, prints = [0], power = [1];
  for (let i = 0; i < n; i++) {
    prints.push((prints[i] * BASE + text.charCodeAt(i)) % PRIME);   //@ prints
    power.push((power[i] * BASE) % PRIME);
  }

  function agree(p, q, most, back) {
    let low = 0, high = most;
    while (low < high) {
      const count = (low + high + 1) >> 1;
      const a = back ? p - count : p, b = back ? q - count : q;
      const one = prints[a + count] - times(prints[a], power[count]);
      const two = prints[b + count] - times(prints[b], power[count]);
      if ((one - two) % PRIME === 0) low = count;
      else high = count - 1;
    }
    return low;
  }

  for (let size = n >> 1; size > 0; size--) {             //@ length
    for (let p = 0; p + size < n; p += size) {
      const q = p + size;
      if (text[p] !== text[q]) continue;                  //@ differ
      const left = agree(p, q, Math.min(p, size), true);  //@ left
      const right = agree(p, q, Math.min(n - q, size), false);   //@ right
      if (left + right >= size) {
        return text.slice(p - left, p - left + size);     //@ found
      }
    }
  }
  return '';                                              //@ none
}
` } }],
}
