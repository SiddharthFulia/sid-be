// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LIMIT = 1000000007
const fibonacci = (n) => { let a = 'a', b = 'ab'; while (b.length < n) [a, b] = [b, b + a]; return b.slice(0, n) }
const unweave = (woven) => [...woven].filter((_, i) => i % 2 === 0).join('') + [...woven].filter((_, i) => i % 2).reverse().join('')
const ring = (r, n, longest, letters) => {
  let left = '', right = ''
  while (2 * left.length + 2 <= n) { const verse = r.word(Math.min(r.int(1, longest), (n >> 1) - left.length), letters); left += verse; right = verse + right }
  return left + (n % 2 ? r.pick([...letters]) : '') + right
}
const QUICK = `
function ringPoems(lines) {
  const M = 1000000007, n = lines.length, woven = [];
  for (let i = 0; i < n >> 1; i++) woven.push(lines[i], lines[n - 1 - i]);  //@ weave
  const size = [-1, 0], link = [0, 0], go = [new Map(), new Map()];
  const step = [0, 0], jump = [0, 0], part = [0, 0];
  const ways = new Array(woven.length + 1).fill(0);       //@ weave
  ways[0] = 1;                                            //@ weave
  let best = 1, total = 1;

  for (let i = 0; i < woven.length; i++) {
    const x = woven[i];
    while (i <= size[best] || woven[i - size[best] - 1] !== x) best = link[best];  //@ search
    if (!go[best].has(x)) {                               //@ search
      let inner = 1;
      if (best > 0) {
        inner = link[best];
        while (woven[i - size[inner] - 1] !== x) inner = link[inner];
        inner = go[inner].get(x);
      }
      const card = size.length;
      size.push(size[best] + 2);                          //@ search
      link.push(inner);                                   //@ search
      step.push(size[card] - size[inner]);                //@ search
      jump.push(step[card] === step[inner] ? jump[inner] : inner);  //@ search
      part.push(0);
      go.push(new Map());
      go[best].set(x, card);
    }
    best = go[best].get(x);                               //@ search

    let here = 0;
    for (let v = best; v > 1; v = jump[v]) {              //@ series
      part[v] = ways[i + 1 - size[jump[v]] - step[v]];    //@ series
      if (jump[v] !== link[v]) part[v] += part[link[v]];  //@ series
      here += part[v];                                    //@ series
    }
    if (i % 2 === 1) {                                    //@ place
      ways[i + 1] = here % M;                             //@ place
      total += ways[i + 1];                               //@ place
    }
  }
  return total % M;                                       //@ end
}
`
export default {
  level: 'very hard',
  sections: ['two-pointers', 'dp-sequences'],
  call: {
    name: 'ringPoems',
    takes: { lines: { type: 'string', label: 'Lines', least: 1, upTo: 200000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int',
  },
  examples: [
    { in: { lines: 'aabaa' }, out: 4, why: 'The four ways are aabaa, a|aba|a, aa|b|aa and a|a|b|a|a.' },
    { in: { lines: 'abaaba' }, out: 5, why: 'Besides abaaba, a|baab|a and a|b|aa|b|a there are two ways without a verse in the middle: aba|aba and a|b|a|a|b|a.' },
    { in: { lines: 'abba' }, out: 3, why: 'These are abba, a|bb|a and a|b|b|a. The cut ab|ba is wrong: the verse “ab” comes again as “ba”.' },
  ],
  hidden: [
    { name: 'One line', in: { lines: 'x' }, breaks: 'Looking for a pair where there is none. The poem is one verse, and that is one way.' },
    { name: 'Two equal lines', in: { lines: 'oo' }, breaks: 'Demanding a verse in the middle. “oo” and “o|o” are both ways.', catches: ['Always wants a verse in the middle'] },
    { name: 'Nothing agrees', in: { lines: 'abcd' }, breaks: 'Starting from 0. The poem as one verse counts, also if its ends differ.' },
    { name: 'Six equal lines', in: { lines: 'eeeeee' }, breaks: 'Taking only the shortest verse each time, or letting the two verses lie over each other.', catches: ['Takes only the shortest verse each time', 'Lets the two verses overlap', 'Always wants a verse in the middle'] },
    { name: 'Long verses without a middle', in: { lines: 'tomtom' }, breaks: 'Comparing line by line from the two ends. The first line is a t, the last an m, and still “tom” comes twice.', catches: ['Turns the second verse round', 'Always wants a verse in the middle'] },
    { name: 'A verse that reads the same backwards', in: { lines: 'abacaba' }, breaks: 'Turning the second verse round. Here it makes a difference for “ab” and “ba”, but not for “aba”.', catches: ['Turns the second verse round', 'Takes only the shortest verse each time'] },
    { name: 'Odd palindromes in the woven text', in: { lines: 'aaabaaa' }, breaks: 'Counting woven palindromes of odd length. Three equal letters in a row are no verse at both ends.', catches: ['Counts odd palindromes of the woven text'] },
    { name: '41 lines, short verses', size: 41, make: (r, n) => ({ lines: ring(r, n, 3, 'ab') }), breaks: 'Every rule that leaves out a length, or takes one that does not fit.', catches: ['Counts odd palindromes of the woven text', 'Takes only the shortest verse each time', 'Turns the second verse round'] },
    { name: '60 lines, longer verses', size: 60, make: (r, n) => ({ lines: ring(r, n, 8, 'ab') }), breaks: 'Missing the long verses. They can begin with a shorter one that fits as well.', catches: ['Takes only the shortest verse each time', 'Turns the second verse round', 'Always wants a verse in the middle'] },
    { name: 'Largest size, equal lines', size: 200000, make: (r, n) => ({ lines: 'a'.repeat(n) }), want: ({ lines }) => { let all = 1; for (let i = 0; i < lines.length >> 1; i++) all = (2 * all) % LIMIT; return all }, breaks: 'Going through all palindromes that end at a letter, up to 200,000 of them. And numbers with 30,000 digits.', catches: ['every-border-of-the-rest', 'Takes the remainder only at the end'] },
    { name: 'Largest size, two lines in turn', size: 200000, make: (r, n) => ({ lines: 'ab'.repeat(n).slice(0, n & ~1) }), breaks: 'Going through all borders of what is left, again for each place.', catches: ['every-border-of-the-rest', 'Takes the remainder only at the end'] },
    { name: 'Largest size, runs of equal lines', size: 200000, make: (r, n) => ({ lines: unweave(`${'a'.repeat(498)}bb`.repeat(Math.ceil(n / 500)).slice(0, n & ~1)) }), breaks: 'Series that stop and begin again. The sum of one series must not be added to another.', catches: ['every-border-of-the-rest', 'Takes the remainder only at the end'] },
    { name: 'Largest size, woven words of Fibonacci', size: 200000, make: (r, n) => ({ lines: unweave(fibonacci(n & ~1)) }), breaks: 'Many series at one place. In this text there are more of them than in any of the others here.', catches: ['every-border-of-the-rest'] },
    { name: 'Largest size, lines by chance', size: 200000, make: (r, n) => ({ lines: ring(r, n, 6, 'ab') }), breaks: 'Keeping the sum of a series from a place where it did not stand one step earlier.', catches: ['every-border-of-the-rest'] },
  ],
  random(r, n = r.int(1, 9)) {
    return { lines: r.chance(0.3) ? r.word(n, 'ab') : ring(r, n, 3, r.pick(['ab', 'ab', 'abc'])) }
  },
  worst: (n) => ({ lines: 'a'.repeat(n) }),
  approaches: [{ code: { js: QUICK } }],
}
