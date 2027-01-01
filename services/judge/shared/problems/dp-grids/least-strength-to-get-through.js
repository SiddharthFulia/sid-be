// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['matrices'],
  call: {
    name: 'leastStrength',
    takes: { water: { type: 'int[][]', label: 'Strength each field gives', min: -1000, max: 1000, least: 1, upTo: 300, most: 5 } },
    gives: 'int',
    valid({ water }) {
      if (!water[0].length || water.some((row) => row.length !== water[0].length)) return 'All rows of the water need the same number of fields, at least one.'
      if (water[0].length > 300) return 'At most 300 fields in a row, please.'
    },
  },
  examples: [
    { in: { water: [[-2, -5, 4, -9], [0, -2, 2, 7], [3, -4, 0, -6]] }, out: 5, why: 'The way −2, 0, −2, 2, 7, −6 brings a strength of 5 to 3, 3, 1, 3, 10 and 4. The way −2, −5, 4, 2, 7, −6 ends with more, but after two fields 7 are gone, so it needs 8.' },
    { in: { water: [[-4, 6], [1, -5]] }, out: 5, why: 'To the right and then down: 5, 1, 7, 2. The food of 6 comes too late to help with the first field.' },
    { in: { water: [[2, 3], [0, 4]] }, out: 1, why: 'No field takes anything. But even then the salmon has to start with 1.' },
  ],
  hidden: [
    { name: 'A single field that takes', in: { water: [[-7]] }, breaks: 'Returning 7. Then nothing would be left after the field, and at least 1 has to be.', catches: ['Lets the strength fall to 0'] },
    { name: 'A single field that gives', in: { water: [[9]] }, breaks: 'Code that reports −8. The food cannot be eaten before the start, so 1 is needed even here.' },
    { name: 'The last field is the hard one', in: { water: [[3, -6]] }, breaks: 'Asking for 1 on the last field without looking at what it takes itself.', catches: ['Forgets what the last field takes'] },
    { name: 'Food behind a strong current', in: { water: [[-6, 20]] }, breaks: 'Looking only at the sum. The way ends 14 stronger than it began, but the first field comes before the food.', catches: ['Looks only at the sum of a way'] },
    { name: 'More food than is needed', in: { water: [[1, -3, 8], [-4, -1, -2]] }, breaks: 'Saving up food backwards. The field with 8 gives more than the rest needs, and a need below 1 makes the fields before it look cheaper.', catches: ['Looks only at the sum of a way'] },
    { name: 'Strong but too late', in: { water: [[-1, -6, 9], [-2, -1, -1]] }, breaks: 'Going for the most strength on each field. The way over the 9 ends stronger and dips deeper.', catches: ['Keeps the strongest way to each field'] },
    { name: 'A good low point, then nothing left', in: { water: [[0, -3, 7], [-1, -1, -5]] }, breaks: 'Going for the best low point on each field. That way arrives with too little for the last field.', catches: ['Keeps the best low point for each field'] },
    { name: 'Nothing happens', in: { water: [[0, 0, 0], [0, 0, 0]] }, breaks: 'Answering 0. All fields are equal and harmless, but below 1 the salmon does not even start.' },
    { name: 'One long column', size: 300, make: (r, n) => ({ water: r.list(n, (i) => [i < n / 2 ? -1 : 1]) }), want: ({ water }) => water.length / 2 + 1, breaks: 'Code that expects a second column, and adding up only to the end. The strength is lowest half way down.', catches: ['Looks only at the sum of a way'] },
    { name: 'Largest size, the strongest current', size: 300, make: (r, n) => ({ water: r.list(n, () => Array(n).fill(-1000)) }), want: () => 599001, breaks: 'Trying every way, and a first value for “not reached yet” that is smaller than the answer of 599,001.', catches: ['every-way'] },
    { name: 'Largest size, food behind a wall', size: 300, make: (r, n) => ({ water: r.list(n, (i) => r.list(n, (j) => (i + j < 5 ? -1000 : 1000))) }), want: () => 5001, breaks: 'Counting on the food. There is more than enough of it, but the first five fields lie before it on every way.', catches: ['Looks only at the sum of a way', 'every-way'] },
    { name: 'Largest size, more current than food', size: 300, make: (r, n) => ({ water: r.list(n, () => r.ints(n, -1000, 200)) }), breaks: 'Keeping the best low point for each field. On such a long way, too little is left again and again for what comes next.', catches: ['Keeps the best low point for each field', 'every-way'] },
    { name: 'Largest size, food and current mixed', size: 300, make: 'random', breaks: 'Keeping the strongest way to each field, or only its sum. The best ways end strong, and what counts is how deep they dip early on.', catches: ['Looks only at the sum of a way', 'Keeps the strongest way to each field', 'every-way'] },
  ],
  random: (r, n) => {
    const rows = n ?? r.int(1, 4), cols = n ?? r.int(1, 4), most = n ? 1000 : 9
    return { water: r.list(rows, () => r.ints(cols, -most, n ? 400 : most)) }
  },
  approaches: [{ code: { js: `
function leastStrength(water) {
  const rows = water.length, cols = water[0].length;
  const need = Array.from({ length: rows + 1 }, () => new Array(cols + 1).fill(1e9));   //@ begin
  need[rows][cols - 1] = 1;                                //@ begin
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = cols - 1; c >= 0; c--) {
      const after = Math.min(need[r + 1][c], need[r][c + 1]);   //@ look
      need[r][c] = Math.max(1, after - water[r][c]);       //@ need
    }
  }
  return need[0][0];                                       //@ end
}
` } }],
}
