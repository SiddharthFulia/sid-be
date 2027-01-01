// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FAR = 2147483647
export default {
  level: 'hard',
  sections: ['hashing'],
  call: {
    name: 'fewestBounces',
    takes: { drums: { type: 'int[]', label: 'Places of the drums', min: 0, max: FAR, least: 2, upTo: 2000, most: 9, order: 'rising' } },
    gives: 'int',
    valid: ({ drums }) => (drums.every((d, i) => !i || d > drums[i - 1]) ? undefined : 'Each drum has to stand further right than the one before.'),
  },
  examples: [
    { in: { drums: [2, 3, 5, 6, 8, 9, 10, 12, 14] }, out: 6, why: 'She lands on 3, 5, 8, 10, 12 and 14. The bounces are 1, 2, 3, 2, 2 and 2 long. With 4 instead of the first 2 after the 3 she would reach 12 at once, but from there no bounce of 3, 4 or 5 ends on a drum.' },
    { in: { drums: [0, 1, 2, 5, 7] }, out: -1, why: 'She gets to 1 and 2. From there she would need a bounce of 3, and the longest one she can do is 2.' },
    { in: { drums: [4, 6] }, out: -1, why: 'The first bounce is 1 long, and at 5 there is no drum.' },
  ],
  hidden: [
    { name: 'One bounce', in: { drums: [7, 8] }, breaks: 'Code that expects a drum between the first and the last. One bounce of 1 is enough.' },
    { name: 'First bounce too long', in: { drums: [0, 2, 4, 6] }, breaks: 'A first bounce of any length. Here it would have to be 2, and only 1 is allowed.', catches: ['First bounce of any length'] },
    { name: 'The way slows down', in: { drums: [0, 1, 3, 6, 8] }, breaks: 'Bounces that only stay the same or grow. After 1, 2 and 3 a shorter one of 2 has to follow.', catches: ['Never gets shorter', 'First bounce of any length'] },
    { name: 'The same length twice', in: { drums: [0, 1, 2] }, breaks: 'A length that has to change each time. The same length again is allowed, and here two bounces of 1 are the only way.', catches: ['Changes the length each time'] },
    { name: 'Two ways to one drum', in: { drums: [0, 1, 2, 4, 5, 7, 8] }, breaks: 'Ticking off a drum after the first visit. Drum 4 and drum 5 can be reached with different lengths, and it is the later one that leads on.', catches: ['Remembers only the drum'] },
    { name: 'Two lengths at the same drum', in: { drums: [0, 1, 3, 4, 6, 7] }, breaks: 'Keeping one length for each drum. The one that came first leads past the end.', catches: ['Remembers only the drum'] },
    { name: 'A step back would help', in: { drums: [0, 1, 2, 5, 7, 10] }, breaks: 'Bouncing backwards to get a run-up. She only moves forward, so 5 is too far from 2.', catches: ['Bounces backwards as well'] },
    { name: 'As far as possible fails', in: { drums: [0, 1, 3, 6, 7, 8, 10, 11] }, breaks: 'Taking the longest bounce each time. It ends at 10 with a length of 4, and the last drum is 1 further.', catches: ['Takes the longest bounce'] },
    { name: 'Longer each time', size: 2000, make: (r, n) => ({ drums: range(0, n).map((i) => (i * (i + 1)) / 2) }), want: ({ drums }) => drums.length - 1, breaks: 'A list of lengths that is too short: at the last of 2,000 drums the bounce is 1,999 long. And calls that wait for each other 2,000 deep.', catches: ['every-way: python'] },
    { name: 'A drum at each metre', size: 2000, make: (r, n) => ({ drums: range(0, n) }), breaks: 'Trying the ways one by one. With a drum everywhere each bounce has three choices.', catches: ['every-way', 'Changes the length each time'] },
    { name: 'The last one is out of reach', size: 2000, make: (r, n) => ({ drums: [...range(0, n - 1), FAR] }), want: () => -1, breaks: 'Stopping only when the last drum is found. Here nobody gets there, so every way is tried to its end. And it stands at the largest place there is.', catches: ['every-way'] },
    { name: 'Gaps by chance', size: 2000, make: 'random', breaks: 'Mistakes that only show when some ways end in front of a gap and others get through.', catches: ['every-way'] },
  ],
  random: (r, n = null) => {
    const drums = [n ? 0 : r.int(0, 3)], size = n ?? r.int(2, 9)
    while (drums.length < size) drums.push(drums.at(-1) + (drums.length === 1 && r.int(0, 9) ? 1 : n ? (r.int(0, 9) ? 1 : 2) : r.int(1, 3)))
    return { drums }
  },
  worst: (n) => ({ drums: range(0, n) }),
  approaches: [{ code: { js: `
function fewestBounces(drums) {
  const best = new Map();   // drum -> map of last length -> fewest bounces
  for (const drum of drums) best.set(drum, new Map());
  best.get(drums[0]).set(0, 0);                        //@ start
  for (const drum of drums) {
    for (const [length, count] of best.get(drum)) {    //@ turn
      for (let next = Math.max(1, length - 1); next <= length + 1; next++) {
        const there = best.get(drum + next);
        if (there) there.set(next, Math.min(count + 1, there.get(next) ?? Infinity));  //@ pass
      }
    }
  }
  const last = [...best.get(drums[drums.length - 1]).values()];  //@ end
  return last.length ? Math.min(...last) : -1;         //@ end
}
` } }],
}
