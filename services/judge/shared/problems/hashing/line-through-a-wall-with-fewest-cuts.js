// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const total = (row) => row.reduce((sum, width) => sum + width, 0)
export default {
  level: 'medium',
  call: {
    name: 'fewestCuts',
    takes: { wall: { type: 'int[][]', label: 'Rows of brick widths', min: 1, max: 1000000000, least: 1, upTo: 10000, most: 6 } },
    gives: 'int',
    valid({ wall }) {
      if (wall.some((row) => !row.length)) return 'Each row needs at least one brick.'
      if (wall.some((row) => total(row) !== total(wall[0]))) return 'All rows have to be equally wide.'
      if (total(wall[0]) > 1000000000) return 'The wall can be at most 1,000,000,000 wide.'
      if (total(wall[0]) < 2) return 'The wall has to be at least 2 wide, or there is no place inside it.'
      if (wall.flat().length > 20000) return 'At most 20,000 bricks are allowed.'
    },
  },
  examples: [
    { in: { wall: [[2, 3, 2], [4, 3], [1, 1, 5], [2, 2, 3], [5, 2]] }, out: 2, why: 'At distance 2 from the left, three of the five rows have a joint. Only two bricks have to be cut there: the 4 in the second row and the 5 in the last.' },
    { in: { wall: [[3, 1], [1, 3], [2, 2]] }, out: 2, why: 'No two joints lie below each other. Wherever the groove runs, at most one row lets it through.' },
    { in: { wall: [[4], [4], [4]] }, out: 3, why: 'There is no joint at all, so each row costs one brick.' },
    { in: { wall: [[1, 2, 1], [3, 1], [1, 1, 1, 1]] }, out: 0, why: 'All three rows have a joint at 3. The groove needs no brick at all.' },
  ],
  cases: [
    { name: 'One brick', in: { wall: [[2]] } },
    { name: 'One row with a joint', in: { wall: [[2, 3]] } },
    { name: 'As many bricks before, but another place', in: { wall: [[1, 2, 3], [3, 2, 1], [2, 2, 2]] } },
    { name: 'The first row has no joint', in: { wall: [[6], [2, 4], [2, 3, 1], [5, 1]] } },
    { name: 'Joints with a gap between them', in: { wall: [[1, 4], [1, 4], [3, 2], [2, 3], [3, 2], [3, 2]] } },
    { name: 'A narrow wall', in: { wall: [[1, 1], [2], [2], [1, 1]] } },
    { name: 'Joints in a stair', in: { wall: [[1, 4], [2, 3], [3, 2], [4, 1]] } },
    { name: 'The widest wall', in: { wall: [[1000000000], [500000000, 500000000], [499999999, 500000001]] } },
  ],
  large: [1000, 20000],
  random(r, n) {
    if (!n) {
      const wide = r.int(3, 8)
      return { wall: r.list(r.int(2, 5), () => { const row = []; for (let left = wide; left > 0;) { const width = Math.min(left, r.int(1, 4)); row.push(width); left -= width } return row }) }
    }
    // Two bricks to a row on average: single bricks and rows of three, with joints that repeat
    const wide = 1000000000, places = [...new Set(r.list(30, () => r.int(1, wide - 1)))].sort((a, b) => a - b)
    return { wall: Array.from({ length: n >> 1 }, (_, i) => {
      if (i % 2) return [wide]
      const a = r.int(0, places.length - 2), b = r.int(a + 1, places.length - 1)
      return [places[a], places[b] - places[a], wide - places[b]]
    }) }
  },
  worst: (n) => ({ wall: Array.from({ length: 4 }, () => Array(n >> 2).fill(2)) }),
  approaches: [{ code: { js: `
function fewestCuts(wall) {
  const joints = new Map();                      //@ begin
  let most = 0;                                  //@ begin
  for (const row of wall) {
    let x = 0;
    for (let i = 0; i < row.length - 1; i++) {
      x += row[i];                               //@ joint
      const here = (joints.get(x) ?? 0) + 1;
      joints.set(x, here);                       //@ note
      most = Math.max(most, here);               //@ most
    }
  }
  return wall.length - most;                     //@ end
}
` } }],
}
