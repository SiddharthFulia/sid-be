// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const talk = (n, to) => ({ replyTo: range(0, n).map((i) => (i ? to(i) : -1)) })
export default {
  level: 'easy',
  sections: ['binary-trees'],
  call: {
    name: 'mostAnswered',
    takes: { replyTo: { type: 'int[]', label: 'Reply to message', min: -1, max: 199998, least: 1, upTo: 200000, most: 9 } },
    gives: 'int[]',
    valid({ replyTo }) {
      if (replyTo[0] !== -1) return 'Message 0 begins the talk, so the first entry is -1.'
      const odd = replyTo.findIndex((p, i) => i && (p < 0 || p >= i))
      return odd > 0 ? `Message ${odd} has to be a reply to an older one, 0 to ${odd - 1}.` : undefined
    },
  },
  examples: [
    { in: { replyTo: [-1, 0, 0, 1, 1, 4, 4, 2, 4] }, out: [4, 2], why: 'Message 4 has the three replies 5, 6 and 8. The messages 0 and 1 have two each. And 4 is a reply to 1, which is a reply to 0. So its depth is 2.' },
    { in: { replyTo: [-1, 0, 1, 1, 0] }, out: [0, 0], why: 'Messages 0 and 1 both have two direct replies. The smaller number wins.' },
    { in: { replyTo: [-1] }, out: [0, 0], why: 'Nobody has replied. The only message has 0 replies, and no other one has more.' },
  ],
  hidden: [
    { name: 'The same number twice', in: { replyTo: [-1, 0, 1, 2, 2, 1] }, breaks: 'Taking the last message with the largest number. Messages 1 and 2 both have two replies, and 1 wins.', catches: ['Takes the last one among equals'] },
    { name: 'Everybody replies to the last', in: { replyTo: [-1, 0, 1, 2, 3] }, breaks: 'Forgetting the rule for equals. All but the last one have exactly one reply, so message 0 wins.', catches: ['Takes the last one among equals'] },
    { name: 'The first one to have three', in: { replyTo: [-1, 0, 1, 1, 1, 0, 0] }, breaks: 'Choosing the winner while counting. Message 1 is the first with three replies, but in the end message 0 has three as well.', catches: ['Takes the first to reach the number'] },
    { name: 'Many further down', in: { replyTo: [-1, 0, 1, 1, 3, 3, 3] }, breaks: 'Counting the replies to replies too. Then message 0 would win with six.', catches: ['Counts replies to replies as well'] },
    { name: 'All the way to message 0', in: { replyTo: [-1, 0, 0, 2, 2, 2] }, breaks: 'Ending the way back one step too early. From message 2 there is still the step to message 0, so its depth is 1.', catches: ['Stops one step before the beginning'] },
    { name: 'Not the deepest one', in: { replyTo: [-1, 0, 0, 0, 1, 4] }, breaks: 'Returning how deep the whole talk is. Asked is only the depth of the message that was found.', catches: ['Returns the depth of the whole talk'] },
    { name: 'Five hundred by chance', size: 500, make: (r, n) => talk(n, (i) => r.int(Math.max(0, i - 8), i - 1)), breaks: 'Every one of these slips once more. In such a talk many messages have the same number of replies.', catches: ['Counts replies to replies as well', 'Stops one step before the beginning', 'Returns the depth of the whole talk'] },
    { name: 'Largest size, one long chain', size: 200000, make: (r, n) => talk(n, (i) => (i === n - 2 ? n - 4 : i - 1)), want: ({ replyTo }) => [replyTo.length - 4, replyTo.length - 4], breaks: 'Searching the whole list for each message. Or working out the depth anew for everybody: only one near the end has two replies.', catches: ['search-for-each-message'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => talk(n, (i) => r.int(Math.max(0, i - 50), i - 1)), breaks: 'Going through 200,000 messages again for each of them.', catches: ['search-for-each-message'] },
    { name: 'Largest size, all to the first', size: 200000, make: (r, n) => talk(n, () => 0), want: () => [0, 0], breaks: 'Searching the whole list for each message, although all replies belong to the same one.', catches: ['search-for-each-message'] },
  ],
  random(r, n = r.int(1, 9)) {
    const near = r.chance(0.6)
    return talk(n, (i) => r.int(near ? Math.max(0, i - 3) : 0, i - 1))
  },
  worst: (n) => talk(n, (i) => i - 1),
  approaches: [{ code: { js: `
function mostAnswered(replyTo) {
  const many = replyTo.map(() => 0);              //@ begin
  for (let i = 1; i < replyTo.length; i++) {
    many[replyTo[i]]++;                           //@ count
  }
  let best = 0, depth = 0;
  for (let v = 1; v < many.length; v++) {
    if (many[v] > many[best]) best = v;
  }
  let v = best;                                   //@ best
  while (v > 0) {
    v = replyTo[v];
    depth++;
  }
  return [best, depth];                           //@ end
}
` } }],
}
