// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const ABC = 'abcdefghijklmnopqrstuvwxyz'
const FIRST = { letters: 'babaab', arrows: [[2, 4], [1, 0], [0, 2], [1, 2], [4, 3], [5, 3]] }
export default {
  level: 'hard',
  sections: ['dp-advanced'],
  call: {
    name: 'mostEqualLetters',
    takes: {
      letters: { type: 'string', label: 'Letter of each hut', min: 'a', max: 'z', least: 1, upTo: 50000, most: 7 },
      arrows: { type: 'int[][]', label: 'Trails (from, to)', min: 0, max: 49999, least: 0, upTo: 100000, most: 8 },
    },
    gives: 'int',
    valid({ letters, arrows }) {
      if (arrows.some((x) => x.length !== 2)) return 'Each trail needs two huts, such as [1, 0].'
      const far = arrows.flat().find((x) => x >= letters.length)
      if (far !== undefined) return `There is no hut ${far}. With ${letters.length} letters the last hut is ${letters.length - 1}.`
    },
  },
  examples: [
    { in: FIRST, out: 3, why: 'The walk 1, 0, 2, 4, 3 collects a, b, b, a, a. That is three times an a. No walk has three times a b.' },
    { in: { letters: 'kkkkk', arrows: [[4, 2], [2, 0], [3, 1]] }, out: 3, why: 'All five stamps are alike, but no walk reaches them all. The longest one is 4, 2, 0.' },
    { in: { letters: 'xyxz', arrows: [[2, 3], [0, 2], [3, 1], [1, 2]] }, out: -1, why: 'From 2 over 3 and 1 back to 2: this can be walked for ever.' },
  ],
  hidden: [
    { name: 'One hut, no trail', in: { letters: 'q', arrows: [] }, breaks: 'Counting only at the end of a trail. Without any trail there is still a walk of one hut, and it is worth 1.', catches: ['Counts only where a trail ends'] },
    { name: 'A trail back to its own hut', in: { letters: 'ab', arrows: [[0, 1], [0, 0]] }, breaks: 'Leaving out a trail that begins and ends at the same hut. It is the shortest circle there is.', catches: ['Leaves out trails that lead to their own hut'] },
    { name: 'One hut with a trail round it', in: { letters: 'w', arrows: [[0, 0]] }, breaks: 'Dropping the trail as useless. It leads nowhere new, but it can be walked for ever, and each round brings another stamp.', catches: ['Leaves out trails that lead to their own hut'] },
    { name: 'The circle lies somewhere else', in: { letters: 'aaabb', arrows: [[0, 1], [1, 2], [3, 4], [4, 3]] }, breaks: 'Returning the best count of the huts that were reached. Huts 3 and 4 form a circle, and that alone decides.', catches: ['Forgets to look for a circle'] },
    { name: 'The other letter wins in the end', in: { letters: 'bbaaa', arrows: [[0, 1], [1, 2], [2, 3], [3, 4]] }, breaks: 'Remembering only the leading letter. At hut 2 the b leads with 2 to 1, and so the first a is forgotten.', catches: ['Remembers only the leading letter of each hut'] },
    { name: 'Two ways meet again', in: { letters: 'cddc', arrows: [[0, 1], [0, 2], [1, 3], [2, 3]] }, breaks: 'Adding up what comes in over two trails. Hut 0 would count twice at hut 3, although a walk passes it once.', catches: ['Adds up the walks that meet'] },
    { name: 'The same trail twice', in: { letters: 'ee', arrows: [[0, 1], [0, 1]] }, breaks: 'Adding up over all trails. Two trails from 0 to 1 make no second stamp at hut 0.', catches: ['Adds up the walks that meet'] },
    { name: 'Equal letters, two separate walks', in: { letters: 'ttttt', arrows: [[0, 1], [2, 3], [3, 4]] }, breaks: 'Counting how often a letter occurs in the whole park. Five times a t, but no walk has more than three.', catches: ['Counts the letters of the whole park'] },
    { name: 'Trails against the numbers', in: { letters: 'mmmm', arrows: [[3, 2], [2, 1], [1, 0]] }, breaks: 'Taking the huts in the order of their numbers. Hut 1 would pass on its count before anything has come from 2.', catches: ['Goes through the huts by their numbers'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Adding up where walks meet. Nearly every hut here has several trails that lead in.', catches: ['Adds up the walks that meet', 'Remembers only the leading letter of each hut'] },
    { name: 'Largest size, one long walk', size: 50000, make: 'worst', want: ({ letters }) => Math.ceil(letters.length / 26), breaks: 'Going through all trails again and again until nothing changes. They are listed in pieces of five from back to front, so a round gets only five huts further.', catches: ['repeat-the-trails'] },
    { name: 'Largest size, all letters alike', size: 50000, make: (r, n) => ({ letters: 'z'.repeat(n), arrows: range(0, n - 1).map((i) => [n - 1 - i, n - 2 - i]) }), want: ({ letters }) => letters.length, breaks: 'Recursion from hut to hut, 50,000 deep. And the trails lead against the numbers.', catches: ['Goes through the huts by their numbers'] },
    { name: 'Largest size, a loop at the very end', size: 50000, make: (r, n) => ({ letters: r.word(n, ABC), arrows: range(0, n).map((i) => [i, Math.min(i + 1, n - 1)]) }), want: () => -1, breaks: 'Dropping a trail from a hut to itself. Among 50,000 trails there is a single one, at the last hut, and it decides.', catches: ['Leaves out trails that lead to their own hut', 'repeat-the-trails'] },
    { name: 'Largest size, closed to a circle', size: 50000, make: (r, n) => ({ letters: r.word(n, ABC), arrows: range(0, n).map((i) => [n - 1 - i, (n - i) % n]) }), want: () => -1, breaks: 'Going round until nothing changes, without an end. Here the counts can grow for ever, and so the work has to stop by itself.', catches: ['Forgets to look for a circle', 'repeat-the-trails'] },
  ],
  random(r, n = r.int(1, 7)) {
    const few = n <= 7, letters = r.word(n, few ? 'abc'.slice(0, r.int(1, 3)) : ABC.slice(0, 6)), place = r.shuffle(range(0, n))
    // Trails follow an order thrown by chance. In small parks a few of them lead back.
    const arrows = r.list(few ? r.int(0, 8) : 2 * n, () => {
      let a = r.int(0, n - 1), b = few ? r.int(0, n - 1) : Math.min(n - 1, a + r.int(1, 40))
      if (a === b && !(few && r.chance(0.1))) { if (a) b = a - 1; else b = Math.min(1, n - 1) }
      if (a > b && !(few && r.chance(0.06))) [a, b] = [b, a]
      return [a, b]
    }).filter(([a, b]) => few || a < b)
    while (!few && arrows.length < 2 * n) { const a = r.int(0, n - 2); arrows.push([a, a + 1]) }
    if (!few) arrows.sort((x, y) => x[0] - y[0])
    return { letters, arrows: arrows.map(([a, b]) => [place[a], place[b]]) }
  },
  worst: (n) => ({ letters: range(0, n).map((i) => ABC[i % 26]).join(''), arrows: range(0, Math.ceil((n - 1) / 5)).reverse().flatMap((k) => range(5 * k, Math.min(5 * k + 5, n - 1)).map((i) => [i, i + 1])) }),
  approaches: [{ code: { js: `
function mostEqualLetters(letters, arrows) {
  const n = letters.length;
  const next = Array.from({ length: n }, () => []), waits = Array(n).fill(0);
  for (const [a, b] of arrows) {
    next[a].push(b);
    waits[b]++;                                                 //@ wait
  }
  const order = [];                                             //@ wait
  for (let x = 0; x < n; x++) if (waits[x] === 0) order.push(x);    //@ wait

  const count = Array.from({ length: n }, () => Array(26).fill(0));
  let best = 0;
  for (let i = 0; i < order.length; i++) {
    const x = order[i], row = count[x], own = letters.charCodeAt(x) - 97;
    row[own]++;                                                 //@ own
    best = Math.max(best, row[own]);                            //@ own
    for (const y of next[x]) {
      const goal = count[y];                                    //@ pass
      for (let c = 0; c < 26; c++) {                            //@ pass
        if (row[c] > goal[c]) goal[c] = row[c];                 //@ pass
      }
      waits[y]--;                                               //@ pass
      if (waits[y] === 0) order.push(y);                        //@ free
    }
  }
  return order.length === n ? best : -1;                        //@ end
}
` } }],
}
