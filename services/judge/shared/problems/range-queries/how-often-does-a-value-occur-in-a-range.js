// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['hashing', 'binary-search'],
  call: {
    name: 'countPlays',
    takes: {
      plays: { type: 'int[]', label: 'Songs in the order played', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 10 },
      questions: { type: 'int[][]', label: 'First place, last place, song', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 5 },
    },
    gives: 'int[]',
    valid({ plays, questions }) {
      for (const q of questions) {
        if (q.length !== 3) return 'Each question has three numbers: first place, last place, song.'
        if (q[0] > q[1]) return 'The first place may not be larger than the last one.'
        if (q[1] >= plays.length) return `The last place on the list is ${plays.length - 1}.`
        if (q[2] < 1) return 'Songs have numbers from 1 on.'
      }
      return undefined
    },
  },
  examples: [
    { in: { plays: [7, 3, 7, 5, 3, 7, 7, 2], questions: [[1, 6, 7], [0, 2, 7], [3, 7, 3], [2, 5, 9]] }, out: [3, 2, 1, 0], why: 'Song 7 is at the places 0, 2, 5 and 6. Three of them lie between 1 and 6, two between 0 and 2. Song 3 is at 1 and 4, and only 4 counts. Song 9 was never played.' },
    { in: { plays: [12, 12, 12, 12], questions: [[1, 2, 12], [3, 3, 12], [0, 3, 21]] }, out: [2, 1, 0], why: 'Both ends count. A question may also be about one place only.' },
    { in: { plays: [4, 8, 4], questions: [[0, 2, 4], [1, 1, 4]] }, out: [2, 0], why: 'The song comes before and after place 1, but not there.' },
  ],
  hidden: [
    { name: 'A single song', in: { plays: [1], questions: [[0, 0, 1], [0, 0, 1000000000]] }, breaks: 'Code that stops with an error when a song does not occur at all.', catches: ['Leaves out the place last'] },
    { name: 'At the very beginning and end', in: { plays: [9, 1, 1, 9], questions: [[0, 3, 9], [0, 0, 9], [3, 3, 9], [1, 2, 9]] }, breaks: 'Leaving out one of the two ends. The song is exactly there.', catches: ['Leaves out the place last', 'Leaves out the place first'] },
    { name: 'Between two times', in: { plays: [2, 5, 5, 5, 2], questions: [[1, 3, 2], [1, 4, 2], [0, 3, 2], [2, 2, 5]] }, breaks: 'Counting in the whole list. The song is there, but outside the range.', catches: ['Counts in the whole list', 'Counts everything up to last'] },
    { name: 'One question only', in: { plays: [8, 2, 2, 8], questions: [[1, 3, 8]] }, breaks: 'Forgetting to take away what was played before the range. Only the second time counts.', catches: ['Counts everything up to last', 'Counts in the whole list'] },
    { name: 'Other songs in between', in: { plays: [6, 1, 2, 3, 4, 6], questions: [[0, 5, 6], [0, 4, 6], [1, 5, 6]] }, breaks: 'Taking the way from the first time to the last time for the count.', catches: ['Takes the distance between two times'] },
    { name: 'The same song all the time', in: { plays: [3, 3, 3, 3, 3, 3, 3], questions: [[0, 6, 3], [2, 4, 3], [6, 6, 3], [0, 0, 3]] }, breaks: 'A search that stops at any entry instead of the first one that fits.', catches: ['Leaves out the place first', 'Counts everything up to last'] },
    { name: 'Very large song numbers', in: { plays: [1000000000, 999999999, 1000000000, 1], questions: [[0, 3, 1000000000], [1, 2, 999999999], [0, 3, 500000000]] }, breaks: 'A table with one place for each possible number.' },
    { name: 'A thousand songs, by chance', size: 1000, make: 'random', breaks: 'Anything that is only right for a few places.', catches: ['Takes the distance between two times', 'Counts in the whole list'] },
    { name: 'Largest size, one song only', size: 200000, make: (r, n) => ({ plays: Array(n).fill(77), questions: r.list(n, () => [r.int(0, Math.floor(n / 9)), n - 1 - r.int(0, Math.floor(n / 9)), 77]) }), want: ({ questions }) => questions.map(([a, b]) => b - a + 1), breaks: 'Walking through the range, and also walking through all places of the song.', catches: ['walk-through-the-range'] },
    { name: 'Largest size, each song once', size: 200000, make: (r, n) => { const plays = r.shuffle(range(1, n + 1)); return { plays, questions: r.list(n, () => [r.int(0, Math.floor(n / 9)), n - 1 - r.int(0, Math.floor(n / 9)), r.int(1, n)]) } }, breaks: 'Going through all different songs for each question. There are 200,000 of them.', catches: ['walk-through-the-range'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Ranges of every length with songs that come back again and again.', catches: ['walk-through-the-range'] },
  ],
  random: (r, n) => {
    const count = n ?? r.int(1, 10), songs = r.ints(n === undefined ? r.int(1, 4) : Math.ceil(count / 50), 1, n === undefined ? 9 : 1000000000), plays = r.list(count, () => r.pick(songs))
    return { plays, questions: r.list(n ?? r.int(1, 5), () => { const a = r.int(0, count - 1), b = r.int(0, count - 1); return [Math.min(a, b), Math.max(a, b), r.chance(0.1) ? r.int(1, 9) : r.pick(songs)] }) }
  },
  worst: (n) => ({ plays: Array(n).fill(1), questions: Array.from({ length: n }, () => [0, n - 1, 1]) }),
  approaches: [{ code: { js: `
// How many entries of a sorted list are smaller than x
function smaller(list, x) {
  let low = 0, high = list.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (list[mid] < x) low = mid + 1;
    else high = mid;
  }
  return low;
}

function countPlays(plays, questions) {
  const where = new Map();
  plays.forEach((song, i) => {
    if (!where.has(song)) where.set(song, []);
    where.get(song).push(i);                     //@ note
  });
  return questions.map(([first, last, song]) => {  //@ done
    const own = where.get(song);
    if (!own) return 0;                          //@ none
    const upTo = smaller(own, last + 1);         //@ last
    return upTo - smaller(own, first);           //@ first
  });
}
` } }],
}
