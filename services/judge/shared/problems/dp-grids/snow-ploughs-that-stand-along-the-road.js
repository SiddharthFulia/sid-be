// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const nearMiddle = (n, i) => Math.min(n, Math.max(1, (n >> 1) - 50 + i))
const crowd = (r, n, many, arm) => Array.from({ length: many }, () => [r.int(1, n), arm(), r.int(1, 10000)])
export default {
  level: 'very hard',
  sections: ['sliding-window', 'stacks-and-queues'],
  call: {
    name: 'mostEarned',
    takes: {
      road: { type: 'int', label: 'Kilometres of the road', min: 1, max: 16000, most: 8 },
      ploughs: { type: 'int[][]', label: 'Place, longest stretch, pay', min: 1, max: 16000, least: 1, upTo: 100, most: 4 },
    },
    gives: 'int',
    valid({ road, ploughs }) {
      if (ploughs.some((p) => p.length !== 3)) return 'Each plough needs three numbers: its kilometre, how many it can clear, and the pay for each.'
      if (ploughs.some((p) => p[0] > road)) return `The road has ${road} kilometres, and one plough stands further on.`
      if (ploughs.some((p) => p[2] > 10000)) return 'The pay for a kilometre is 10,000 at most.'
    },
  },
  examples: [
    { in: { road: 7, ploughs: [[7, 3, 6], [4, 3, 7], [5, 2, 8]] }, out: 43, why: 'Kilometres 2 to 4 for 7 each, 5 and 6 for 8 each, and kilometre 7 for 6: 21 + 16 + 6. Kilometre 1 keeps its snow.' },
    { in: { road: 5, ploughs: [[3, 6, 5], [4, 2, 2]] }, out: 25, why: 'The first one clears the whole road. The second would only take kilometres away from it, so it stays where it is.' },
    { in: { road: 6, ploughs: [[1, 2, 3], [6, 2, 4]] }, out: 14, why: 'Two kilometres at each end, for 3 and for 4 each: 6 + 8. Nobody gets to the middle of the road.' },
  ],
  hidden: [
    { name: 'One kilometre, one plough', in: { road: 1, ploughs: [[1, 1, 1]] }, breaks: 'Counting from 0. The only kilometre has the number 1, and it is beginning and end at the same time.' },
    { name: 'From right to left', in: { road: 6, ploughs: [[6, 2, 3], [4, 2, 3], [2, 2, 3]] }, breaks: 'Dealing with the ploughs in the given order. Whichever stands further left comes too late then.', catches: ['Takes the ploughs as they come'] },
    { name: 'One that had better rest', in: { road: 5, ploughs: [[2, 3, 1], [3, 5, 4]] }, breaks: 'Giving each plough at least one kilometre. The second one can do the whole road for four times the pay.', catches: ['Lets every plough work'] },
    { name: 'Nobody gets to the middle', in: { road: 7, ploughs: [[1, 2, 3], [7, 2, 5]] }, breaks: 'Beginning each stretch where the one before it ended. Kilometres 3 to 5 keep their snow.', catches: ['Leaves no gap in between'] },
    { name: 'Two at one place', in: { road: 5, ploughs: [[3, 3, 2], [3, 2, 4]] }, breaks: 'Letting both of them work. Each stretch must contain kilometre 3, so only one of them can.' },
    { name: 'A free stretch far away', in: { road: 6, ploughs: [[1, 2, 3], [2, 3, 5]] }, breaks: 'Forgetting where a plough stands. Kilometres 5 and 6 are free, but the first one cannot get there.', catches: ['Forgets where the plough stands'] },
    { name: 'Room on the other side', in: { road: 5, ploughs: [[3, 3, 5], [2, 2, 4]] }, breaks: 'Letting the best paid one choose first. It should keep to the right, so that kilometres 1 and 2 are left for the other one.', catches: ['Lets the best paid choose first'] },
    { name: 'Largest size, small tanks', size: 16000, make: (r, n) => ({ road: n, ploughs: crowd(r, n, 100, () => r.int(1, 300)) }), breaks: 'Any way that leaves no gaps. A hundred ploughs with small tanks cannot clear a road of this length.', catches: ['Leaves no gap in between', 'Takes the ploughs as they come'] },
    { name: 'Largest size, one is the best', size: 16000, make: (r, n) => ({ road: n, ploughs: r.shuffle([[n >> 1, n, 10000], ...r.list(99, (i) => [nearMiddle(n, i), n, 1])]) }), want: () => 160000000, breaks: 'Trying each pair of a beginning and an end. In the middle of the road these are 64 million for each of the hundred ploughs.', catches: ['every-stretch', 'Lets every plough work'] },
    { name: 'Largest size, all near the middle', size: 16000, make: 'worst', breaks: 'Searching the best beginning again for each end. It changes only when it gets out of reach.', catches: ['every-stretch'] },
    { name: 'Largest size, by chance', size: 16000, make: 'random', breaks: 'Letting the best paid one choose first. Here each could clear most of the road, and many a cheap one in between has to rest.', catches: ['every-stretch', 'Lets the best paid choose first', 'Lets every plough work'] },
  ],
  random: (r, n) => {
    if (n) return { road: n, ploughs: crowd(r, n, 100, () => r.int(12000, 16000)) }
    const road = r.int(1, 8)
    return { road, ploughs: r.list(r.int(1, 4), () => [r.int(1, road), r.int(1, 5), r.int(1, 9)]) }
  },
  worst: (n) => ({ road: n, ploughs: upTo(100).map((i) => [nearMiddle(n, i), n, 5000 + ((i * 37) % 101)]) }),
  approaches: [{ code: { js: `
function mostEarned(road, ploughs) {
  const best = new Array(road + 1).fill(0);                //@ begin
  for (const [place, most, pay] of [...ploughs].sort((a, b) => a[0] - b[0])) {
    const top = new Array(place + 1).fill(0);
    for (let b = place - 1; b >= Math.max(0, place - most); b--) {
      top[b] = Math.max(top[b + 1], best[b] + pay * (place - 1 - b));   //@ note
    }
    for (let j = place; j <= road; j++) {
      best[j] = Math.max(best[j], best[j - 1]);            //@ leave
      const b = Math.max(0, j - most);
      if (b < place) {
        best[j] = Math.max(best[j], top[b] + pay * (j - place + 1));   //@ look
      }
    }
  }
  return best[road];                                       //@ end
}
` } }],
}
