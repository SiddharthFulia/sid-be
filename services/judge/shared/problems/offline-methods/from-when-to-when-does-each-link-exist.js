// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'ropeSpans',
    takes: { work: { type: 'int[][]', label: 'Work: two trees for each day', min: 0, max: 1000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int[][]',
    valid({ work }) {
      if (work.some((p) => p.length !== 2)) return 'Work: each day has two trees, such as [1, 4].'
      if (work.some(([a, b]) => a === b)) return 'Work: a rope needs two different trees.'
    },
  },
  examples: [
    { in: { work: [[2, 5], [1, 3], [5, 2], [3, 4], [2, 5], [3, 1], [1, 2]] }, out: [[2, 5, 0, 1], [1, 3, 1, 4], [3, 4, 3, 6], [2, 5, 4, 6], [1, 2, 6, 6]], why: 'On day 2 the rope between 2 and 5 is taken down, so it was there on days 0 and 1. On day 4 it is hung up again, and that is a new span. Rope 1–3 is taken down on day 5. The other ropes still hang on the last day, day 6.' },
    { in: { work: [[7, 4]] }, out: [[4, 7, 0, 0]], why: 'There is only one day, and the rope hangs on it. The smaller tree comes first.' },
  ],
  hidden: [
    { name: 'The other way round', in: { work: [[6, 1], [1, 6]] }, breaks: 'Taking 6–1 and 1–6 for two ropes. It is the same one, and on day 1 it is taken down.', catches: ['Takes a–b and b–a for two ropes'] },
    { name: 'Up, down and up again', in: { work: [[0, 1], [0, 1], [0, 1], [0, 1], [0, 1]] }, breaks: 'Keeping only one span for each rope. It hangs on days 0, 2 and 4, and these are three spans.', catches: ['Keeps one span for each rope'] },
    { name: 'Nothing is taken down', in: { work: [[3, 8], [8, 9], [3, 9]] }, breaks: 'Writing down a span only when the rope is taken down. These three hang until the last day.', catches: ['Forgets ropes that still hang'] },
    { name: 'A long one and a short one', in: { work: [[1, 2], [3, 4], [3, 4], [1, 2]] }, breaks: 'Counting the day on which a rope is taken down. In the evening of this day it is gone, and in the list as well.', catches: ['Counts the day it is taken down'] },
    { name: 'The first and the last tree', in: { work: [[1000000, 999999], [999999, 1000000], [0, 1000000]] }, breaks: 'Giving a list of trees one place too few. Both tree 0 and tree 1,000,000 exist, which makes 1,000,001 trees.', catches: ['Takes a–b and b–a for two ropes'] },
    { name: 'Nine ropes that look alike', in: { work: [[1, 5], [4295, 963007], [967301, 4295], [2, 150000], [250000, 1], [1, 2234], [3, 234], [1, 234], [12, 34]] }, breaks: 'Making one key out of two trees that does not tell all pairs apart. In 32 bits 1–5 and 4295–963007 meet, and written without a sign between them 1–234 and 12–34 do.', catches: ['Makes the key in 32 bits'] },
    { name: 'Largest size, all up, then all down', size: 100000, make: (r, n) => { const ropes = r.shuffle(range(0, n >> 1)); return { work: [...ropes.map((i) => [i + 1, i]), ...ropes.map((i) => [i, i + 1])] } }, want: ({ work }) => { const half = work.length / 2; return work.slice(0, half).map(([a, b], day) => [b, a, day, day + half - 1]) }, breaks: 'Searching the list again for each day. Each rope comes down 50,000 days after it was hung up, so every search is long.', catches: ['search-the-list', 'Takes a–b and b–a for two ropes', 'Counts the day it is taken down'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Mixing up the ends. There are 1,770 ropes here, and each is hung up and taken down many times.', catches: ['search-the-list', 'Takes a–b and b–a for two ropes', 'Keeps one span for each rope'] },
  ],
  random(r, size) {
    const trees = size ? 60 : 4
    return { work: r.list(size ?? r.int(1, 8), () => { const a = r.int(0, trees - 1); return [a, (a + r.int(1, trees - 1)) % trees] }) }
  },
  worst: (n) => ({ work: range(0, n).map((i) => [i, i + 1]) }),
  approaches: [{ code: { js: `
function ropeSpans(work) {
  const spans = [], hangs = new Map();                //@ begin
  work.forEach(([x, y], day) => {
    const a = Math.min(x, y), b = Math.max(x, y);     //@ key
    const rope = a * 1000001 + b;                     //@ key
    if (hangs.has(rope)) {
      spans[hangs.get(rope)][3] = day - 1;            //@ down
      hangs.delete(rope);                             //@ down
    } else {
      hangs.set(rope, spans.length);                  //@ up
      spans.push([a, b, day, work.length - 1]);       //@ up
    }
  });
  return spans;                                       //@ end
}
` } }],
}
