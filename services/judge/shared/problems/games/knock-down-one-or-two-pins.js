// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const WORTH = [0]
function worthOf(n) {
  for (let k = WORTH.length; k <= n; k++) {
    const reached = new Set(throwsAt(k).map(([a, b]) => WORTH[a] ^ WORTH[b]))
    let number = 0
    while (reached.has(number)) number++
    WORTH.push(number)
  }
  return WORTH[n]
}
const throwsAt = (k) => [1, 2].flatMap((taken) => upTo(Math.floor((k - taken) / 2) + 1).map((a) => [a, k - taken - a, taken]))
export default {
  level: 'hard',
  call: {
    name: 'nextOneWins',
    takes: { pins: { type: 'string', label: 'Pins', least: 0, upTo: 10000, most: 10, letters: 'I.', lettersSay: 'only a capital I for a pin and a dot for a gap' } },
    gives: 'bool',
  },
  examples: [
    { in: { pins: 'IIII.I' }, out: false, why: 'Whatever falls first, the other one can answer so that two single pins are left. You knock down one of them, and the other one gets the last.' },
    { in: { pins: 'IIIII' }, out: true, why: 'Knock down the pin in the middle. Two rows of two are left. From now on copy each throw of the other one in the other row.' },
    { in: { pins: 'III.II.I' }, out: false, why: 'Three rows, all of them different, and still every throw has a good answer. If the three at the left go down to two, for example, the single pin falls next.' },
    { in: { pins: 'II.I' }, out: true, why: 'Knock down one of the two that stand together. Two single pins are left, and the other one has to throw.' },
  ],
  cases: [
    { name: 'No letter at all', in: { pins: '' } },
    { name: 'Only gaps', in: { pins: '...' } },
    { name: 'A single pin', in: { pins: 'I' } },
    { name: 'Two equal rows, gaps at both ends', in: { pins: '.III.III.' } },
    { name: 'Eight pins and one', in: { pins: 'IIIIIIII.I' } },
    { name: 'Three pins and six', in: { pins: 'III..IIIIII' } },
    { name: 'Four rows', in: { pins: 'II.IIII.III.I' } },
    { name: 'Twelve pins in one row', in: { pins: 'IIIIIIIIIIII' } },
    { name: 'Eleven pins in two rows', in: { pins: '..IIIIIII.IIII.' } },
    { name: 'Single pins with gaps', in: { pins: 'I.I.I..I' } },
  ],
  large: [11, 1000, 10000],
  random(r, n = r.int(1, 10)) {
    const write = (rows) => { const text = r.shuffle(rows).map((k) => 'I'.repeat(k)).join('.'); return { pins: text + '.'.repeat(Math.max(0, n - text.length)) } }
    if (n <= 40) {
      const lost = [[1, 1], [2, 2], [4, 1], [3, 3], [3, 2, 1], [4, 4], [8, 1], [7, 2], [6, 3], [1, 1, 2, 2]].filter((rows) => rows.reduce((a, k) => a + k + 1, -1) <= n)
      return lost.length && r.chance(0.45) ? write(r.pick(lost)) : { pins: r.word(n, 'IIII.') }
    }
    // Long rows, one of them of a length that is worth 6 for 70 pins but 2 from there on, and often short ones that cancel them
    const rows = [82 + 12 * r.int(0, Math.floor((n * 0.3) / 12))]
    let room = n - rows[0] - 40, x = worthOf(rows[0] > 82 ? 82 : rows[0])
    while (room > 30) {
      const k = Math.min(room, r.int(1, Math.max(3, Math.floor(n / 6))))
      rows.push(k)
      room -= k + 1
      x ^= worthOf(k < 83 ? k : 71 + ((k - 71) % 12))
    }
    if (r.chance(0.6)) for (const [bit, k] of [[1, 1], [2, 2], [4, 5], [8, 27]]) if (x & bit) rows.push(k)
    return write(rows)
  },
  worst: (n) => ({ pins: 'I'.repeat(n) }),
  approaches: [{ code: { js: `
function nextOneWins(pins) {
  const rows = pins.split(".").map((part) => part.length);
  const longest = rows.reduce((a, b) => Math.max(a, b), 0);
  const worth = [0];
  for (let length = 1; length <= Math.min(longest, 82); length++) {    //@ table
    const reached = new Set();
    for (const down of [1, 2]) {
      for (let a = 0; a + down <= length; a++) {
        reached.add(worth[a] ^ worth[length - down - a]);
      }
    }
    let number = 0;
    while (reached.has(number)) number++;
    worth.push(number);
  }

  let total = 0;
  for (const length of rows) {
    const like = length < 83 ? length : 71 + ((length - 71) % 12);     //@ shorten
    total ^= worth[like];                                              //@ join
  }
  return total !== 0;                                                  //@ end
}
` } }],
}
