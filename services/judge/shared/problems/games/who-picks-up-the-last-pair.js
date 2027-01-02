// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
function nest(half) {
  const left = upTo(half).map((i) => (i % 2 ? 'b' : 'a'))
  return left.join('') + left.toReversed().join('')
}
export default {
  level: 'easy',
  sections: ['strings', 'stacks-and-queues'],
  call: {
    name: 'miaWins',
    takes: { socks: { type: 'string', label: 'Socks on the line', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 200000, most: 10 } },
    gives: 'bool',
  },
  examples: [
    { in: { socks: 'rbbryyr' }, out: true, why: 'Mia takes b and b. Now two r hang side by side, and Jan takes them. Mia gets y and y, and a single r is left. Jan finds no pair.' },
    { in: { socks: 'uvvuw' }, out: false, why: 'Mia can only take v and v. That brings the two u together for Jan, and the w alone is no pair.' },
    { in: { socks: 'pqrqp' }, out: false, why: 'No two neighbours have the same colour. Mia cannot take anything and has lost at once.' },
  ],
  hidden: [
    { name: 'A single sock', in: { socks: 'k' }, breaks: 'Comparing with a neighbour that is not there. Mia has nothing to take and loses.' },
    { name: 'Three of a colour', in: { socks: 'ggg' }, breaks: 'Counting two pairs, the first with the second and the second with the third. The sock in the middle can only be taken once.', catches: ['Counts neighbours that are equal'] },
    { name: 'Four of a colour', in: { socks: 'hhhh' }, breaks: 'Believing that Mia wins as soon as she can take a pair. Jan gets the second one, and that is the last.', catches: ['Mia wins if there is a pair'] },
    { name: 'Two colours in turn', in: { socks: 'mnmnmnm' }, breaks: 'Counting the socks of each colour. There are four m and three n, but never two alike side by side.', catches: ['Counts the socks of each colour', 'Assumes that no sock is left over'] },
    { name: 'A new pair at the gap', in: { socks: 'kgbbgt' }, breaks: 'Counting only the pairs that hang there at the start. The two g meet when the b are gone.', catches: ['Counts only the pairs at the start'] },
    { name: 'Most of them stay', in: { socks: 'ffhkt' }, breaks: 'Halving the number of socks. Three of these five never find a partner.', catches: ['Assumes that no sock is left over'] },
    { name: 'Two nests side by side', in: { socks: 'cwwcxqssqx' }, breaks: 'Going back only one step after a pair is gone. On the right, three pairs open one after the other.', catches: ['Counts only the pairs at the start'] },
    { name: 'Seven of a colour', in: { socks: 'zzzzzzz' }, breaks: 'Counting each sock with both of its neighbours. That gives six pairs, but there are only three.', catches: ['Counts neighbours that are equal'] },
    { name: 'Far apart, never together', in: { socks: 'dabbcd' }, breaks: 'Thinking that the two d find each other at the end. Between them a and c are left, and they do not fit.', catches: ['Counts the socks of each colour'] },
    { name: 'Three thousand socks', size: 3000, make: (r, n) => ({ socks: r.word(n, 'rgb') }), breaks: 'A slip that only long rows show, for example when many pairs open one after the other.' },
    { name: 'Most socks, a nest and two single ones', size: 200000, make: (r, n) => ({ socks: nest(Math.max(1, (n >> 1) - 1)) + 'yz' }), want: ({ socks }) => ((socks.length - 2) >> 1) % 2 === 1, breaks: 'Beginning the search at the left end again after each pair. The next one is always in the middle, 99,999 times.', catches: ['play-it-out: js, python'], near: ['play-it-out: java, cpp'] },
    { name: 'Most socks, all alike', size: 200000, make: (r, n) => ({ socks: 'e'.repeat(n) }), want: ({ socks }) => (socks.length >> 1) % 2 === 1, breaks: 'Trying every way to play. There are far too many, and all of them take 100,000 pairs.', catches: ['Mia wins if there is a pair', 'Counts neighbours that are equal'], near: ['play-it-out'] },
    { name: 'Most socks, by chance', size: 200000, make: 'random', breaks: 'Pushing 200,000 socks together by hand for each pair. With few colours there are very many pairs.', near: ['play-it-out'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ socks: r.word(n, n > 9 ? 'rgbw' : r.pick(['rg', 'rgb'])) }),
  worst: (n) => ({ socks: nest(Math.max(1, n >> 1)) }),
  approaches: [{ code: { js: `
function miaWins(socks) {
  const left = [];                       //@ begin
  let pairs = 0;                         //@ begin
  for (const sock of socks) {
    if (left.length > 0 && left[left.length - 1] === sock) {   //@ look
      left.pop();                        //@ pair
      pairs++;                           //@ pair
    } else {
      left.push(sock);                   //@ wait
    }
  }
  return pairs % 2 === 1;                //@ end
}
` } }],
}
