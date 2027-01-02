// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'orderShots',
    takes: {
      size: { type: 'int', label: 'Metres in a section', min: 1, max: 1000000000 },
      shots: { type: 'int[][]', label: 'Shots: [left, right]', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 7 },
    },
    gives: 'int[]',
    valid({ shots }) {
      for (const s of shots) {
        if (s.length !== 2) return 'Shots: each one needs two metres, for the left and the right edge.'
        if (s[0] > s[1]) return `Shots: the left edge ${s[0]} cannot stand to the right of ${s[1]}.`
      }
    },
  },
  examples: [
    { in: { size: 4, shots: [[5, 9], [1, 11], [6, 14], [2, 3], [9, 10], [4, 9]] }, out: [3, 1, 2, 0, 5, 4], why: 'Shots 1 and 3 begin in section 0, and 3 ends further left. In section 1 the right edges fall: 14, 9, 9. Shots 0 and 5 both end at 9, so 0 stays in front. Shot 4 is alone in section 2.' },
    { in: { size: 10, shots: [[7, 8], [0, 9], [3, 5]] }, out: [2, 0, 1], why: 'All three begin in section 0. So only the right edges count, and they rise: 5, 8, 9.' },
  ],
  hidden: [
    { name: 'A single shot', in: { size: 1, shots: [[0, 0]] }, breaks: 'Numbering the shots from 1. The only shot has the number 0.' },
    { name: 'Equal shots where the edges fall', in: { size: 4, shots: [[5, 9], [4, 9], [7, 12], [6, 9]] }, breaks: 'Sorting upwards and then reversing the section. The three shots that end at 9 would change their order.', catches: ['Reverses equal shots too'] },
    { name: 'An empty section in between', in: { size: 3, shots: [[7, 8], [1, 3], [6, 12], [0, 5]] }, breaks: 'Changing the direction after each section that has shots. Section 1 is empty, and in section 2 the right edges rise all the same.', catches: ['Turns round only after sections with shots'] },
    { name: 'The first metre of a section', in: { size: 4, shots: [[4, 6], [3, 9], [4, 9], [0, 4]] }, breaks: 'Counting metre 4 to section 0. Four metres from 0 are the metres 0 to 3.', catches: ['Ends a section one metre later'] },
    { name: 'Sections of one metre', in: { size: 1, shots: [[2, 5], [1, 4], [2, 9], [1, 7]] }, breaks: 'Sorting by the right edge before the section. Here the section is the left edge itself.', catches: ['Rises in every section'] },
    { name: 'The left edges do not count', in: { size: 50, shots: [[9, 20], [2, 30], [5, 10]] }, breaks: 'Sorting by the left edge inside a section. In section 0 only the right edges matter.', catches: ['Sorts by the left edge'] },
    { name: 'The far end of a long wall', in: { size: 1000000000, shots: [[1000000000, 1000000000], [5, 1000000000], [999999999, 1000000000]] }, breaks: 'A table with a place for every section or metre. And metre 1,000,000,000 is the first one of section 1.', catches: ['Ends a section one metre later'] },
    { name: 'All of them equal', size: 200000, make: (r, n) => ({ size: 7, shots: range(0, n).map(() => [7, 9]) }), want: ({ shots }) => shots.map((_, i) => i), breaks: 'Changing the order of equal shots. All lie in section 1 and end at 9, so nothing may move.', catches: ['Reverses equal shots too', 'search-the-next-shot'] },
    { name: 'Largest size, turned round completely', size: 200000, make: (r, n) => ({ size: 1000, shots: range(0, n).map((i) => [1000 + (i % 1000), 2000 + i]) }), want: ({ shots: { length: n } }) => range(0, n).map((i) => n - 1 - i), breaks: 'Searching the next shot among all others. Each right edge is larger than the one before, and in section 1 they have to fall.', catches: ['search-the-next-shot', 'Rises in every section', 'Counts the sections from 1'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Searching the next shot among all others. That is up to 20 billion looks.', catches: ['search-the-next-shot'] },
  ],
  random(r, size) {
    const far = size ? 1000000000 : 14
    return { size: size ? 2000000 : r.int(1, 6), shots: r.list(size ?? r.int(1, 7), () => { const a = r.int(0, far), b = r.int(0, far); return [Math.min(a, b), Math.max(a, b)] }) }
  },
  worst: (n) => ({ size: 50, shots: range(0, n).map((i) => [(i * 37) % 500, 500 + ((i * 71) % 1009)]) }),
  approaches: [{ code: { js: `
function orderShots(size, shots) {
  const section = shots.map(([left]) => Math.floor(left / size));  //@ key
  const second = shots.map(([, right], i) => (section[i] % 2 === 0 ? right : -right));  //@ key
  const order = shots.map((_, i) => i);               //@ sort
  order.sort((a, b) => section[a] - section[b] || second[a] - second[b]);  //@ sort
  return order;                                       //@ end
}
` } }],
}
