// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'firstWishes',
    takes: { head: { type: 'list', label: 'Songs in the order of the wishes', min: 1, max: 1000000000, least: 0, upTo: 100000, most: 9 } },
    gives: 'list',
  },
  examples: [
    { in: { head: [24, 7, 31, 24, 7, 18, 31] }, out: [24, 7, 31, 18], why: 'The second wishes for 24, 7 and 31 go. The 18 is a new song between two old ones, so it stays.' },
    { in: { head: [6, 6, 6, 2, 6] }, out: [6, 2], why: 'Four wishes for song 6, and only the first one counts.' },
    { in: { head: [9, 40, 3] }, out: [9, 40, 3], why: 'Three different songs, so nothing changes.' },
  ],
  hidden: [
    { name: 'Nobody has a wish', in: { head: [] }, breaks: 'Reading the value of the first slip before asking whether there is one.' },
    { name: 'Two wishes, one song', in: { head: [5, 5] }, breaks: 'A loop that ends before the last slip has been looked at. The last one is the copy here.', catches: ['Never looks at the last slip', 'Takes off every song that was wished twice'] },
    { name: 'Three times in a row', in: { head: [8, 8, 8, 1] }, breaks: 'Stepping on after a removal. The slip that moves up is never checked, so the third 8 stays.', catches: ['Steps on after taking a slip off'] },
    { name: 'The first and the last', in: { head: [3, 9, 4, 3] }, breaks: 'Comparing only neighbours. The two wishes for song 3 hang as far apart as they can.', catches: ['Compares only slips side by side', 'Keeps the last wish instead of the first'] },
    { name: 'The copy is the first to come back', in: { head: [2, 10, 2, 11] }, breaks: 'Keeping the later wish of two. Song 2 was wished for before song 10, so it has to stand in front.', catches: ['Keeps the last wish instead of the first', 'Takes off every song that was wished twice'] },
    { name: 'Smallest and largest number', in: { head: [1000000000, 1, 1, 1000000000] }, breaks: 'A table with a place for every song. It would need a billion places for these four slips.', catches: ['Steps on after taking a slip off', 'Never looks at the last slip'] },
    { name: 'Two songs in turn', in: { head: [1, 2, 1, 2, 1, 2] }, breaks: 'Looking one slip back. Neighbours always differ, and still four of the six have to go.', catches: ['Compares only slips side by side'] },
    { name: 'Largest size, one song only', size: 100000, make: (r, n) => ({ head: Array(n).fill(777) }), want: () => [777], breaks: 'Stepping on after each removal. Half of the 100,000 equal slips would stay on the string.', catches: ['Steps on after taking a slip off', 'Takes off every song that was wished twice'] },
    { name: 'Largest size, no song twice', size: 100000, make: 'worst', want: ({ head }) => head, breaks: 'Looking through the rest of the string for each slip. Without a single copy that is 5 billion steps.', catches: ['look-behind-each'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'A list of the songs seen so far that is searched from the front. More than 40,000 songs end up in it.', catches: ['look-behind-each', 'Compares only slips side by side', 'Keeps the last wish instead of the first'] },
  ],
  random: (r, n = r.int(0, 9)) => ({ head: n > 9 ? r.ints(n, 1, n >> 1) : r.ints(n, 1, 6) }),
  worst: (n) => ({ head: range(0, n).map((i) => 3 * i + 5) }),
  approaches: [{ code: { js: `
function firstWishes(head) {
  if (!head) return null;                  //@ empty
  const seen = new Set([head.value]);      //@ begin
  let node = head;                         //@ begin
  while (node.next) {
    if (seen.has(node.next.value)) {
      node.next = node.next.next;          //@ skip
    } else {
      node = node.next;                    //@ keep
      seen.add(node.value);                //@ keep
    }
  }
  return head;                             //@ end
}
` } }],
}
