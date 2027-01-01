// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const row = (n) => '()'.repeat(n)
const WAYS = [1], FIRST = [0, 1]
for (let s = 1; s <= 30; s++) { WAYS[s] = range(0, s).reduce((sum, i) => sum + WAYS[i] * WAYS[s - 1 - i], 0); FIRST[s + 1] = FIRST[s] + WAYS[s] }
const LAST = 5175497420902740
export default {
  level: 'hard',
  sections: ['number-theory'],
  call: {
    name: 'catalogueCode',
    takes: { number: { type: 'long', label: 'Number in the catalogue', min: 1, max: LAST, most: 64 } },
    gives: 'string',
  },
  examples: [
    { in: { number: 17 }, out: '((()))()', why: 'Shapes with four joints begin at number 9. Numbers 9 to 13 have nothing on the left hook, 14 and 15 one joint, 16 and 17 two. In 16 these two are ()(), in 17 they are (()).' },
    { in: { number: 43 }, out: '(()())(())', why: 'Five joints, two on each side. Number 42 has ()() on both hooks. In number 43 the left part is still the same, and the right one has moved on to (()).' },
    { in: { number: 5 }, out: '()(())', why: 'Number 4 is ()()(), three joints that all hang to the right. In number 5 the third one hangs on the left hook of the second.' },
  ],
  hidden: [
    { name: 'The smallest number', in: { number: 1 }, breaks: 'Going on although both hooks are empty. Number 1 is a single joint, and number 0 is written as nothing.' },
    { name: 'Two joints, the second way', in: { number: 3 }, breaks: 'The second shape with two joints hangs on the left. Whoever lets the right part decide first turns the two around.', catches: ['Lets the right part count more'] },
    { name: 'Three joints, the third way', in: { number: 6 }, breaks: 'Two shapes of its size come before it, and the first group has just two. With `>` in place of `>=` that group is never left.', catches: ['Stays in a group that is used up'] },
    { name: 'The first one with four joints', in: { number: 9 }, breaks: 'Nothing of its size comes before it, so quotient and remainder are 0. If the first number of each size is not added, both hooks stay empty.', catches: ['Takes the place in a group for a number'] },
    { name: 'The last one with four joints', in: { number: 22 }, breaks: 'The last of 5 left parts, with an empty right hook. Dividing by 5 instead of 1 sends the place to the wrong side.', catches: ['Divides by the shapes of the left part'] },
    { name: 'Three below the left hook', in: { number: 18 }, breaks: 'Three joints on the left come last, even if they all hang to the right there. Read as a word, this code would stand before ((()))().', catches: ['Sorts the codes like words'] },
    { name: 'One on the left, three on the right', in: { number: 39 }, breaks: 'One joint on the left has a single shape, three on the right have 5. The place belongs to the right part alone.', catches: ['Divides by the shapes of the left part', 'Takes the place in a group for a number'] },
    { name: 'Three on the left, two on the right', in: { number: 136 }, breaks: 'Five left parts with two right ones each, so every left part comes twice in a row. This is the third left part with the second right one.', catches: ['Divides by the shapes of the left part', 'Lets the right part count more'] },
    { name: 'More than 32 bits can hold', size: 8987427467, make: (r, n) => ({ number: n }), want: () => row(21), breaks: 'Almost nine billion, the first shape with 21 joints. A 32-bit number can\'t hold it, and turning shape into shape needs nine billion turns.', catches: ['from-one-to-the-next'] },
    { name: 'All thirty to the right', size: 1360510918810437, make: (r, n) => ({ number: n }), want: () => row(30), breaks: 'The first shape of the largest size. The place is 0 all the way down, and each right hook gets the first number of its size.', catches: ['from-one-to-the-next', 'Takes the place in a group for a number'] },
    { name: 'Left and right in turn', size: 4381994045194489, make: (r, n) => ({ number: n }), breaks: 'The chain swings from side to side, so the quotient is large, then the remainder. Cut down to 32 bits, the very first quotient is wrong.', catches: ['from-one-to-the-next', 'Cuts the decimals off with | 0'] },
    { name: 'Evenly spread', size: 3280968310515808, make: (r, n) => ({ number: n }), breaks: 'Fifteen joints on one side, fourteen on the other, and so on down. Millions of left parts meet millions of right ones, and only the right divisor parts them.', catches: ['from-one-to-the-next', 'Divides by the shapes of the left part'] },
    { name: 'Large number, by chance', size: LAST, make: 'random', breaks: 'A number in the upper half of the catalogue. Counting up to it one by one would take years.', catches: ['from-one-to-the-next', 'Sorts the codes like words'] },
    { name: 'The last one with thirty joints', size: LAST, make: (r, n) => ({ number: n }), want: () => '('.repeat(30) + ')'.repeat(30), breaks: '29 joints on the left, below them 28, down to none. The first quotient has 16 digits and doesn\'t survive being cut to 32 bits.', catches: ['from-one-to-the-next', 'Cuts the decimals off with | 0', 'Stays in a group that is used up'] },
  ],
  random: (r, n) => ({ number: n ? r.int(Math.ceil(n / 2), n) : r.int(1, 64) }),
  worst: (n) => ({ number: n }),
  approaches: [{ code: { js: `
function catalogueCode(number) {
  const ways = [1], first = [0, 1];
  let size = 0;
  while (first[size + 1] <= number) {
    size++;
    ways[size] = 0;
    for (let i = 0; i < size; i++) ways[size] += ways[i] * ways[size - 1 - i];
    first[size + 1] = first[size] + ways[size];                     //@ count
  }
  const write = (number) => {
    if (number === 0) return '';
    let joints = 1;
    while (first[joints + 1] <= number) joints++;
    let place = number - first[joints];                             //@ size
    let a = 0, b = joints - 1;
    while (place >= ways[a] * ways[b]) {
      place -= ways[a] * ways[b];                                   //@ skip
      a++;
      b--;
    }
    const left = first[a] + Math.floor(place / ways[b]);            //@ split
    const right = first[b] + place % ways[b];                       //@ split
    return '(' + write(left) + ')' + write(right);                  //@ write
  };
  return write(number);                                             //@ end
}
` } }],
}
