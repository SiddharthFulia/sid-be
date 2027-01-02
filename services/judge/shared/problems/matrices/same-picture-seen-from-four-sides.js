// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (k, one) => (k === 1 ? `1 ${one}` : `${k} ${one}s`)
const ABC = 'abcdefghijklmnopqrstuvwxyz'
const paint = (rows, cols, letter) => range(0, rows).map((r) => range(0, cols).map((c) => letter(r, c)).join(''))
const half = (n) => Math.max(1, n >> 1)
export default {
  level: 'very hard',
  sections: ['hashing', 'strings'],
  call: {
    name: 'photoGroups',
    takes: {
      land: { type: 'string[]', label: 'Rows of the land', least: 1, upTo: 350, most: 5 },
      tall: { type: 'int', label: 'Rows of a photo', min: 1, max: 350 },
      wide: { type: 'int', label: 'Columns of a photo', min: 1, max: 350 },
    },
    gives: 'int[]',
    valid({ land, tall, wide }) {
      const cols = land[0].length
      if (!cols || land.some((row) => row.length !== cols)) return 'Land: all rows need the same number of squares, at least one.'
      if (cols > 350) return 'Land: at most 350 squares in a row.'
      if (land.some((row) => /[^a-z]/.test(row))) return 'Land: use small letters from a to z.'
      if (tall > land.length || wide > cols) return 'A photo may not be larger than the land.'
    },
  },
  examples: [
    { in: { land: ['abac', 'bcbb', 'aaac', 'cbab'], tall: 2, wide: 2 }, out: [4, 4], why: 'No two of the 9 photos look alike as they are. Turned and flipped there are only 4 kinds, and the one with two a side by side, a b and a c is taken at 4 places.' },
    { in: { land: ['abcab'], tall: 1, wide: 3 }, out: [3, 1], why: 'The photos are abc, bca and cab. Read backwards they are cba, acb and bac, so none of them lies on another.' },
    { in: { land: ['zzz', 'zzz'], tall: 2, wide: 2 }, out: [1, 2], why: 'Both photos show the same ground everywhere. It does not matter that this one looks the same from all sides.' },
  ],
  hidden: [
    { name: 'A single square', in: { land: ['q'], tall: 1, wide: 1 }, breaks: 'Sliding on before the first photo is complete. There is just one, and it is one square large.' },
    { name: 'One row', in: { land: ['abcbaabb'], tall: 1, wide: 3 }, breaks: 'Turning photos that are not square by a quarter. Three squares side by side never lie on three above each other.' },
    { name: 'One column', in: { land: ['a', 'b', 'b', 'a', 'b'], tall: 2, wide: 1 }, breaks: 'Mixing up rows and columns. The photos are high and narrow here, and so is the land.' },
    { name: 'The same in all four corners', in: { land: ['bcab', 'aaac', 'caaa', 'bacb'], tall: 2, wide: 2 }, breaks: 'Turning only by half. Each corner shows the same ground, turned by one more quarter.', catches: ['Turns only by half'] },
    { name: 'Flipped over', in: { land: ['aaaa', 'cbbc'], tall: 2, wide: 2 }, breaks: 'Turning without flipping. The left and the right photo mirror each other, and no turn brings them together.', catches: ['Turns but does not flip'] },
    { name: 'The same letters, other neighbours', in: { land: ['abxab', 'cdxdc'], tall: 2, wide: 2 }, breaks: 'Comparing only which letters are in a photo. On the left a lies beside c, on the right it does not.', catches: ['Compares only the letters'] },
    { name: 'Only the edges change', in: { land: ['caccbc', 'bbbaba', 'eadebd'], tall: 3, wide: 3 }, breaks: 'Using one multiplier for rows and columns. Then a letter counts the same everywhere on a slanted line.', catches: ['One multiplier for both directions'] },
    { name: 'Two rows of three', in: { land: ['aabaa', 'babab', 'aabaa'], tall: 2, wide: 3 }, breaks: 'Giving up turns altogether when a photo is not square. By half it can still be turned, and flipped too.', catches: ['Turns but does not flip'] },
    { name: 'Forty rows, two letters', size: 40, make: (r, n) => ({ land: paint(n, n, () => r.pick(['a', 'b'])), tall: Math.min(3, n), wide: Math.min(3, n) }), breaks: 'Taking each kind for eight forms. A photo that looks alike from several sides has fewer.', catches: ['Divides by eight', 'Turns only by half', 'Turns but does not flip', 'One multiplier for both directions'] },
    { name: 'Thirty rows, photos of two by four', size: 30, make: (r, n) => ({ land: paint(n, n + 5, () => r.pick(['a', 'b'])), tall: 2, wide: 4 }), breaks: 'Dividing the number of photos by four. Many of these look the same after half a turn or after a flip.', catches: ['Divides by eight', 'Adds the forms up'] },
    { name: 'One very long row', size: 350, make: (r, n) => ({ land: [paint(1, n, () => r.pick(['a', 'b', 'c']))[0]], tall: 1, wide: Math.max(1, n >> 3) }), breaks: 'Making tables as high as they are wide. The land has one row here and 350 columns.' },
    { name: 'Largest size, one kind of ground', size: 350, make: 'worst', want: ({ land, tall, wide }) => [1, (land.length - tall + 1) * (land[0].length - wide + 1)], breaks: 'Writing out the forms of each photo. All of them are equal, so no comparison ends before the last square.', catches: ['write-out-all-forms'] },
    { name: 'Largest size, by chance', size: 350, make: 'random', breaks: 'Keeping the photos themselves as names. All of them are different, and together they have almost a billion squares.', catches: ['write-out-all-forms'] },
    { name: 'Largest size, a pattern', size: 350, make: (r, n) => ({ land: paint(n, n, (i, k) => ABC[(i * i + 2 * k * k + i * k) % 11]), tall: half(n), wide: half(n) }), breaks: 'Hoping that two photos differ early. The ground repeats itself every 11 squares, so many photos are equal.', catches: ['write-out-all-forms', 'Divides by eight'] },
    { name: 'Largest size, a single photo', size: 350, make: (r, n) => ({ land: paint(n, n, () => r.pick([...ABC])), tall: n, wide: n }), want: () => [1, 1], breaks: 'Leaving no room for a photo that covers the whole land. It is the only one.' },
  ],
  random(r, n) {
    if (n) return { land: paint(n, n, () => r.pick([...ABC])), tall: half(n), wide: half(n) }
    const rows = r.int(1, 5), cols = r.int(1, 6), letters = r.pick([['a', 'b'], ['a', 'b', 'c']]), side = r.int(1, Math.min(rows, cols)), even = r.chance(0.6)
    return { land: paint(rows, cols, () => r.pick(letters)), tall: even ? side : r.int(1, rows), wide: even ? side : r.int(1, cols) }
  },
  worst: (n) => ({ land: paint(n, n, () => 'm'), tall: half(n), wide: half(n) }),
  approaches: [{ code: { js: `
const MOD = 67108859;                                // products stay below 2^53

function power(base, times) {
  let value = 1;
  while (times-- > 0) value = (value * base) % MOD;
  return value;
}

function onePrint(land, tall, wide, across, down) {
  let lost = power(across, wide);
  const strips = land.map((row) => {                 //@ across
    let value = 0;                                   //@ across
    const line = row.map((x, c) => {                 //@ across
      value = value * across + x - (c < wide ? 0 : row[c - wide] * lost);  //@ across
      value = ((value % MOD) + MOD) % MOD;           //@ across
      return value;                                  //@ across
    });
    return line.slice(wide - 1);                     //@ across
  });
  lost = power(down, tall);
  let now = strips[0].map(() => 0);
  const table = strips.map((strip, r) => {           //@ down
    now = now.map((v, c) => {                        //@ down
      const value = v * down + strip[c] - (r < tall ? 0 : strips[r - tall][c] * lost);   //@ down
      return ((value % MOD) + MOD) % MOD;            //@ down
    });
    return now;                                      //@ down
  });
  return table.slice(tall - 1);                      //@ down
}

const turned = (table) => table[0].map((_, c) => table.map((row) => row[c]).reverse());
const flipped = (table) => table.map((row) => [...row].reverse());

function photoGroups(land, tall, wide) {
  const base = () => 1000 + Math.floor(Math.random() * (MOD - 1000));
  const [a, b, c, d] = [base(), base(), base(), base()];
  const fingerprints = () => {                       // 26 bits are too few, so join two
    const high = onePrint(land, tall, wide, a, b), low = onePrint(land, tall, wide, c, d);
    return high.map((row, i) => row.map((x, k) => x * MOD + low[i][k]));
  };
  land = land.map((row) => [...row].map((x) => x.charCodeAt(0)));
  let names = fingerprints();                        //@ first
  for (let side = 1; side < 8; side++) {
    land = turned(land);                             //@ turn
    names = turned(names);                           //@ turn
    if (side === 4) {
      land = flipped(land);                          //@ flip
      names = flipped(names);                        //@ flip
    }
    if (side % 2 === 0 || tall === wide) {
      const prints = fingerprints();                 //@ smaller
      names = names.map((row, i) => row.map((x, k) => Math.min(x, prints[i][k])));     //@ smaller
    }
  }
  const places = new Map();                          //@ count
  let most = 0;                                      //@ count
  for (const name of names.flat()) {                 //@ count
    places.set(name, (places.get(name) ?? 0) + 1);   //@ count
    most = Math.max(most, places.get(name));         //@ count
  }
  return [places.size, most];                        //@ end
}
` } }],
}
