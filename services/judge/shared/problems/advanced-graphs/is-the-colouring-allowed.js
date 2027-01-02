// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
function aquarium(r, kinds, tanks, fights, trouble) {
  const pairs = []
  for (let k = 0; k < 20 * fights && pairs.length < fights; k++) { const a = r.int(0, kinds - 1), b = r.int(0, kinds - 1); if (tanks[a] !== tanks[b]) pairs.push([a, b]) }
  if (trouble) pairs[Math.max(0, pairs.length - 1)] = [kinds - 1, kinds - 2]
  return { tanks, fights: pairs }
}
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'tanksInUse',
    takes: {
      tanks: { type: 'int[]', label: 'Tank of each kind', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 7 },
      fights: { type: 'int[][]', label: 'Kinds that fight', min: 0, max: 99999, least: 0, upTo: 200000, most: 10 },
    },
    gives: 'int',
    valid({ tanks, fights }) {
      if (fights.some((f) => f.length !== 2)) return 'Each fight needs two kinds, such as [0, 3].'
      const far = fights.flat().find((k) => k >= tanks.length)
      if (far !== undefined) return `There is no kind ${far}. With ${tanks.length} ${tanks.length === 1 ? 'tank number' : 'tank numbers'} the last kind is ${tanks.length - 1}.`
    },
  },
  examples: [
    { in: { tanks: [3, 7, 3, 12, 12], fights: [[0, 1], [2, 3], [1, 2], [4, 0], [3, 1], [1, 0]] }, out: 3, why: 'No pair of the list shares a tank. In use are the tanks 3, 7 and 12. That the largest number is 12 says nothing about how many there are.' },
    { in: { tanks: [5, 2, 5, 2], fights: [[0, 1], [3, 2], [2, 0]] }, out: -1, why: 'The kinds 2 and 0 fight, and both are in tank 5.' },
    { in: { tanks: [1, 4, 8], fights: [[1, 1]] }, out: -1, why: 'Every kind has a tank of its own. But the fish of kind 1 fight each other, and they live together.' },
  ],
  hidden: [
    { name: 'One kind alone', in: { tanks: [0], fights: [] }, breaks: 'Taking the number of a tank for how many there are. Tank 0 is a tank like any other.', catches: ['Takes the largest number for the count'] },
    { name: 'Numbers with gaps', in: { tanks: [40, 1000000000, 40, 7], fights: [[0, 1], [3, 2]] }, breaks: 'Making a list with a place for each number up to the largest. Three tanks are in use here.', catches: ['Takes the largest number for the count', 'Counts the kinds'] },
    { name: 'Fish that fight their own kind', in: { tanks: [2, 5, 1, 5], fights: [[0, 1], [2, 2], [3, 0]] }, breaks: 'Leaving out entries with twice the same kind. Kind 2 is alone in its tank, and there is fighting all the same.', catches: ['Leaves out kinds that fight themselves'] },
    { name: 'Alone in the house, and not peaceful', in: { tanks: [9], fights: [[0, 0]] }, breaks: 'Taking one kind in one tank for a safe case. There are several fish of it, and they attack each other.', catches: ['Leaves out kinds that fight themselves'] },
    { name: 'Trouble with the last pair', in: { tanks: [6, 9, 4, 9, 4], fights: [[0, 1], [1, 2], [3, 4], [4, 2]] }, breaks: 'Deciding after the first pair. The first three are fine, and only the last one shares tank 4.', catches: ['Decides after the first pair', 'Compares the kinds and not their tanks'] },
    { name: 'Most of them are peaceful', in: { tanks: [4, 4, 9, 6, 2], fights: [[0, 2]] }, breaks: 'Counting only the tanks of fish that fight. The tanks 6 and 2 are in use as well.', catches: ['Counts only the tanks of fish that fight'] },
    { name: 'All in one tank', in: { tanks: [8, 8, 8, 8], fights: [] }, breaks: 'Counting kinds. Four kinds live in one tank, and nobody fights.', catches: ['Counts the kinds'] },
    { name: 'Everything told twice', in: { tanks: [1, 2, 1, 3], fights: [[0, 1], [1, 0], [3, 2], [3, 2]] }, breaks: 'Taking a pair that comes back for something new. It says the same as before.' },
    { name: 'Largest size, a tank for each', size: 100000, make: (r, n) => aquarium(r, n, upTo(n).map((k) => 7 * k), 2 * n, false), want: ({ tanks }) => tanks.length, breaks: 'Going through all fights for each tank. There are 100,000 tanks and 200,000 fights.', catches: ['tank-by-tank', 'Takes the largest number for the count'] },
    { name: 'Largest size, trouble at the very end', size: 100000, make: (r, n) => aquarium(r, n, upTo(n).map((k) => Math.min(k, n - 2)), 2 * n, true), want: () => -1, breaks: 'Going through all fights for each tank, and stopping too early. Only the last pair of the list shares a tank.', catches: ['tank-by-tank', 'Decides after the first pair'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => aquarium(r, n, r.ints(n, 1, 50).map((t) => t * 20000000), 2 * n, false), breaks: 'Counting wrongly when about 2,000 kinds share each tank.', catches: ['Counts the kinds', 'Takes the largest number for the count'] },
  ],
  random(r, n) {
    if (n) return aquarium(r, n, r.ints(n, 0, n), 2 * n, false)
    const kinds = r.int(1, 7), tanks = r.ints(kinds, 1, r.pick([3, 6, 60])), fights = r.list(r.int(0, 8), () => [r.int(0, kinds - 1), r.int(0, kinds - 1)])
    return { tanks, fights: r.chance(0.7) ? fights.filter(([a, b]) => tanks[a] !== tanks[b]) : fights }
  },
  worst: (n) => ({ tanks: upTo(n), fights: upTo(n - 1).map((k) => [k, k + 1]) }),
  approaches: [{ code: { js: `
function tanksInUse(tanks, fights) {
  for (const [a, b] of fights) {
    if (tanks[a] === tanks[b]) {                  //@ look
      return -1;                                  //@ fight
    }
  }
  return new Set(tanks).size;                     //@ end
}
` } }],
}
