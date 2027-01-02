// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const notesOf = (n) => `${n} ${n === 1 ? 'note' : 'notes'}`
const stepsOf = (n) => Math.min(2500, 2 * n)
const MOST = 25000, rowsOf = (n) => (n < 1000 ? 9 : MOST)
const FORM = /^(add [1-9]\d* [a-z] [1-9]\d*|(cut|turn|ask) [1-9]\d* [1-9]\d*)$/
const halfOf = (text, a, b) => [...text.slice(a, b)].reverse().join('')
function linesBy(r, length, many, { letters = 'abc', most = 3, grow = 0 } = {}) {
  return range(0, many).map((i) => {
    const kind = length && i >= grow ? r.int(1, 8) : 1
    if (kind === 1) { const at = r.int(1, length + 1), k = grow ? most : r.int(1, most); length += k; return `add ${at} ${r.pick([...letters])} ${k}` }
    let a = r.int(1, length), b = r.int(1, length)
    if (kind > 4 && !(grow && kind < 7)) return `ask ${a} ${b}`
    if (kind === 2) b = Math.min(length, a + r.int(0, 3))
    if (a > b) [a, b] = [b, a]
    if (kind === 2) { length -= b - a + 1; return `cut ${a} ${b}` }
    return `turn ${a} ${b}`
  })
}
function opposites(n) {
  let text = 'a'
  while (text.length * 2 <= n) text += [...text].map((c) => (c === 'a' ? 'b' : 'a')).join('')
  const half = text.length >> 1
  return { notes: text, steps: [`ask 1 ${half + 1}`, `ask ${half + 1} 1`, `ask 1 ${(half >> 1) + 1}`, `turn 1 ${text.length}`, `ask 1 ${half + 1}`, 'add 1 c 3', 'ask 1 2', `ask 4 ${half + 4}`] }
}
function pattern(r, n) {
  const row = Math.min(MOST, Math.max(1, n >> 2)), pairs = Math.floor(n / row / 2), many = stepsOf(n)
  let left = pairs * 2 * row
  const steps = range(0, many).map((i) => {
    if (i < many >> 1) { left += row; return `add ${left - row + 1} ${'ab'[i % 2]} ${row}` }
    if (i % 40 === 20) { left++; return `add ${r.int(left - (left >> 3), left)} c 1` }
    if (i % 10 === 5 && left > 4 * row) { const a = r.int(1, left - 2 * row); left -= 2 * row; return `cut ${a} ${a + 2 * row - 1}` }
    const a = r.int(1, row)
    return `ask ${Math.min(a, left)} ${Math.min(a + 2 * row * r.int(1, 5), left)}`
  })
  return { notes: ('a'.repeat(row) + 'b'.repeat(row)).repeat(pairs), steps }
}
function bothSides(r, n) {
  const half = r.word(n >> 1, 'ab'), many = stepsOf(n), grow = (many >> 2) * 2, steps = []
  let length = half.length * 2
  while (steps.length < grow) {
    const a = r.int(1, (length >> 1) + 1), x = r.pick(['a', 'b']), k = rowsOf(n)
    steps.push(`add ${a} ${x} ${k}`, `add ${length + k - a + 2} ${x} ${k}`)
    length += 2 * k
  }
  while (steps.length < many) {
    const a = r.int(1, length >> 3)
    steps.push(steps.length % 6 ? `turn ${a} ${length + 1 - a}` : `ask ${a} ${r.chance(0.2) ? a : r.int(1, length >> 3)}`)
  }
  return { notes: half + halfOf(half, 0, half.length), steps }
}
const sizeOf = (t) => (t ? t.size : 0)
const fit = (t) => { t.size = sizeOf(t.left) + t.text.length + sizeOf(t.right); return t }
function join(a, b) {
  if (!a || !b) return a || b
  if (a.rank > b.rank) { a.right = join(a.right, b); return fit(a) }
  b.left = join(a, b.left)
  return fit(b)
}
export default {
  level: 'very hard',
  sections: ['design', 'advanced-strings'],
  call: {
    name: 'notesSungAlike',
    takes: {
      notes: { type: 'string', label: 'Melody', least: 1, upTo: 100000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      steps: { type: 'string[]', label: 'Steps', least: 1, upTo: 2500, most: 7 },
    },
    gives: 'int[]',
    valid({ notes, steps }) {
      let length = notes.length
      for (const line of steps) {
        if (!FORM.test(line)) return `A step looks like “add 5 a 2”, “cut 2 5”, “turn 2 5” or “ask 1 4”, and not like “${line.slice(0, 20)}”.`
        const [kind, x, y, k] = line.split(' '), a = +x, b = +y
        if (kind === 'add') {
          if (a > length + 1) return `Nothing can be added at place ${a}. The melody has ${notesOf(length)} then.`
          if (+k > MOST) return 'One step adds 25,000 notes at most.'
          length += +k
        } else {
          if (Math.max(a, b) > length) return `There is no place ${Math.max(a, b)} at “${line}”. The melody has ${notesOf(length)} then.`
          if (kind !== 'ask' && a > b) return `The stretch of “${line}” ends before it begins.`
          if (kind === 'cut') length -= b - a + 1
        }
      }
    },
  },
  time: 2000,
  examples: [
    { in: { notes: 'lamila', steps: ['ask 1 5', 'turn 3 6', 'ask 1 4', 'add 5 a 2', 'ask 1 4'] }, out: [2, 1, 3], why: 'First both sing l and a, and then the second singer has reached the end. After the turn the melody is laalim, and the second notes a and i differ. After the two new notes it is laalaaim: l, a and a are alike.' },
    { in: { notes: 'noon', steps: ['ask 2 2', 'ask 2 3', 'turn 1 4', 'ask 1 4'] }, out: [3, 1, 1], why: 'Two singers at the same place sing all three notes alike. The melody reads the same from both sides, so the turn changes nothing.' },
    { in: { notes: 'a', steps: ['add 1 a 4', 'cut 2 2', 'ask 1 2'] }, out: [3], why: 'Four notes are left, all alike. The singer at place 2 has only three of them before him.' },
  ],
  hidden: [
    { name: 'One note and one question', in: { notes: 'q', steps: ['ask 1 1'] }, breaks: 'The smallest melody there is. The answer is 1 and not 0.', catches: ['Says 0 for the same place'] },
    { name: 'The same place twice', in: { notes: 'solo', steps: ['ask 1 1', 'ask 4 4', 'cut 2 4', 'ask 1 1'] }, breaks: 'A special rule for two singers at one place. They sing everything alike that is still before them.', catches: ['Says 0 for the same place'] },
    { name: 'Only the end stops them', in: { notes: 'aaaaaa', steps: ['ask 1 6', 'ask 2 4', 'ask 6 1', 'ask 1 2'] }, breaks: 'Reading behind the end, or stopping one note too early. The singer who is further on decides.', catches: ['Only tries lengths that double'] },
    { name: 'Before the first and behind the last', in: { notes: 'ba', steps: ['add 1 a 2', 'ask 1 4', 'add 5 b 3', 'ask 3 5', 'ask 5 7'] }, breaks: 'Adding at the very edges. Place 1 and the place behind the last note are both allowed.', catches: ['Puts new notes behind the place'] },
    { name: 'Everything is cut out', in: { notes: 'abcab', steps: ['cut 1 5', 'add 1 z 3', 'ask 1 2', 'cut 1 3', 'add 1 a 1', 'ask 1 1'] }, breaks: 'An empty melody between two steps. New notes have to find a place in it.', catches: ['Says 0 for the same place'] },
    { name: 'A turn inside a turn', in: { notes: 'abcdedcx', steps: ['turn 2 7', 'turn 3 5', 'ask 2 5', 'turn 1 8', 'ask 2 5', 'add 4 d 1', 'turn 2 6', 'ask 3 5', 'ask 4 5'] }, breaks: 'Turning what was turned before. Some notes stand the right way round again, others do not.', catches: ['Turns the pieces but not their notes'] },
    { name: 'A turn that ends at the last place', in: { notes: 'xxyzyx', steps: ['turn 3 6', 'ask 1 2', 'ask 2 3', 'turn 5 6', 'ask 1 3', 'ask 4 6'] }, breaks: 'Turning one note too few. The last place belongs to the stretch.', catches: ['Leaves out the last place of a turn', 'Turns the pieces but not their notes'] },
    { name: 'The same notes in another order', in: { notes: 'abbabaab', steps: ['ask 1 5', 'ask 2 6', 'ask 2 7', 'turn 1 4', 'ask 1 5'] }, breaks: 'A fingerprint that forgets the order. Here ab and ba have the same notes.', catches: ['Adds up the letters for a fingerprint'] },
    { name: 'Two halves that are opposites', size: 256, make: (r, n) => opposites(n), breaks: 'Fingerprints that are cut off at 32 bits. The second half has b where the first one has a, and still both get the same one.', catches: ['Lets its fingerprints overflow'] },
    { name: 'Longer halves that are opposites', size: 1024, make: (r, n) => opposites(n), breaks: 'Thinking that another base would help. In such a melody it goes wrong with every base.', catches: ['Lets its fingerprints overflow', 'Puts new notes behind the place'] },
    { name: 'Opposites for 64 bits', size: 4096, make: (r, n) => opposites(n), breaks: 'Fingerprints that are cut off at 64 bits. For halves of 2,048 notes they are equal too, although the first notes differ.', catches: ['Lets its fingerprints overflow'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Writing the melody anew for each step. It grows to 30 million notes, and then long stretches are turned again and again.', catches: ['write-the-melody-down: js, python'], near: ['write-the-melody-down: java, cpp'] },
    { name: 'Largest size, one single note', size: 100000, make: 'worst', breaks: 'Comparing note by note. Every question ends only at the end of a melody of 40 million notes.', catches: ['write-the-melody-down'] },
    { name: 'Largest size, a pattern again and again', size: 100000, make: (r, n) => pattern(r, n), breaks: 'Hoping for an early difference. The singers stand a whole number of patterns apart, so they agree for millions of notes.', catches: ['write-the-melody-down: js, python, cpp'], near: ['write-the-melody-down: java'] },
    { name: 'Largest size, the same from both sides', size: 100000, make: (r, n) => bothSides(r, n), breaks: 'Turning a long stretch note by note. The melody is the same afterwards, but the pieces are not.', catches: ['write-the-melody-down'] },
  ],
  random(r, n = 0) {
    if (n) return { notes: r.word(n, 'abcdefghijklmnopqrstuvwxyz'), steps: linesBy(r, n, stepsOf(n), { letters: 'abcdefghijklmnopqrstuvwxyz', most: rowsOf(n), grow: stepsOf(n) >> 1 }) }
    const letters = r.pick(['a', 'ab', 'abc']), k = r.int(1, 8)
    return { notes: r.word(k, letters), steps: linesBy(r, k, r.int(1, 7), { letters }) }
  },
  worst(n) {
    const many = stepsOf(n), most = rowsOf(n), grow = Math.floor(many * 2 / 3)
    let length = n
    return {
      notes: 'a'.repeat(n),
      steps: range(0, many).map((i) => {
        if (i < grow) { length += most; return `add ${1 + ((i * 7919) % (length - most))} a ${most}` }
        if (i % 9) return `ask 1 ${2 + (i % Math.min(50, length - 1))}`
        return `turn ${1 + ((i * 104729) % (length >> 1))} ${length - ((i * 7919) % (length >> 2))}`
      }),
    }
  },
  approaches: [{ code: { js: `
function notesSungAlike(notes, steps) {
  const M = 2 ** 50 - 27, H = 2 ** 25, n = notes.length, answers = [];   // M is a prime
  const base = 1000 + Math.floor(Math.random() * 1e15);

  // a * b + c modulo M. Numbers are exact up to 2^53 only, so all in halves of 25 bits
  function roll(a, b, c) {
    const q = Math.floor(a * b / M), qh = Math.floor(q / H), ql = q - qh * H;
    const ah = Math.floor(a / H), al = a - ah * H, bh = Math.floor(b / H), bl = b - bh * H;
    const top = (ah * bh - qh * (H - 1)) * H + ah * bl + al * bh - ql * (H - 1);
    const rest = (top - qh * (H - 27)) * H + al * bl - ql * (H - 27) + c;
    return rest < 0 ? rest + M : rest < M ? rest : rest < 2 * M ? rest - M : rest - 2 * M;
  }

  const most = steps.reduce((most, line) => Math.max(most, line.split(' ')[3] ?? 0), 0);
  const rows = [...'abcdefghijklmnopqrstuvwxyz'].map((c) => c.repeat(most)).join('');
  const half = notes + rows, source = half + [...half].reverse().join('');   //@ source
  const all = source.length, prints = Array(all + 1).fill(0), powers = [1];
  for (let i = all; i > 0; i--) {
    prints[i - 1] = roll(prints[i], base, source.charCodeAt(i - 1));   //@ source
    powers.push(roll(powers[all - i], base, 0));          //@ source
  }

  // print and power belong to the whole branch. power: base to the power of size
  const empty = { count: 0, size: 0, print: 0, power: 1 };
  const piece = (at, count) => hang({ at, count, rank: Math.random() }, empty, empty);
  const own = (t, k) => roll(M - prints[t.at + k], powers[k], prints[t.at]);
  const minus = (x, y) => (x < y ? x - y + M : x - y);
  function hang(t, a, b) {
    const width = powers[t.count];
    t.left = a;
    t.right = b;
    t.size = a.size + t.count + b.size;
    t.print = roll(a.power, roll(width, b.print, own(t, t.count)), a.print);
    t.power = roll(roll(a.power, width, 0), b.power, 0);
    return t;
  }

  function join(a, b) {
    if (a === empty || b === empty) return a === empty ? b : a;
    if (a.rank > b.rank) return hang(a, a.left, join(a.right, b));
    return hang(b, join(a, b.left), b.right);
  }
  function cut(t, k) {                         // the first k notes, and the others
    if (t === empty) return [empty, empty];
    const inside = k - t.left.size, rest = t.count - inside;
    if (inside > 0 && rest > 0) {
      const low = join(t.left, piece(t.at, inside)), high = piece(t.at + inside, rest);
      return [low, join(high, t.right)];
    }
    const [low, high] = inside > 0 ? cut(t.right, -rest) : cut(t.left, k);
    return inside > 0 ? [hang(t, t.left, low), high] : [low, hang(t, high, t.right)];
  }
  function first(t, k) {                       // print and power of the first k notes
    let print = 0, power = 1;
    while (k > 0) {
      const a = t.left, inside = Math.min(k - a.size, t.count);
      if (inside >= 0) {
        print = roll(power, roll(a.power, own(t, inside), a.print), print);
        power = roll(roll(power, a.power, 0), powers[inside], 0);
        k -= a.size + inside;
      }
      t = inside < 0 ? a : t.right;
    }
    return [print, power];
  }

  let tree = join(piece(0, n), piece(all - n, n));        //@ source
  for (const line of steps) {
    const [kind, x, y, count] = line.split(' '), size = tree.size / 2;
    const a = x - 1, b = count ? a : Number(y);
    if (kind === 'ask') {
      const [one, far] = first(tree, a), [two, wide] = first(tree, b - 1);   //@ begin
      let low = 0, high = size - Math.max(a, b - 1);      //@ begin
      while (low < high) {
        const k = (low + high + 1) >> 1;                  //@ try
        const left = first(tree, a + k)[0], right = first(tree, b - 1 + k)[0];   //@ try
        const same = roll(wide, minus(left, one), 0) === roll(far, minus(right, two), 0);
        [low, high] = same ? [k, high] : [low, k - 1];    //@ try
      }
      answers.push(low);                                  //@ found
      continue;
    }
    const ends = [a, b, 2 * size - b, 2 * size - a], part = [];
    for (let i = 3; i >= 0; i--) [tree, part[i]] = cut(tree, ends[i]);   //@ cut
    const fresh = () => (count ? piece(source.indexOf(y, n), Number(count)) : empty);
    if (kind !== 'turn') [part[0], part[2]] = [fresh(), fresh()];   //@ other
    for (const i of [2, 1, 0, 3]) tree = join(tree, part[i]);   //@ join
  }
  return answers;                                         //@ done
}
` } }],
}
