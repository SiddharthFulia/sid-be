// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : `${xs[0]}`)
export default {
  level: 'hard',
  call: {
    name: 'bestStart',
    takes: { waits: { type: 'int[]', label: 'Others each child wants to hear', min: 0, max: 1000000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { waits: [4, 2, 5, 0, 2, 3] }, out: 2, why: 'If child 2 begins, the children read in the order 2, 3, 4, 5, 0, 1. Child 2 hears nobody before it, but wanted 5. The other five are content. With any other start there are four at most.' },
    { in: { waits: [3, 0, 3, 0] }, out: 1, why: 'With child 1 or child 3 at the beginning three children are content, with the other two only two. The smaller number counts.' },
    { in: { waits: [1, 5, 0] }, out: 1, why: 'Child 1 wants to hear 5 others, and there are only 2. So it may as well begin: then child 2 and child 0 are content. Child 2 as the first one gives two points as well.' },
  ],
  hidden: [
    { name: 'One child who wants nothing', in: { waits: [0] }, breaks: 'Dividing the round into a part before and a part behind the child. Here both are empty, and the answer is 0.' },
    { name: 'Nobody can be content', in: { waits: [4, 5, 4] }, breaks: 'Taking the remainder of a wish that is too large. 4 others among 3 children becomes 1, as if a single one were enough.', catches: ['Takes a wish that is too large for a small one'] },
    { name: 'Everybody wants one before', in: { waits: [1, 1, 1, 1] }, breaks: 'Returning the last of several equal starts. Whoever begins is the only one who is not content.', catches: ['Takes the last of several equal starts'] },
    { name: 'Just enough have read', in: { waits: [0, 1, 2, 3, 0] }, breaks: 'Asking for more others than the child wants. Each of the first four hears exactly as many as it wished for.', catches: ['Wants to hear one more'] },
    { name: 'The run goes past the end', in: { waits: [3, 2, 1, 1] }, breaks: 'Cutting off a run of good starts at the last number. The last child is content for the starts 0, 1 and 2, and all three lie behind it.', catches: ['Cuts a run off at the end of the list'] },
    { name: 'Only one child can be content', in: { waits: [4, 3, 7, 7] }, breaks: 'Starting the search with a best of 1 point. No start has more than that, and only with child 2 in front there is one.', catches: ['Takes a wish that is too large for a small one'] },
    { name: 'The last child begins', in: { waits: [1, 2, 3, 0] }, breaks: 'Counting the turn in the other direction. One step to the right is three to the left, and here only three to the left is best.', catches: ['Counts the turn in the other direction', 'Returns how many are content'] },
    { name: 'Largest size, exactly one good start', size: 200000, make: (r, n) => ({ waits: range(0, n).map((i) => (i - (n - 3) + n) % n) }), want: ({ waits: { length: n } }) => n - 3, breaks: 'Trying every start. Everybody is content for one start only, and it comes near the end.', catches: ['each-start', 'Counts the turn in the other direction', 'Wants to hear one more'] },
    { name: 'Largest size, nobody wants to wait', size: 200000, make: (r, n) => ({ waits: Array(n).fill(0) }), want: () => 0, breaks: 'Returning the last best start. All of them are equally good, and every run goes once round the whole table.', catches: ['each-start', 'Takes the last of several equal starts'] },
    { name: 'Largest size, all want to read last', size: 200000, make: (r, n) => ({ waits: Array(n).fill(n - 1) }), want: () => 0, breaks: 'Runs of length 1. One child is content for every start, and a run that is one too short or too long changes that.', catches: ['each-start', 'Takes the last of several equal starts'] },
    { name: 'Largest size, wishes too large', size: 200000, make: (r, n) => ({ waits: range(0, n).map((i) => [n >> 1, 2 * n + ((i + n - (n >> 2)) % n), 1000000][i % 3]) }), breaks: 'Counting children who can never be content. Two out of three want to hear more others than there are.', catches: ['each-start', 'Takes a wish that is too large for a small one'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying every start. Two numbers a child are enough to add all the runs up.', catches: ['each-start', 'Cuts a run off at the end of the list'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ waits: r.list(n, () => (r.chance(0.12) ? r.int(n, n > 8 ? 1000000 : n + 2) : r.int(0, n - 1))) }),
  worst: (n) => ({ waits: range(0, n).map((i) => (i * 7) % n) }),
  approaches: [{ code: { js: `
function bestStart(waits) {
  const n = waits.length, change = new Int32Array(n + 1); //@ begin
  for (let i = 0; i < n; i++) {
    const good = n - waits[i];                            //@ run
    if (good <= 0) continue;                              //@ run never
    const first = (i + 1) % n, last = (i + good) % n;     //@ mark
    change[first]++;                                      //@ mark
    change[last + 1]--;                                   //@ mark
    if (first > last) change[0]++;                        //@ mark wrap
  }
  let points = 0, best = 0, start = 0;                    //@ sum
  for (let k = 0; k < n; k++) {                           //@ sum
    points += change[k];                                  //@ sum
    if (points > best) {                                  //@ sum
      best = points;                                      //@ best
      start = k;                                          //@ best
    }
  }
  return start;                                           //@ end
}
` } }],
}
