// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const FIRST = [[4, 2], [0, 5], [2, 5], [1, 6], [4, 5], [6, 0]], PLACES = [[1.2, 1.2], [3.4, 1.2], [1.2, 0], [4.4, 0.6], [0, 0], [0, 1.2], [2.3, 1.2]]
const doubling = (n) => { const meetings = []; for (let step = 1; step < n; step *= 2) for (let x = 0; x + step < n; x += 2 * step) meetings.push([x, x + step]); return meetings }
const ask = (r, n, k) => r.list(k, () => [r.int(0, n - 1), r.int(0, n - 1)])
export default {
  level: 'hard',
  sections: ['offline-methods', 'tree-techniques'],
  call: {
    name: 'connectedSince',
    takes: {
      n: { type: 'int', label: 'People', min: 1, max: 60000, most: 8 },
      meetings: { type: 'int[][]', label: 'Who meets whom, in order', min: 0, max: 59999, least: 0, upTo: 60000, most: 9 },
      questions: { type: 'int[][]', label: 'Pairs to ask about', min: 0, max: 59999, least: 1, upTo: 60000, most: 6 },
    },
    gives: 'int[]',
    valid({ n, meetings, questions }) {
      if (meetings.some((x) => x.length !== 2 || x[0] === x[1])) return 'Each meeting needs two different people, such as [0, 1].'
      if (questions.some((x) => x.length !== 2)) return 'Each question needs two people, such as [0, 1].'
      const far = [...meetings, ...questions].flat().find((x) => x >= n)
      if (far !== undefined) return `There is no person ${far}. With ${n} people the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 7, meetings: FIRST, questions: [[5, 2], [6, 5], [0, 3], [5, 0]] }, out: [3, 6, -1, 2], why: '5 and 2 meet themselves, third in the list. 6 and 5 are connected by way of 0, when 6 and 0 meet. Nobody ever meets person 3.' },
    { in: { n: 3, meetings: [[2, 1], [1, 2], [0, 1]], questions: [[2, 1], [2, 0], [0, 0]] }, out: [1, 3, 0], why: 'The second meeting changes nothing, as 1 and 2 know each other since the first.' },
    { in: { n: 4, meetings: [[0, 1], [2, 3]], questions: [[1, 2], [3, 2]] }, out: [-1, 2], why: 'There are two pairs in the end, and no message gets from one to the other.' },
  ],
  hidden: [
    { name: 'Alone in the street', in: { n: 1, meetings: [], questions: [[0, 0]] }, breaks: 'Expecting at least one meeting. Nobody has to meet so that a person knows their own message.' },
    { name: 'The same person, then a meeting', in: { n: 2, meetings: [[0, 1]], questions: [[1, 1], [0, 1]] }, breaks: 'Adding a meeting first and testing afterwards. Then the answer for 1 and 1 is 1 instead of 0.', catches: ['Tests only after a meeting was added'] },
    { name: 'They meet twice', in: { n: 2, meetings: [[1, 0], [0, 1]], questions: [[0, 1], [1, 0]] }, breaks: 'Writing down the last meeting of a pair. They can talk since the first one.', catches: ['Counts the meetings from 0'] },
    { name: 'They meet when it is old news', in: { n: 3, meetings: [[0, 1], [1, 2], [0, 2]], questions: [[0, 2], [2, 0]] }, breaks: 'Looking for the meeting of exactly these two. It is the third, but by way of 1 a message gets there after the second.', catches: ['Looks for the meeting of these two'] },
    { name: 'Two groups of two', in: { n: 4, meetings: [[0, 1], [2, 3], [0, 2]], questions: [[1, 3], [3, 1], [1, 2]] }, breaks: 'Looking at the way upwards from one person only. On one side the arrow says 1, and only the other side has the 3.', catches: ['Climbs from the first person only'] },
    { name: 'Asked again after a shortcut', in: { n: 5, meetings: [[0, 1], [2, 3], [1, 3], [4, 3]], questions: [[3, 0], [3, 2], [4, 3]] }, breaks: 'Hanging 3 straight under the head of its group. Its arrow still says 2, but it came to this group with meeting 3.', catches: ['Shortens the ways'] },
    { name: 'Nobody meets', in: { n: 3, meetings: [], questions: [[0, 1], [2, 2], [2, 0]] }, breaks: 'Returning 0 for people who are never connected. Only a question about the same person gets 0.' },
    { name: 'The last meeting counts', in: { n: 6, meetings: [[0, 1], [1, 2], [3, 4], [4, 5], [5, 0]], questions: [[2, 3], [0, 2], [3, 5]] }, breaks: 'Stopping one meeting too early. 2 and 3 are only connected by the very last one.', catches: ['Counts the meetings from 0', 'Climbs from the first person only'] },
    { name: 'Largest size, by chance', size: 60000, make: 'random', breaks: 'Beginning anew for each question. That is 60,000 times up to 60,000 meetings.', catches: ['anew-for-each-question', 'Shortens the ways'] },
    { name: 'Largest size, everybody meets the next', size: 60000, make: (r, n) => ({ n, meetings: range(1, n).map((x) => [x - 1, x]), questions: ask(r, n, n) }), breaks: 'Hanging groups together without looking at their size. The tree becomes one chain of 60,000 people, and each question climbs it.', catches: ['anew-for-each-question', 'Looks for the meeting of these two'] },
    { name: 'Largest size, groups that double', size: 60000, make: 'worst', breaks: 'Looking at one side only. Here the trees are as high as they can be, and the last arrow is on either side.', catches: ['anew-for-each-question', 'Climbs from the first person only'] },
    { name: 'Largest size, two halves of the street', size: 60000, make: (r, n, h = n >> 1) => ({ n, meetings: [...r.shuffle([...range(1, h).map((x) => [r.int(0, x - 1), x]), ...range(h + 1, n).map((x) => [r.int(h, x - 1), x])]), [0, 1], [n - 1, 0]], questions: r.list(n, () => r.shuffle([r.int(0, h - 1), r.int(h, n - 1)])) }), want: ({ meetings, questions }) => questions.map(() => meetings.length), breaks: 'Stopping before the last meeting. Every question is about both halves, and only meeting 60,000 joins them.', catches: ['anew-for-each-question', 'Counts the meetings from 0'] },
    { name: 'Largest size, never connected', size: 60000, make: (r, n, h = n >> 1) => ({ n, meetings: r.list(n, () => { const low = r.chance(0.5), a = low ? r.int(0, h - 1) : r.int(h, n - 1), b = low ? r.int(0, h - 1) : r.int(h, n - 1); return a === b ? [a, a > (low ? 0 : h) ? a - 1 : a + 1] : [a, b] }), questions: r.list(n, () => [r.int(0, h - 1), r.int(h, n - 1)]) }), want: ({ questions }) => questions.map(() => -1), breaks: 'Going through all meetings in vain, for each question again. Nobody of the first half ever meets somebody of the second.', catches: ['anew-for-each-question'] },
  ],
  random(r, n) {
    if (n) return { n, meetings: n < 2 ? [] : r.list(n, () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n] }), questions: ask(r, n, n) }
    const few = r.int(1, 7)
    return { n: few, meetings: few < 2 ? [] : r.list(r.int(0, 8), () => { const a = r.int(0, few - 1); return [a, (a + r.int(1, few - 1)) % few] }), questions: ask(r, few, r.int(1, 5)) }
  },
  worst: (n) => ({ n, meetings: doubling(n), questions: range(0, n).map((x) => [n - 1 - x, (x * 7 + 3) % n]) }),
  approaches: [{ code: { js: `
function connectedSince(n, meetings, questions) {
  const parent = Array.from({ length: n }, (_, x) => x);    //@ begin
  const size = Array(n).fill(1), since = Array(n).fill(Infinity);    //@ begin

  function head(x) {
    while (parent[x] !== x) x = parent[x];
    return x;
  }

  meetings.forEach(([a, b], i) => {
    let large = head(a), small = head(b);
    if (large === small) return;                 //@ known
    if (size[large] < size[small]) [large, small] = [small, large];
    parent[small] = large;                       //@ join
    since[small] = i + 1;                        //@ join
    size[large] += size[small];
  });

  function firstMoment(a, b) {
    let moment = 0;
    while (a !== b) {
      if (since[a] > since[b]) [a, b] = [b, a];
      if (parent[a] === a) return -1;            //@ never
      moment = since[a];                         //@ climb
      a = parent[a];                             //@ climb
    }
    return moment;                               //@ answer
  }

  return questions.map(([a, b]) => firstMoment(a, b));
}
` } }],
}
