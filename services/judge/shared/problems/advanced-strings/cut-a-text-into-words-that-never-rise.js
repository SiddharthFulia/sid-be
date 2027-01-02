// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const grown = (n) => { let a = 'b', b = 'ab'; while (b.length < n) [a, b] = [b, b + a]; return b.slice(0, n) }
export default {
  level: 'hard',
  sections: ['greedy', 'strings'],
  call: {
    name: 'cutTrain',
    takes: { wagons: { type: 'string', label: 'Letters on the wagons', least: 1, upTo: 200000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int[]',
  },
  examples: [
    { in: { wagons: 'anagram' }, out: [2, 5], why: 'The words are “an” and “agram”. Both are simple, and “agram” comes before “an”. The cut “an”, “a”, “gram” is wrong, because “gram” is larger than “a”.' },
    { in: { wagons: 'cocoa' }, out: [2, 2, 1], why: '“co”, “co” and “a”. The piece “coco” is not simple: its ending “co” comes before it.' },
    { in: { wagons: 'abacus' }, out: [6], why: 'The whole train is one simple word. All its endings are larger, also “acus”.' },
  ],
  hidden: [
    { name: 'One wagon', in: { wagons: 'w' }, breaks: 'Code that closes a word only when a smaller letter comes. Here none comes.' },
    { name: 'The rest is looked at again', in: { wagons: 'dodder' }, breaks: 'Cutting off the rest behind the copies as a word of its own. “do” is final when the third d comes, but the second d is the beginning of “dder”.', catches: ['Cuts off the rest as a word of its own'] },
    { name: 'The first letter comes again', in: { wagons: 'gigolo' }, breaks: 'Beginning a new word whenever the first letter comes again. “gigolo” is one simple word.', catches: ['Looks only at the first letter of the word'] },
    { name: 'A copy that breaks late', in: { wagons: 'abcabca' }, breaks: 'Putting equal copies into one word, or losing the last letter. “abc” stands there twice, and an a is left over.', catches: ['Puts equal copies into one word', 'Forgets the rest at the end'] },
    { name: 'Letters that only fall', in: { wagons: 'spoke' }, breaks: 'Waiting for a letter that makes a longer word. Here each one is smaller than the one before, so every wagon is a word.' },
    { name: 'A fall inside a word', in: { wagons: 'acbab' }, breaks: 'Cutting wherever a letter falls. “acb” is simple, although b is smaller than c.', catches: ['Starts a new word at every letter that falls'] },
    { name: '200 wagons with two letters', size: 200, make: (r, n) => ({ wagons: r.word(n, 'ab') }), breaks: 'Any slip with the second finger. With two letters, beginnings of a copy break off all the time.', catches: ['Cuts off the rest as a word of its own', 'Looks only at the first letter of the word', 'Starts a new word at every letter that falls'] },
    { name: 'Largest size, one letter all through', size: 200000, make: (r, n) => ({ wagons: 'e'.repeat(n) }), want: ({ wagons }) => range(0, wagons.length).map(() => 1), breaks: 'Comparing endings letter by letter. Each one is the beginning of the one before, and that shows only at the last wagon.', catches: ['longest-simple-word-first', 'smallest-ending-so-far', 'Puts equal copies into one word'] },
    { name: 'Largest size, a larger letter at the end', size: 200000, make: (r, n) => ({ wagons: `${'e'.repeat(n - 1)}f` }), want: ({ wagons }) => [wagons.length], breaks: 'Cutting too early. The last wagon makes one word out of 199,999 single ones.', catches: ['smallest-ending-so-far', 'Looks only at the first letter of the word'], near: ['longest-simple-word-first'] },
    { name: 'Largest size, copies and a rest', size: 200000, make: (r, n) => { const long = Math.max(1, n >> 2), word = `${'a'.repeat(long)}b`, whole = Math.floor((n - 1) / word.length); return { wagons: word.repeat(whole) + 'a'.repeat(n - whole * word.length) } }, want: ({ wagons }) => { const size = wagons.indexOf('b') + 1 || 1, whole = Math.floor(wagons.length / size); return [...range(0, whole).map(() => size), ...range(whole * size, wagons.length).map(() => 1)] }, breaks: 'Going back to the front of the open stretch for each letter of the rest. Behind three copies of 50,001 wagons stand 49,997 letters a.', catches: ['longest-simple-word-first', 'smallest-ending-so-far: python, js', 'Forgets the rest at the end'], near: ['smallest-ending-so-far: java, cpp'] },
    { name: 'Largest size, two letters by chance', size: 200000, make: (r, n) => ({ wagons: r.word(n, 'ab') }), breaks: 'Trying all lengths for the next word. The second word already can have 200,000 of them.', catches: ['longest-simple-word-first', 'Cuts off the rest as a word of its own'] },
    { name: 'Largest size, a word that grows', size: 200000, make: (r, n) => ({ wagons: grown(n) }), breaks: 'Trying all lengths for the next word. Each stretch of this train comes back a little later with another end.', catches: ['longest-simple-word-first', 'Cuts off the rest as a word of its own'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ wagons: r.word(n, r.pick(['ab', 'ab', 'abc', 'abcd'])) }),
  worst: (n) => ({ wagons: 'e'.repeat(n) }),
  approaches: [{ code: { js: `
function cutTrain(wagons) {
  const n = wagons.length, lengths = [];                  //@ begin
  let start = 0;                                          //@ begin
  while (start < n) {
    let back = start, front = start + 1;                  //@ open
    while (front < n && wagons[back] <= wagons[front]) {
      if (wagons[back] < wagons[front]) back = start;     //@ larger
      else back++;                                        //@ equal
      front++;                                            //@ larger equal
    }
    const size = front - back;                            //@ cut
    while (start <= back) {                               //@ cut
      lengths.push(size);                                 //@ cut
      start += size;                                      //@ cut
    }
  }
  return lengths;                                         //@ end
}
` } }],
}
