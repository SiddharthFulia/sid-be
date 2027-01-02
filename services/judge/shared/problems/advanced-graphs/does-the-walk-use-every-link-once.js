// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const name = ([a, b]) => `${a}–${b}`
const sorted = ([a, b]) => name([Math.min(a, b), Math.max(a, b)])
const count = (k, one) => (k === 1 ? `1 ${one}` : `${k} ${one}s`)
const ridesOf = (diary) => diary.slice(1).map((b, i) => [diary[i], b])
function journey(r, n, kind) {
  const stations = Math.max(6, n >> 1), old = stations - 4, diary = [r.int(0, old - 1)]
  while (diary.length < n - 2) diary.push(r.int(0, old - 1))
  diary.push(old, old + 1, old + 2)
  while (diary.length > n + 1) diary.shift()
  const rides = ridesOf(diary), lines = rides.map(([a, b]) => (r.chance(0.5) ? [a, b] : [b, a]))
  if (kind === 'exchanged') { const a = diary.at(-4); lines[n - 3] = [a, old + 2]; lines[n - 1] = [old, old + 1] }
  if (kind === 'twice') diary[n] = old
  return { stations, lines: lines.reverse(), diary }
}
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'rodeEveryLineOnce',
    takes: {
      stations: { type: 'int', label: 'Stations', min: 1, max: 100000, most: 7 },
      lines: { type: 'int[][]', label: 'Lines', min: 0, max: 99999, least: 0, upTo: 200000, most: 10 },
      diary: { type: 'int[]', label: 'Stations in the diary', min: 0, max: 99999, least: 1, upTo: 200001, most: 12 },
    },
    gives: 'bool',
    valid({ stations, lines, diary }) {
      if (lines.some((l) => l.length !== 2)) return 'Each line needs two stations, such as [0, 3].'
      const far = lines.flat().find((s) => s >= stations) ?? diary.find((s) => s >= stations)
      if (far !== undefined) return `There is no station ${far}. With ${count(stations, 'station')} the last one is ${stations - 1}.`
    },
  },
  examples: [
    { in: { stations: 5, lines: [[0, 1], [2, 1], [1, 2], [2, 3], [3, 3], [3, 0], [4, 2]], diary: [1, 2, 1, 0, 3, 3, 2, 4] }, out: true, why: 'Seven rides for seven lines. From 1 to 2 and back he can take two different lines, as there are two. The ride from 3 to 3 is the line that goes round.' },
    { in: { stations: 4, lines: [[0, 1], [1, 2], [2, 3], [3, 1]], diary: [0, 1, 2, 1, 3] }, out: false, why: 'The number of rides is right, and there is a line for each of them. But he rode the line between 1 and 2 twice, and the one between 2 and 3 never.' },
    { in: { stations: 3, lines: [[2, 0], [0, 2], [1, 2]], diary: [0, 2, 1] }, out: false, why: 'There are two lines between 0 and 2, and he rode only one of them.' },
  ],
  hidden: [
    { name: 'No lines at all', in: { stations: 1, lines: [], diary: [0] }, breaks: 'Code that expects at least one ride. Nothing is to be ridden, and he rode nothing, so that is true.' },
    { name: 'There and back on one line', in: { stations: 4, lines: [[0, 1], [1, 2]], diary: [1, 0, 1] }, breaks: 'Asking only whether there is such a line. He rode one of them twice.', catches: ['Counts only the rides', 'Asks only whether there is such a line'] },
    { name: 'The last line is missing', in: { stations: 4, lines: [[0, 1], [1, 2], [2, 3]], diary: [2, 1, 0] }, breaks: 'Checking the rides and forgetting the lines that are left over.', catches: ['Forgets the lines that are left'] },
    { name: 'Everything the other way', in: { stations: 4, lines: [[1, 0], [2, 1], [3, 2], [0, 3]], diary: [0, 1, 2, 3, 0] }, breaks: 'Taking `[1, 0]` for a line from 1 to 0 only. Trains go both ways.', catches: ['Lets trains go one way only'] },
    { name: 'A double line in the middle', in: { stations: 4, lines: [[0, 1], [1, 0], [2, 1], [1, 3]], diary: [2, 1, 0, 1, 3] }, breaks: 'Keeping each pair of stations once. There are two lines between 0 and 1, and he may take both.', catches: ['Keeps a double line only once'] },
    { name: 'He never went round', in: { stations: 4, lines: [[2, 2], [0, 2], [1, 2]], diary: [0, 2, 1] }, breaks: 'Leaving out the line that comes back to its station. It is a line like the others.', catches: ['Leaves out lines that go round', 'Forgets the lines that are left'] },
    { name: 'Round at the wrong station', in: { stations: 4, lines: [[0, 1], [1, 2], [2, 2], [2, 3]], diary: [0, 1, 1, 2, 3] }, breaks: 'Leaving out rides from a station to itself. There is such a line at 2, but not at 1.', catches: ['Leaves out lines that go round'] },
    { name: 'The right stations, other lines', in: { stations: 5, lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]], diary: [0, 2, 4, 1, 3, 0] }, breaks: 'Counting how often each station comes up. Each has two lines and two rides, but he rode between others.', catches: ['Counts only how often a station comes up'] },
    { name: 'Two lines exchanged', in: { stations: 4, lines: [[1, 2], [3, 0], [0, 3]], diary: [2, 0, 3, 1] }, breaks: 'Comparing numbers and not lines. Each station comes up as often as it should, but there is no line between 2 and 0.', catches: ['Counts only the rides', 'Counts only how often a station comes up'] },
    { name: 'The wrong line twice', in: { stations: 4, lines: [[2, 3], [3, 1], [3, 2]], diary: [2, 3, 1, 3] }, breaks: 'Comparing a set of lines with a set of rides, and the two numbers. The double line is between 2 and 3, but he rode twice between 3 and 1.', catches: ['Asks only whether there is such a line', 'Counts only the rides'] },
    { name: 'Almost the same number', in: { stations: 100000, lines: [[20000, 7]], diary: [42956, 87296] }, breaks: 'Keeping `a * stations + b` in 32 bits. 720,000 and 4,295,687,296 look the same there.', catches: ['Counts only the rides'] },
    { name: 'The same digits', in: { stations: 240, lines: [[12, 31]], diary: [1, 231] }, breaks: 'Gluing two numbers together as a text without a sign between them. 12 and 31 become 1231, and so do 1 and 231.', catches: ['Counts only the rides'] },
    { name: 'Largest size, a right diary', size: 200000, make: (r, n) => journey(r, n, 'right'), want: () => true, breaks: 'Searching the list for each of the 200,000 rides. The lines stand in it from the last one to the first.', catches: ['cross-out-in-the-list', 'Lets trains go one way only'] },
    { name: 'Largest size, two lines exchanged', size: 200000, make: (r, n) => journey(r, n, 'exchanged'), want: () => false, breaks: 'Counting how often each station comes up. Only the last three rides show that it is wrong.', catches: ['cross-out-in-the-list', 'Counts only how often a station comes up'] },
    { name: 'Largest size, one line ridden twice', size: 200000, make: (r, n) => journey(r, n, 'twice'), want: () => false, breaks: 'Asking only whether there is such a line. The last ride goes back on the line before it.', catches: ['cross-out-in-the-list', 'Asks only whether there is such a line'] },
  ],
  random(r, n) {
    if (n) return journey(r, n, 'right')
    const stations = r.int(2, 6), many = stations > 3 ? 2 : 1, used = new Map(), diary = [r.int(0, stations - 1)]
    const add = (a, b) => { const k = sorted([a, b]), had = used.get(k) ?? 0; if (had >= (a === b ? 1 : many)) return false; used.set(k, had + 1); return true }
    for (let k = r.int(0, 9); k > 0; k--) { const a = diary.at(-1), b = r.int(0, stations - 1); if (add(a, b)) diary.push(b) }
    const lines = r.shuffle(ridesOf(diary)).map(([a, b]) => (r.chance(0.5) ? [a, b] : [b, a]))
    const how = r.int(0, 5), other = [r.int(0, stations - 1), r.int(0, stations - 1)]
    if (how === 0) lines.pop()
    if (how === 1 && add(...other)) lines.push(other)
    if (how === 2 && lines.length && add(...other)) lines[0] = other
    return { stations, lines, diary }
  },
  worst: (n) => ({ stations: n + 1, lines: upTo(n).map((i) => [n - 1 - i, n - i]), diary: upTo(n + 1) }),
  approaches: [{ code: { js: `
function rodeEveryLineOnce(stations, lines, diary) {
  if (diary.length - 1 !== lines.length) return false;   //@ number
  const keyOf = (a, b) => Math.min(a, b) * stations + Math.max(a, b);
  const left = new Map();
  for (const [a, b] of lines) {
    left.set(keyOf(a, b), (left.get(keyOf(a, b)) ?? 0) + 1);   //@ count
  }
  for (let i = 0; i + 1 < diary.length; i++) {
    const key = keyOf(diary[i], diary[i + 1]), here = left.get(key) ?? 0;
    if (here === 0) return false;                 //@ none
    left.set(key, here - 1);                      //@ ride
  }
  return true;                                    //@ right
}
` } }],
}
