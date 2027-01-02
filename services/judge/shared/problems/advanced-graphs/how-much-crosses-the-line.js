// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
function crowded(r, n) {
  const west = Math.min(9, n >> 1), names = r.shuffle(upTo(n)), far = names.slice(0, west), east = names.slice(west)
  return { squares: n, streets: r.list(2 * n, (i) => (i % 2 ? [r.pick(east), r.pick(far), r.int(1, 10000)] : [names[i >> 1], names[((i >> 1) + 1) % n], r.int(1, 10000)])), east, station: east[0], fireworks: far[0] }
}
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'peopleAcross',
    takes: {
      squares: { type: 'int', label: 'Squares', min: 2, max: 50000, most: 8 },
      streets: { type: 'int[][]', label: 'Streets', min: 0, max: 49999, least: 0, upTo: 100000, most: 11 },
      east: { type: 'int[]', label: 'East bank', min: 0, max: 49999, least: 0, upTo: 50000, most: 8 },
      station: { type: 'int', label: 'Station', min: 0, max: 49999 },
      fireworks: { type: 'int', label: 'Fireworks', min: 0, max: 49999 },
    },
    gives: 'int',
    valid({ squares, streets, east, station, fireworks }) {
      if (streets.some((s) => s.length !== 3)) return 'Each street needs three numbers, such as [0, 3, 40].'
      for (const [a, b, most] of streets) {
        if (a >= squares || b >= squares) return `There is no square ${Math.max(a, b)}. The last one is ${squares - 1}.`
        if (a === b) return 'A street has to lead to another square.'
        if (most < 1 || most > 10000) return 'A street lets through 1 to 10,000 people a minute.'
      }
      if (new Set(east).size < east.length) return 'A square stands twice in the list of the east bank.'
      if (east.some((x) => x >= squares) || station >= squares || fireworks >= squares) return `The squares have the numbers 0 to ${squares - 1}.`
      if (station === fireworks) return 'The fireworks have to be at another square than the station.'
    },
  },
  examples: [
    { in: { squares: 7, streets: [[2, 0, 30], [3, 1, 8], [0, 4, 12], [4, 3, 9], [2, 3, 25], [1, 5, 7], [4, 6, 20], [5, 6, 15], [2, 5, 11]], east: [4, 1, 6], station: 2, fireworks: 6 }, out: 35, why: 'The streets from 0 to 4, from 3 to 1 and from 5 to 6 lead over the river: 12 + 8 + 15. Those from 4 to 3 and from 1 to 5 lead back, and the others stay on their bank.' },
    { in: { squares: 5, streets: [[3, 0, 6], [0, 2, 14], [1, 3, 5], [3, 4, 10], [4, 1, 3]], east: [0, 3, 4], station: 3, fireworks: 1 }, out: 17, why: 'This time the station is in the east. So the streets to the west count: 14 from 0 to 2 and 3 from 4 to 1.' },
    { in: { squares: 4, streets: [[0, 1, 9], [1, 2, 4], [2, 3, 6]], east: [1], station: 0, fireworks: 3 }, out: -1, why: 'Station and fireworks are both in the west. It does not matter that this way leads over the river twice.' },
  ],
  hidden: [
    { name: 'No street at all', in: { squares: 2, streets: [], east: [1], station: 0, fireworks: 1 }, breaks: 'Returning -1 when nobody can cross. The two are on different banks, so the sum is asked for, and it is 0.', catches: ['Says -1 when nothing crosses'] },
    { name: 'Only streets that lead back', in: { squares: 4, streets: [[3, 0, 20], [2, 1, 8], [0, 1, 5]], east: [3, 2], station: 1, fireworks: 2 }, breaks: 'Counting every street that touches the river. Both of these lead the wrong way, so nobody gets across.', catches: ['Counts both directions', 'Says -1 when nothing crosses'] },
    { name: 'Everything in the west', in: { squares: 3, streets: [[0, 1, 7], [1, 2, 7]], east: [], station: 0, fireworks: 2 }, breaks: 'Code that takes for granted that somebody lives in the east.' },
    { name: 'Both in the east', in: { squares: 5, streets: [[4, 1, 6], [1, 3, 9], [3, 2, 5], [0, 2, 8]], east: [2, 4, 3], station: 4, fireworks: 2 }, breaks: 'Forgetting to compare the two banks. Some streets cross the river, but the crowd does not need them.', catches: ['Forgets that both can be on one bank'] },
    { name: 'The station is in the east', in: { squares: 5, streets: [[2, 4, 13], [4, 2, 6], [0, 1, 9], [3, 0, 4], [1, 3, 2]], east: [0, 2, 3], station: 0, fireworks: 4 }, breaks: 'Always counting from west to east. Here the crowd walks the other way.', catches: ['Always counts from west to east'] },
    { name: 'The station is square 0 of the east', in: { squares: 4, streets: [[0, 3, 5], [2, 0, 3], [1, 2, 8]], east: [0, 1], station: 1, fireworks: 2 }, breaks: 'Taking “found at place 0 of the list” for “not found”. Square 0 is the first one in this list.', catches: ['Always counts from west to east'] },
    { name: 'Far away from both', in: { squares: 6, streets: [[0, 1, 50], [2, 3, 9], [4, 5, 60], [1, 2, 30]], east: [3, 5], station: 0, fireworks: 5 }, breaks: 'Counting only what reaches the fireworks itself, or what can be reached from the station. All streets over the river count.', catches: ['Counts only streets into the fireworks', 'Counts only streets out of the station'] },
    { name: 'Two streets side by side', in: { squares: 3, streets: [[0, 2, 7], [0, 2, 5], [2, 1, 9]], east: [2], station: 0, fireworks: 2 }, breaks: 'Keeping one number for each pair of squares. Both streets bring people over.', catches: ['Knows only one street between two squares', 'Takes off what leads back'] },
    { name: 'More comes back than goes', in: { squares: 4, streets: [[1, 0, 4], [0, 3, 80], [2, 1, 30], [3, 2, 6]], east: [0, 2], station: 3, fireworks: 0 }, breaks: 'Taking off the streets that lead back. They do not make the others narrower.', catches: ['Takes off what leads back', 'Counts both directions'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Counting both directions, or taking off what leads back. Here about 25,000 streets go each way.', catches: ['ask-every-square', 'Counts both directions', 'Takes off what leads back'] },
    { name: 'Largest size, nearly all in the east', size: 50000, make: (r, n) => crowded(r, n), breaks: 'Searching the list for each street. Most of it has to be read each time, and that makes billions of looks.', catches: ['ask-every-square'] },
    { name: 'Largest size, nobody in the west', size: 50000, make: (r, n) => ({ squares: n, streets: r.list(2 * n, () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n, r.int(1, 10000)] }), east: r.shuffle(upTo(n)), station: 0, fireworks: n - 1 }), want: () => -1, breaks: 'Returning a sum of 0 where nobody has to cross. All squares are on one bank.', catches: ['Forgets that both can be on one bank'] },
    { name: 'Largest sum', size: 50000, make: (r, n) => ({ squares: n, streets: r.list(2 * n, () => [2 * r.int(0, (n >> 1) - 1), 2 * r.int(0, (n >> 1) - 1) + 1, 10000]), east: r.shuffle(upTo(n >> 1).map((i) => 2 * i + 1)), station: 0, fireworks: 1 }), want: ({ streets }) => 10000 * streets.length, breaks: 'Counting only streets at the station or at the fireworks. Here every street crosses, and the sum is a whole billion.', catches: ['ask-every-square', 'Counts only streets into the fireworks', 'Counts only streets out of the station'] },
  ],
  random(r, n) {
    const squares = n ?? r.int(2, 7), count = n ? 2 * n : r.int(0, 9), bank = r.list(squares, () => r.int(0, 1)), names = r.shuffle(upTo(squares)), used = {}
    const streets = r.list(count, () => { const a = r.int(0, squares - 1); return [a, (a + r.int(1, squares - 1)) % squares, r.int(1, n ? 10000 : 20)] })
    // Small towns are drawn: two streets between the same two squares at most
    const few = n ? streets : streets.filter(([a, b]) => { const key = Math.min(a, b) * squares + Math.max(a, b); used[key] = (used[key] ?? 0) + 1; return used[key] < 3 })
    if (n || r.chance(0.8)) bank[names[0]] = 1 - bank[names[1]]
    return { squares, streets: few, east: r.shuffle(upTo(squares).filter((x) => bank[x])), station: names[0], fireworks: names[1] }
  },
  worst: (n) => ({ squares: n, streets: upTo(2 * n).map((i) => [i % n, (i + 1) % n, 1 + (i % 9)]), east: upTo(n >> 1), station: 0, fireworks: n - 1 }),
  approaches: [{ code: { js: `
function peopleAcross(squares, streets, east, station, fireworks) {
  const isEast = Array(squares).fill(false);
  for (const x of east) isEast[x] = true;      //@ mark
  const home = isEast[station];
  if (isEast[fireworks] === home) return -1;   //@ same
  let sum = 0;                                 //@ begin
  for (const [a, b, most] of streets) {
    if (isEast[a] === home && isEast[b] !== home) {   //@ look
      sum += most;                             //@ add
    }
  }
  return sum;                                  //@ end
}
` } }],
}
