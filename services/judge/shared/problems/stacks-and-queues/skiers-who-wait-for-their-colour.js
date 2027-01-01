// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const half = (n) => n >> 1
export default {
  level: 'easy',
  call: {
    name: 'withoutRide',
    takes: {
      skiers: { type: 'string', label: 'Colours the skiers want', letters: 'RB', lettersSay: 'only the letters R and B', least: 1, upTo: 200000, most: 8 },
      gondolas: { type: 'string', label: 'Gondolas in their order', letters: 'RB', lettersSay: 'only the letters R and B', least: 1, upTo: 200000, most: 8 },
    },
    gives: 'int',
  },
  examples: [
    { in: { skiers: 'RRBRB', gondolas: 'BRBBRR' }, out: 2, why: 'Three gondolas leave: blue, red, blue. Then a blue one comes, but only two skiers for red are left. It never leaves, so the two red ones behind it never come.' },
    { in: { skiers: 'RBR', gondolas: 'RR' }, out: 1, why: 'Both gondolas leave. The skier for blue stays behind, because no more gondolas come.' },
    { in: { skiers: 'BB', gondolas: 'RBB' }, out: 2, why: 'Nobody wants the first gondola. It blocks the platform, and nobody gets a ride.' },
    { in: { skiers: 'RBB', gondolas: 'BBRB' }, out: 0, why: 'Everybody finds a gondola. One gondola is left over, and that does not matter.' },
  ],
  hidden: [
    { name: 'One skier, the other colour', in: { skiers: 'R', gondolas: 'B' }, breaks: 'A loop without an end. The only skier goes to the back of the queue, stands in front again, and nothing changes.' },
    { name: 'More gondolas than skiers', in: { skiers: 'B', gondolas: 'BRRB' }, breaks: 'Counting what is left on the wrong side. Three gondolas are left over, but no skier is.', catches: ['Counts the gondolas that are left'] },
    { name: 'Not enough gondolas', in: { skiers: 'BBBBB', gondolas: 'BB' }, breaks: 'Looking only for a gondola that nobody wants. Here each one leaves, and still three skiers stay behind.', catches: ['Says 0 when all gondolas have left'] },
    { name: 'The queue turns more than once', in: { skiers: 'RRRBBB', gondolas: 'BRBRBR' }, breaks: 'Counting refusals over the whole day. There are many here, but each gondola finds somebody in the end.', catches: ['Never begins to count refusals anew', 'Gives up when the one in front says no'] },
    { name: 'Right numbers, wrong order', in: { skiers: 'RRB', gondolas: 'BBRR' }, breaks: 'Comparing only how many want red and how many red ones there are. The second blue gondola stops all that come after it.', catches: ['Lets a gondola leave empty'] },
    { name: 'Everybody in the order of the lift', in: { skiers: 'RBBR', gondolas: 'RBBR' }, breaks: 'Counting somebody twice, or the last one not at all. All four ride up without a single refusal.' },
    { name: 'The same letters, moved by one', in: { skiers: 'RBRB', gondolas: 'BRBR' }, breaks: 'Comparing the two texts place by place. No place fits, and still everybody gets a ride.', catches: ['Compares place by place', 'Gives up when the one in front says no'] },
    { name: 'Largest size, one colour first', size: 200000, make: 'worst', want: ({ skiers, gondolas }) => skiers.length - gondolas.length, breaks: 'Turning the queue for each gondola. All skiers for red stand together, and every second gondola is blue.', catches: ['play-it-through', 'Never begins to count refusals anew', 'Gives up when the one in front says no'] },
    { name: 'Largest size, stopped at the end', size: 200000, make: (r, n) => ({ skiers: 'R'.repeat(n), gondolas: `${'R'.repeat(n - 1)}B` }), want: () => 1, breaks: 'A loop that ends with the last skier or the last gondola only. One skier is left with a gondola that does not fit.' },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Sending empty gondolas up. By chance one colour runs out a little before the end, and then everything stands still.', catches: ['Compares place by place', 'Lets a gondola leave empty'] },
  ],
  random: (r, n = r.int(1, 8)) => { const m = n > 8 ? n : r.int(1, 8), red = n > 8 ? 0.5 : r.pick([0.3, 0.5, 0.7]), text = (k) => r.list(k, () => (r.chance(red) ? 'R' : 'B')).join(''); return { skiers: text(n), gondolas: text(m) } },
  worst: (n) => ({ skiers: 'R'.repeat(half(n)) + 'B'.repeat(half(n)), gondolas: 'BR'.repeat(half(n)) }),
  approaches: [{ code: { js: `
function withoutRide(skiers, gondolas) {
  const wishes = { R: 0, B: 0 };                 //@ count
  for (const colour of skiers) wishes[colour]++;   //@ count
  for (const colour of gondolas) {
    if (wishes[colour] === 0) break;             //@ look stop
    wishes[colour]--;                            //@ ride
  }
  return wishes.R + wishes.B;                    //@ end
}
` } }],
}
