// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const LETTERS = 'ABCDEFGH'
const rowsOf = (places, colours) => upTo(places).reduce((rows) => rows.flatMap((row) => [...LETTERS.slice(0, colours)].map((x) => row + x)), [''])
function answer(a, b) {
  let right = 0, same = 0
  for (let i = 0; i < a.length; i++) right += a[i] === b[i] ? 1 : 0
  for (const x of new Set(a)) same += Math.min(a.split(x).length, b.split(x).length) - 1
  return [right, same - right]
}
const fitting = ({ places, colours, guesses, right, elsewhere }) => rowsOf(places, colours).filter((row) => guesses.every((g, i) => { const [r, e] = answer(g, row); return r === right[i] && e === elsewhere[i] }))
const told = (places, colours, secret, guesses) => { const all = guesses.map((g) => answer(g, secret)); return { places, colours, guesses, right: all.map((x) => x[0]), elsewhere: all.map((x) => x[1]) } }
function play(r, places, colours, most, first = 0) {
  const all = rowsOf(places, colours), secret = r.pick(all), guesses = []
  for (let i = 0; i < 8 && (i < first || fitting(told(places, colours, secret, guesses)).length > most); i++) { const g = r.pick(all); if (g !== secret) guesses.push(g) }
  return told(places, colours, secret, guesses)
}
export default {
  level: 'very hard',
  sections: ['backtracking', 'hashing'],
  call: {
    name: 'fewestGuesses',
    takes: {
      places: { type: 'int', label: 'Places in the row', min: 1, max: 6, most: 6 },
      colours: { type: 'int', label: 'Number of colours', min: 1, max: 8, most: 8 },
      guesses: { type: 'string[]', label: 'Rows shown so far', letters: 'A-H', lettersSay: 'only the letters A to H', least: 0, upTo: 8, most: 4 },
      right: { type: 'int[]', label: 'Right colour, right place', min: 0, max: 5, least: 0, upTo: 8, most: 4 },
      elsewhere: { type: 'int[]', label: 'Right colour, elsewhere', min: 0, max: 6, least: 0, upTo: 8, most: 4 },
    },
    gives: 'int',
    valid(input) {
      const { places, colours, guesses, right, elsewhere } = input
      if (colours ** places > 64) return 'At most 64 different rows may be possible.'
      if (right.length !== guesses.length || elsewhere.length !== guesses.length) return 'Every guess needs both numbers of its answer.'
      if (guesses.some((g) => g.length !== places || [...g].some((x) => !LETTERS.slice(0, colours).includes(x)))) return 'Every guess needs one of the colours at each place.'
      if (right.some((x) => x >= places)) return 'None of the guesses may be the hidden row itself.'
      if (!fitting(input).length) return 'At least one row has to fit all the answers.'
    },
  },
  examples: [
    { in: { places: 2, colours: 5, guesses: ['CC', 'CE'], right: [1, 1], elsewhere: [0, 0] }, out: 2, why: 'CA, CB and CD still fit. Show AB, which cannot be the row any more: the answers are 0 and 1, 1 and 0, 0 and 0. So each answer leaves a single row for the second guess. Who shows CA instead may need three.' },
    { in: { places: 3, colours: 2, guesses: [], right: [], elsewhere: [] }, out: 3, why: 'All 8 rows are possible. Showing AAB sorts them into groups of at most 3 rows, and for each of these groups two more guesses are enough.' },
    { in: { places: 3, colours: 1, guesses: [], right: [], elsewhere: [] }, out: 1, why: 'Only AAA is possible, but you still have to show it.' },
  ],
  hidden: [
    { name: 'One place', in: { places: 1, colours: 4, guesses: [], right: [], elsewhere: [] }, breaks: 'Hoping for clever groups. With one place each answer is only yes or no, so all four colours may have to be shown.' },
    { name: 'One button somewhere else', in: { places: 4, colours: 2, guesses: ['AAAA'], right: [3], elsewhere: [0] }, breaks: 'Showing only rows that still fit. AAAB, AABA, ABAA and BAAA all look alike to each other, but ABAB cuts them into two pairs.', catches: ['Shows only rows that still fit', 'Counts only how many answers there are'] },
    { name: 'Three rows of one colour', in: { places: 3, colours: 3, guesses: ['ABC'], right: [1], elsewhere: [0] }, breaks: 'Showing only rows that still fit. AAA, BBB and CCC say nothing about each other, but AAB tells all three apart.', catches: ['Shows only rows that still fit'] },
    { name: 'Nine rows after a miss', in: { places: 2, colours: 4, guesses: ['AA'], right: [0], elsewhere: [0] }, breaks: 'Taking the guess with the smallest largest group. Several guesses share that size here, and some of them leave a group that is hard to take apart.', catches: ['Takes the guess whose largest group is smallest'] },
    { name: 'A colour that cannot be there', in: { places: 3, colours: 3, guesses: ['CCC', 'AAA'], right: [0, 2], elsewhere: [0, 0] }, breaks: 'Showing only colours that may still be there. C is out, but ABC gets a different answer from each of AAB, ABA and BAA.' },
    { name: 'Equal colours in a guess', in: { places: 2, colours: 3, guesses: ['BB'], right: [1], elsewhere: [0] }, breaks: 'Counting a colour once for every button that shows it. With two B in the guess and one in the row only one of them may count.', catches: ['Counts a colour once for each button'] },
    { name: 'Equal colours and a second answer', in: { places: 3, colours: 3, guesses: ['BBA', 'CBB'], right: [1, 0], elsewhere: [0, 1] }, breaks: 'Looking only at the last answer. Each answer alone leaves several rows, and only both together say which ones fit.', catches: ['Looks only at the last answer'] },
    { name: 'Everything in the wrong place', in: { places: 6, colours: 2, guesses: ['ABABAB', 'AAAAAB'], right: [0, 2], elsewhere: [6, 2] }, breaks: 'Taking the second number for the number of colours. All six buttons fit, each of them somewhere else, and so one row is left.', catches: ['Looks only at the last answer'] },
    { name: 'Eight guesses and little learnt', in: { places: 2, colours: 6, guesses: ['AA', 'AA', 'BB', 'AB', 'BA', 'CC', 'AC', 'CB'], right: [0, 0, 0, 0, 0, 0, 0, 0], elsewhere: [0, 0, 0, 0, 0, 0, 0, 0] }, breaks: 'Counting the guesses made so far. Only the 9 rows out of D, E and F matter, however many questions were wasted.', catches: ['Takes the guess whose largest group is smallest', 'Counts the guesses so far as well'] },
    { name: 'Five of six are right', size: 64, make: () => ({ places: 6, colours: 2, guesses: ['BBBBBB'], right: [5], elsewhere: [0] }), want: () => 4, near: ['play-everything'], breaks: 'Dividing the rows by the number of answers. Six rows are left and 26 answers exist, but each guess hears only a few of them.', catches: ['Counts only how many answers there are'] },
    { name: 'Five places, two colours', size: 32, make: (r, n) => ({ places: Math.max(1, Math.min(5, Math.floor(Math.log2(n) + 1e-9))), colours: 2, guesses: [], right: [], elsewhere: [] }), want: () => 4, near: ['play-everything'], breaks: 'Taking the guess with the smallest groups on average. That rule needs five guesses here, and four are enough.' },
    { name: 'Two places, eight colours', size: 64, make: (r, n) => ({ places: 2, colours: Math.max(2, Math.min(8, Math.floor(Math.sqrt(n)))), guesses: [], right: [], elsewhere: [] }), want: () => 6, breaks: 'Playing every guess to its end. Two places give few different answers, so the groups stay large, and the same ones come back again and again.', catches: ['play-everything', 'Shows only rows that still fit'] },
    { name: 'Three places, four colours', size: 64, make: (r, n) => ({ places: 3, colours: Math.max(1, Math.min(4, Math.floor(Math.cbrt(n) + 1e-9))), guesses: [], right: [], elsewhere: [] }), want: () => 4, breaks: 'Playing every guess to its end. Four guesses are enough, but to see that each of 64 first guesses is followed by 64 second ones, and so on.', catches: ['play-everything'] },
    { name: 'Six places, two colours', size: 64, make: (r, n) => ({ places: Math.max(1, Math.min(6, Math.floor(Math.log2(n) + 1e-9))), colours: 2, guesses: [], right: [], elsewhere: [] }), want: () => 5, breaks: 'Giving up a guess only after all its groups were tried. Groups too large for the guesses that remain have to end it at once.', catches: ['play-everything'] },
    { name: 'Eight colours and one miss', size: 64, make: (r, n) => ({ places: 2, colours: Math.max(3, Math.min(8, Math.floor(Math.sqrt(n)))), guesses: ['AB'], right: [0], elsewhere: [0] }), want: () => 5, breaks: 'Playing every guess to its end. 36 rows out of six colours are left, and there are 64 guesses to cut them with.', catches: ['play-everything', 'Shows only rows that still fit'] },
  ],
  random: (r, n) => (n ? play(r, ...r.pick([[2, 6], [3, 3], [5, 2], [2, 7]]), 12, 1) : play(r, ...r.pick([[1, 4], [2, 3], [2, 4], [2, 5], [3, 2], [3, 3], [4, 2], [5, 2]]), r.int(4, 8))),
  worst: (n) => ({ places: 2, colours: Math.max(1, Math.min(8, Math.floor(Math.sqrt(n)))), guesses: [], right: [], elsewhere: [] }),
  approaches: [{ code: { js: `
function fewestGuesses(places, colours, guesses, right, elsewhere) {
  let rows = [''];
  for (let i = 0; i < places; i++) {
    rows = rows.flatMap((row) => [...'ABCDEFGH'.slice(0, colours)].map((x) => row + x));
  }

  function answer(a, b) {
    let hit = 0, same = 0;
    for (let i = 0; i < places; i++) if (a[i] === b[i]) hit++;
    for (const x of 'ABCDEFGH') same += Math.min(a.split(x).length, b.split(x).length) - 1;
    return 10 * hit + same - hit;
  }

  let left = 0n;
  rows.forEach((row, i) => {
    if (guesses.every((g, j) => answer(g, row) === 10 * right[j] + elsewhere[j])) {
      left |= 1n << BigInt(i);                   //@ left
    }
  });
  const split = rows.map((guess) => {   // for each guess a set of rows per answer
    const groups = new Map();
    rows.forEach((row, i) => {
      if (row === guess) return;
      const key = answer(guess, row);
      groups.set(key, (groups.get(key) ?? 0n) | 1n << BigInt(i));
    });
    return [...groups.values()];
  });
  const kinds = places * (places + 3) / 2 - 1, most = [0, 1];
  while (most.length < 66) most.push(Math.min(64, 1 + kinds * most.at(-1)));
  const known = most.map(() => new Map());

  function enough(group, k) {
    if ((group & (group - 1n)) === 0n) return true;   //@ single
    if (known[k].has(group)) return known[k].get(group);
    let size = 0;
    for (let rest = group; rest; rest &= rest - 1n) size++;
    if (size > most[k]) return false;            //@ full
    let good = false;
    for (const sets of split) {
      const parts = sets.map((rest) => group & rest);
      if (!parts.includes(group) && parts.every((p) => enough(p, k - 1))) {   //@ try
        good = true;                             //@ found
        break;
      }
    }
    known[k].set(group, good);
    return good;                                 //@ never
  }

  let k = 1;
  while (!enough(left, k)) k++;                  //@ ask
  return k;                                      //@ done
}
` } }],
}
