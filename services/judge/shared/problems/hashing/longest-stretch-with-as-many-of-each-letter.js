// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const join = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)
const KINDS = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'hard',
  sections: ['strings', 'arrays'],
  call: {
    name: 'largestMixedBox',
    takes: {
      jars: { type: 'string', label: 'Kinds of the jars', least: 1, upTo: 100000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      k: { type: 'int', label: 'Number of kinds', min: 1, max: 26, most: 4 },
    },
    gives: 'int',
    valid: ({ jars, k }) => { for (const jar of jars) if (KINDS.indexOf(jar) >= k) return `There are only the kinds up to ${KINDS[k - 1]}.`; return undefined },
  },
  examples: [
    { in: { jars: 'abbcacca', k: 3 }, out: 6, why: 'The first six jars abbcac hold every kind twice. One or two jars more bring only c and a, and no further b comes with them.' },
    { in: { jars: 'baabb', k: 3 }, out: 0, why: 'There are three kinds, and no jar of kind c. So no box holds all of them equally often.' },
    { in: { jars: 'baabb', k: 2 }, out: 4, why: 'The same jars with two kinds. Now baab and aabb can be sold, each with two a and two b.' },
    { in: { jars: 'aaaaa', k: 1 }, out: 5, why: 'With a single kind every box is fine, so take all jars.' },
  ],
  hidden: [
    { name: 'One jar, one kind', in: { jars: 'a', k: 1 }, breaks: 'Code that expects at least two kinds. With one kind a single jar already is a mixed box.' },
    { name: 'One jar, two kinds', in: { jars: 'b', k: 2 }, breaks: 'Returning at least 1. The box with one b lacks the a, so nothing can be sold.', catches: ['Is content when a kind is missing'] },
    { name: 'A kind that never comes', in: { jars: 'abab', k: 3 }, breaks: 'Comparing only the kinds that are in the box. The c is missing everywhere, and that is zero times.', catches: ['Is content when a kind is missing'] },
    { name: 'All of it', in: { jars: 'cabbca', k: 3 }, breaks: 'Forgetting the place in front of the first jar. Only from there the whole belt is a box.', catches: ['Forgets the empty beginning'] },
    { name: 'The same picture three times', in: { jars: 'abbaab', k: 2 }, breaks: 'Writing down the last place of a picture instead of the first. The differences are 0 after 0, 2, 4 and 6 jars.', catches: ['Keeps the last place instead of the first'] },
    { name: 'Letters that cancel out', in: { jars: 'aaacb', k: 3 }, breaks: 'Small numbers that add up to 0, such as 1, 2 and −3. Three a and one c make 0 as well.', catches: ['Takes the numbers 1, 2, 3 and so on'] },
    { name: 'Counts that only grow', in: { jars: 'bcadbcad', k: 4 }, breaks: 'Comparing the counts as they are. They grow with every jar, so they never come back.', catches: ['Compares the counts as they are'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Filling a box from every jar on. There are 5 billion boxes to look at.', catches: ['every-start'] },
    { name: 'Largest size, 26 kinds in shuffled sets', size: 100000, make: (r, n) => { const k = Math.min(26, n), out = range(0, n % k).map(() => 'a'); while (out.length < n) out.push(...r.shuffle([...KINDS.slice(0, k)])); return { jars: out.join(''), k } }, want: ({ jars, k }) => jars.length - (jars.length % k), breaks: 'Filling a box from every jar on. All 26 kinds are there, and the largest box takes nearly the whole belt.', catches: ['every-start', 'Compares the counts as they are'] },
    { name: 'Largest size, one kind missing', size: 100000, make: (r, n) => ({ jars: r.word(n, KINDS.slice(0, 25)), k: 26 }), want: () => 0, breaks: 'Trying box after box until one fits. No jar of kind z is there, so none ever will.', catches: ['every-start'] },
    { name: 'Largest size, one kind after the other', size: 100000, make: (r, n) => ({ jars: 'a'.repeat(n >> 1) + 'b'.repeat(n - (n >> 1)), k: 2 }), want: ({ jars }) => jars.length - (jars.length & 1), breaks: 'Beginning a new box when one kind gets too far ahead. All the a come first, and the whole belt is the answer.', catches: ['every-start'] },
  ],
  random: (r, n = 0) => {
    const k = n ? 3 : r.pick([1, 2, 2, 3, 3, 3, 4]), size = n || r.int(1, 8)
    return { jars: r.word(size, KINDS.slice(0, !n && k > 1 && r.chance(0.15) ? k - 1 : k)), k }
  },
  worst: (n) => ({ jars: range(0, n).map((i) => KINDS[(i * i + 2 * i) % 7 % 4]).join(''), k: 4 }),
  approaches: [{ code: { js: `
function largestMixedBox(jars, k) {
  const LIMIT = 2 ** 52, number = [];              //@ roll
  let rest = 0;                                    //@ roll
  for (let kind = 0; kind < k - 1; kind++) {
    number.push(Math.floor(Math.random() * LIMIT));        //@ roll
    rest = (rest + number[kind]) % LIMIT;          //@ roll
  }
  number.push((LIMIT - rest) % LIMIT);             //@ roll
  const first = new Map([[0, 0]]);                 //@ begin
  let total = 0, best = 0;                         //@ begin
  for (let i = 1; i <= jars.length; i++) {
    total = (total + number[jars.charCodeAt(i - 1) - 97]) % LIMIT;         //@ add
    const from = first.get(total);                 //@ add
    if (from !== undefined) best = Math.max(best, i - from);       //@ box
    else first.set(total, i);                      //@ note
  }
  return best;                                     //@ end
}
` } }],
}
