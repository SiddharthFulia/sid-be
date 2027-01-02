// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const block = (top, left, side, tall = side) => range(top, top + tall).flatMap((r) => range(left, left + side).map((c) => [r, c]))
const paint = (rows, cols, colour) => range(0, rows).map((r) => range(0, cols).map((c) => colour(r, c)).join(''))
const COLOURS = 'bgory'
export default {
  level: 'very hard',
  sections: ['hashing', 'strings'],
  call: {
    name: 'cushionSide',
    takes: { cloth: { type: 'string[]', label: 'Rows of the cloth', least: 1, upTo: 500, most: 6 } },
    gives: 'int',
    valid({ cloth }) {
      const cols = cloth[0].length
      if (!cols || cloth.some((row) => row.length !== cols)) return 'Cloth: all rows need the same number of fields, at least one.'
      if (cols > 500) return 'Cloth: at most 500 fields in a row.'
      if (cloth.some((row) => /[^a-z]/.test(row))) return 'Cloth: use only small letters from a to z.'
    },
  },
  examples: [
    { in: { cloth: ['rybory', 'bbyrbb', 'rboyby', 'ybyobo', 'bbryby'] }, out: 4, why: 'The square with the rows byrb, boyb, byob and bryb. Turned by half a turn, its last row read backwards is the first one again. Side 5 fits at two places, and neither looks the same.' },
    { in: { cloth: ['goyrr', 'gyyoy', 'ogrry'] }, out: 3, why: 'The three columns on the right, with the rows yrr, yoy and rry. No square with side 2 looks the same here, and still one with side 3 does.' },
    { in: { cloth: ['gggg'] }, out: 1, why: 'The row reads the same in both directions, but a square of one row has only one field.' },
  ],
  hidden: [
    { name: 'A single field', in: { cloth: ['y'] }, breaks: 'Starting with a best side of 0 and looking only at squares that are larger than one field.' },
    { name: 'One column', in: { cloth: ['b', 'r', 'b', 'r', 'b'] }, breaks: 'Reading beyond the edge. The column reads the same in both directions, but no larger square fits into it.' },
    { name: 'Two by two, crosswise', in: { cloth: ['gr', 'rg'] }, breaks: 'Comparing with the mirror image. Half a turn swaps the corners across, and these have the same colour.', catches: ['Compares with the mirror image', 'Takes only fields as centres'] },
    { name: 'Side three, but no side two', in: { cloth: ['bbgyo', 'gbgyg', 'gbbgo'] }, breaks: 'Going up side by side and stopping at the first that is found nowhere. Side 2 is missing here, side 3 is there.', catches: ['Halves over all sides at once', 'Asks each corner for one more'] },
    { name: 'Side five, but no side four', in: { cloth: ['gbgror', 'byroyr', 'rygyrr', 'yorybr', 'orgbgy'] }, breaks: 'Growing by one from each corner. Here sides 1, 3 and 5 work, and there is neither a 2 nor a 4.', catches: ['Asks each corner for one more', 'Halves over all sides at once'] },
    { name: 'Equal along the slope', in: { cloth: ['rgo', 'bro', 'yyb'] }, breaks: 'Using one factor for rows and columns. g and b lie on the same slope, and nobody notices that they would change places.', catches: ['Uses one factor for rows and columns'] },
    { name: 'Twenty rows of thirty', size: 30, make: (r, n) => ({ cloth: paint(Math.max(1, n - 10), n, () => r.pick(['b', 'y'])) }), breaks: 'Mixing up rows and columns in the weights. Only a cloth that is not square shows it.', catches: ['Takes only fields as centres', 'Uses one factor for rows and columns'] },
    { name: 'Largest size, by chance', size: 500, make: 'random', breaks: 'Asking all 42 million squares. Here most of them are wrong already at a corner, and still they are too many for a slow language.', catches: ['Uses one factor for rows and columns'] },
    { name: 'Largest size, one colour', size: 500, make: 'worst', want: ({ cloth }) => Math.min(cloth.length, cloth[0].length), breaks: 'Growing ring by ring around every centre. No ring ever differs, so each centre goes on to the edge.', catches: ['grow-around-every-centre'] },
    { name: 'Largest size, four odd fields', size: 500, make: (r, n) => { const odd = new Set(r.list(4, () => r.int(0, n * n - 1))); return { cloth: paint(n, n, (i, k) => (odd.has(i * n + k) ? 'r' : 'g')) } }, breaks: 'Hoping that a wrong square shows itself early. Most rings are all green, and the red field lies far outside.', catches: ['grow-around-every-centre'] },
    { name: 'Largest size, the whole cloth', size: 500, make: (r, n) => { const list = r.list(n * n, () => r.pick([...COLOURS])); return { cloth: paint(n, n, (i, k) => list[Math.min(i * n + k, n * n - 1 - i * n - k)]) } }, want: ({ cloth }) => cloth.length, breaks: 'Halving over all sides. Side 500 works, but hardly any odd side does, so the halving turns to the small ones.', catches: ['Halves over all sides at once', 'Asks each corner for one more'] },
    { name: 'Three rows, very wide', size: 500, make: (r, n) => ({ cloth: paint(3, n, () => r.pick(['b', 'o'])) }), breaks: 'Taking the longer side for the limit. The squares are never higher than three rows.' },
    { name: 'Four columns, very high', size: 500, make: (r, n) => ({ cloth: paint(n, 4, () => r.pick(['b', 'g', 'r'])) }), breaks: 'Weights for as many rows as columns. Here the powers for the rows have to go on to 500.' },
  ],
  random(r, n) {
    if (n) return { cloth: paint(n, n, () => r.pick(['b', 'y'])) }
    const rows = r.int(1, 6), cols = r.int(1, 6), some = [...COLOURS].slice(0, r.int(2, 4))
    const cloth = range(0, rows).map(() => range(0, cols).map(() => r.pick(some)))
    if (r.chance(0.5)) {
      const side = r.int(1, Math.min(rows, cols)), top = r.int(0, rows - side), left = r.int(0, cols - side)
      for (const [i, k] of block(0, 0, side)) cloth[top + side - 1 - i][left + side - 1 - k] = cloth[top + i][left + k]
    }
    return { cloth: cloth.map((row) => row.join('')) }
  },
  worst: (n) => ({ cloth: paint(n, n, () => 'o') }),
  approaches: [{ code: { js: `
const MOD = 67108859;                                // Products stay below 2^53

function oneCheck(cloth) {
  const rows = cloth.length, cols = cloth[0].length;
  const powers = (many) => {
    const x = 1000 + Math.floor(Math.random() * (MOD - 1000)), list = [1];
    while (list.length < many) list.push((list.at(-1) * x) % MOD);
    return list;
  };
  const sumsFromCorner = (a, b) => {
    const whole = [new Float64Array(cols + 1)];
    for (let r = 0; r < rows; r++) {
      const line = new Float64Array(cols + 1);
      for (let c = 0, h = 0; c < cols; c++) {
        h = (h + cloth[r].charCodeAt(c) * b[c]) % MOD;
        line[c + 1] = (whole[r][c + 1] + a[r] * h) % MOD;
      }
      whole.push(line);
    }
    return (top, left, low, far) => {
      const t = whole[top], u = whole[low];          //@ ask
      return (u[far] - t[far] - u[left] + t[left] + 2 * MOD) % MOD;        //@ ask
    };
  };
  const a = powers(rows), b = powers(cols);          //@ weights
  const there = sumsFromCorner(a, b);                //@ tables
  const back = sumsFromCorner([...a].reverse(), [...b].reverse());         //@ tables
  return (top, left, side) => {
    const low = top + side, far = left + side;
    const x = there(top, left, low, far) * ((a[rows - low] * b[cols - far]) % MOD);        //@ ask
    const y = back(top, left, low, far) * ((a[top] * b[left]) % MOD);      //@ ask
    return x % MOD === y % MOD;                      //@ ask
  };
}

function cushionSide(cloth) {
  const rows = cloth.length, cols = cloth[0].length;
  const first = oneCheck(cloth), second = oneCheck(cloth);         // 26 bits alone are too few
  let best = 1;
  for (let u = 0; u < 2 * rows - 1; u++) {           // twice the row of the centre
    for (let v = u % 2; v < 2 * cols - 1; v += 2) {  // twice its column
      let side = best + 1 + ((best + u) % 2);        //@ side
      const room = 1 + Math.min(u, v, 2 * rows - 2 - u, 2 * cols - 2 - v); //@ place
      while (side <= room) {
        const top = (u - side + 1) / 2, left = (v - side + 1) / 2;         //@ ask
        if (!first(top, left, side) || !second(top, left, side)) break;    //@ ask
        best = side;                                 //@ better
        side += 2;                                   //@ better
      }
    }
  }
  return best;                                       //@ end
}
` } }],
}
