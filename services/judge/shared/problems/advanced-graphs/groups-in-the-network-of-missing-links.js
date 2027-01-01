// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['graph-search'],
  call: {
    name: 'countSongs',
    takes: {
      whales: { type: 'int', label: 'Whales', min: 1, max: 100000, most: 7 },
      ice: { type: 'int[][]', label: 'Pairs with ice between', min: 0, max: 99999, least: 0, upTo: 100000, most: 15 },
    },
    gives: 'int',
    valid({ whales, ice }) {
      if (ice.some((pair) => pair.length !== 2)) return 'Each entry needs two whales, such as [0, 3].'
      const far = ice.flat().find((x) => x >= whales)
      if (far !== undefined) return `There is no whale ${far}. With ${whales} ${whales === 1 ? 'whale' : 'whales'} the last one is ${whales - 1}.`
      if (ice.some(([a, b]) => a === b)) return 'A pair needs two different whales.'
      if (new Set(ice.map(([a, b]) => Math.min(a, b) * whales + Math.max(a, b))).size < ice.length) return 'Name each pair only once.'
    },
  },
  examples: [
    { in: { whales: 7, ice: [[1, 0], [4, 2], [3, 1], [0, 4], [5, 1], [1, 2], [4, 5], [6, 1], [3, 4], [4, 6], [0, 5], [2, 6], [2, 3]] }, out: 2, why: 'Whales 1 and 4 hear each other, but there is ice between them and all the rest. The other five sing one song: 0 and 5, for example, reach each other over 3.' },
    { in: { whales: 4, ice: [[2, 0], [2, 1], [3, 2]] }, out: 2, why: 'There is ice all around whale 2. The others hear each other.' },
    { in: { whales: 5, ice: [[1, 0], [2, 1], [3, 2], [4, 3]] }, out: 1, why: 'Each whale hears at least two others, and in the end the song gets to everybody.' },
    { in: { whales: 3, ice: [[2, 1], [0, 2], [1, 0]] }, out: 3, why: 'There is ice between any two, so everybody sings a song of their own.' },
  ],
  hidden: [
    { name: 'One whale', in: { whales: 1, ice: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'No ice at all', in: { whales: 6, ice: [] }, breaks: 'Code that counts the groups that are joined by the pairs on the list.', catches: ['Counts the groups that are joined by the pairs on the list'] },
    { name: 'Two whales with ice between', in: { whales: 2, ice: [[1, 0]] }, breaks: 'Code that counts the groups that are joined by the pairs on the list.', catches: ['Counts the groups that are joined by the pairs on the list'] },
    { name: 'A wall of ice through the middle', in: { whales: 6, ice: [[0, 1], [0, 3], [0, 5], [2, 1], [2, 3], [2, 5], [4, 1], [4, 3], [4, 5]] }, breaks: 'Code that counts only whales that have ice to everybody else.', catches: ['Counts the groups that are joined by the pairs on the list', 'Counts only whales that have ice to everybody else'] },
    { name: 'A song that goes from one to the next', in: { whales: 5, ice: [[0, 2], [0, 3], [0, 4], [1, 3], [1, 4], [2, 4]] }, breaks: 'Code that forgets that whoever hears a song sings it on.', catches: ['Forgets that whoever hears a song sings it on'] },
    { name: 'Two whales alone, each for itself', in: { whales: 5, ice: [[0, 1], [0, 2], [0, 3], [0, 4], [3, 1], [3, 2], [3, 4]] }, breaks: 'Code that counts the groups that are joined by the pairs on the list.', catches: ['Counts the groups that are joined by the pairs on the list'] },
    { name: 'Only one whale hears both others', in: { whales: 3, ice: [[0, 1]] }, breaks: 'Code that takes whales out of the list while going through it.', catches: ['Counts the groups that are joined by the pairs on the list', 'Takes whales out of the list while going through it'] },
    { name: 'Three that hear only the fourth', in: { whales: 4, ice: [[0, 1], [0, 2], [1, 2]] }, breaks: 'Code that takes whales out of the list while going through it, or that counts the groups that are joined by the pairs on the list.', catches: ['Counts the groups that are joined by the pairs on the list', 'Takes whales out of the list while going through it'] },
    { name: 'Five that hear only the last one', in: { whales: 6, ice: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]] }, breaks: 'Code that takes whales out of the list while going through it, or that counts the groups that are joined by the pairs on the list.', catches: ['Counts the groups that are joined by the pairs on the list', 'Takes whales out of the list while going through it'] },
    { name: 'Three groups of two', in: { whales: 6, ice: [[0, 1], [0, 2], [0, 4], [0, 5], [3, 1], [3, 2], [3, 4], [3, 5], [1, 4], [1, 5], [2, 4], [2, 5]] }, breaks: 'Code that counts only whales that have ice to everybody else, or that counts the groups that are joined by the pairs on the list.', catches: ['Counts the groups that are joined by the pairs on the list', 'Counts only whales that have ice to everybody else'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Let each whale ask all others” runs out of time here.', catches: ['ask-everybody', 'Forgets that whoever hears a song sings it on'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Let each whale ask all others” runs out of time here.', catches: ['ask-everybody'] },
  ],
  random(r, n) {
    const size = n || r.int(2, 7), ice = [], seen = new Set(), most = n ? 100000 : 15
    const add = (a, b) => { const key = Math.min(a, b) * size + Math.max(a, b); if (a !== b && !seen.has(key) && ice.length < most) { seen.add(key); ice.push(r.chance(0.5) ? [a, b] : [b, a]) } }
    // Walls of ice between whole groups, as long as the list takes them, and some ice inside
    const mix = r.shuffle(upTo(size)), group = Array(size).fill(0)
    let left = most * (n ? 0.8 : 1), at = 0
    for (let k = 1; at < size; k++) {
      const many = n > 1000 ? 1 : r.int(1, Math.max(1, Math.ceil(size / 3))), walls = many * (size - at - many)
      if (walls > left || !walls || (!n && r.chance(0.3))) break
      for (const x of mix.slice(at, at + many)) group[x] = k
      left -= walls
      at += many
    }
    if (at) for (const a of mix.slice(0, at)) for (let b = 0; b < size; b++) if (group[a] !== group[b]) add(a, b)
    for (let k = n || r.int(0, size); k > 0; k--) add(r.int(0, size - 1), r.int(0, size - 1))
    return { whales: size, ice: r.shuffle(ice) }
  },
  worst: (n) => ({ whales: n, ice: [...upTo(n - 1).map((i) => [0, i + 1]), ...(n > 2 ? [[1, 2]] : [])] }),
  approaches: [{ code: { js: `
function countSongs(whales, ice) {
  const iceTo = Array.from({ length: whales }, () => []);
  for (const [a, b] of ice) {
    iceTo[a].push(b);
    iceTo[b].push(a);
  }

  const blocked = Array(whales).fill(-1);
  let waiting = Array.from({ length: whales }, (_, i) => i);   //@ begin
  let songs = 0;
  while (waiting.length > 0) {
    songs++;                                   //@ start
    const line = [waiting.pop()];              //@ start
    for (const whale of line) {
      for (const other of iceTo[whale]) blocked[other] = whale;
      const still = [];
      for (const other of waiting) {           //@ sing
        if (blocked[other] === whale) still.push(other);   //@ sing
        else line.push(other);
      }
      waiting = still;
    }
  }
  return songs;                                //@ end
}
` } }],
}
