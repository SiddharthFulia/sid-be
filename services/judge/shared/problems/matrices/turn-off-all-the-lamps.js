// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const join = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)
const around = (r, c) => [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]
const after = (press) => press.map((row, r) => [...row].map((_, c) => around(r, c).reduce((x, [i, k]) => x ^ (+(press[i]?.[k] ?? 0)), 0)).join(''))
const rolledBoard = (r, rows, cols, share = 0.5) => range(0, rows).map(() => range(0, cols).map(() => (r.chance(share) ? '1' : '0')).join(''))
const RUN_DOWN = {
  python: `
def run_down(lamps, first):
    rows, cols = len(lamps), len(first)
    press = [first] + [[0] * cols for _ in range(rows)]
    for r in range(rows):
        here, above, below = press[r], press[r - 1] if r else [0] * cols, press[r + 1]
        for c in range(cols):
            x = here[c] ^ above[c] ^ (lamps[r][c] == "1")            #@ fall
            if c > 0:
                x ^= here[c - 1]                     #@ fall
            if c < cols - 1:
                x ^= here[c + 1]                     #@ fall
            below[c] = int(x)                        #@ fall
    return press
`,
  js: `
function runDown(lamps, first) {
  const rows = lamps.length, cols = first.length;
  const press = [first, ...lamps.map(() => new Uint8Array(cols))];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let x = press[r][c] ^ (lamps[r][c] === '1' ? 1 : 0);         //@ fall
      if (r > 0) x ^= press[r - 1][c];               //@ fall
      if (c > 0) x ^= press[r][c - 1];               //@ fall
      if (c < cols - 1) x ^= press[r][c + 1];        //@ fall
      press[r + 1][c] = x;                           //@ fall
    }
  }
  return press;
}
`,
  java: `
  static int[][] runDown(String[] lamps, int[] first) {
    int rows = lamps.length, cols = first.length;
    int[][] press = new int[rows + 1][cols];
    press[0] = first;
    for (int r = 0; r < rows; r++) {
      for (int c = 0; c < cols; c++) {
        int x = press[r][c] ^ (lamps[r].charAt(c) - '0');          //@ fall
        if (r > 0) x ^= press[r - 1][c];             //@ fall
        if (c > 0) x ^= press[r][c - 1];             //@ fall
        if (c < cols - 1) x ^= press[r][c + 1];      //@ fall
        press[r + 1][c] = x;                         //@ fall
      }
    }
    return press;
  }

  static String[] asText(int[][] press) {
    String[] out = new String[press.length - 1];
    for (int r = 0; r < out.length; r++) {
      StringBuilder row = new StringBuilder();
      for (int x : press[r]) row.append(x);
      out[r] = row.toString();
    }
    return out;
  }
`,
  cpp: `
vector<string> runDown(const vector<string>& lamps, const string& first) {
  int rows = lamps.size(), cols = first.size();
  vector<string> press(rows + 1, string(cols, '0'));
  press[0] = first;
  for (int r = 0; r < rows; r++) {
    for (int c = 0; c < cols; c++) {
      int x = press[r][c] ^ lamps[r][c];             //@ fall
      if (r > 0) x ^= press[r - 1][c] - '0';         //@ fall
      if (c > 0) x ^= press[r][c - 1] - '0';         //@ fall
      if (c < cols - 1) x ^= press[r][c + 1] - '0';  //@ fall
      press[r + 1][c] = '0' + x;                     //@ fall
    }
  }
  return press;
}
`,
}
export default {
  level: 'very hard',
  sections: ['bits', 'number-theory'],
  call: {
    name: 'switchOff',
    takes: { lamps: { type: 'string[]', label: 'Rows of lamps', least: 1, upTo: 999, most: 4 } },
    gives: 'string[]',
    valid({ lamps }) {
      const cols = lamps[0].length
      if (!cols || lamps.some((row) => row.length !== cols)) return 'Lamps: all rows need the same number of lamps, at least one.'
      if (cols > 999) return 'Lamps: at most 999 lamps in a row.'
      if (lamps.some((row) => /[^01]/.test(row))) return 'Lamps: use 1 for a lamp that is on and 0 for one that is off.'
    },
  },
  same: (got, want, { lamps }) => {
    if (!Array.isArray(got) || !want.length || !got.length) return Array.isArray(got) && got.length === want.length
    if (got.length !== lamps.length || got.some((row) => typeof row !== 'string' || row.length !== lamps[0].length || /[^01]/.test(row))) return false
    return after(got).every((row, r) => row === lamps[r])
  },
  examples: [
    { in: { lamps: ['000', '111', '110'] }, out: ['110', '001', '010'], why: 'Four switches. Look at the second lamp of the last row: it is changed once, by its own switch, and goes off. The first lamp of the first row is changed by its own switch and by the one beside it, so it stays off.' },
    { in: { lamps: ['10'] }, out: [], why: 'Both switches change both lamps. So the two are always changed together, and one of them stays on.' },
    { in: { lamps: ['11'] }, out: ['10'], why: 'One press of either switch is enough, so `01` is right as well.' },
  ],
  hidden: [
    { name: 'One lamp that is on', in: { lamps: ['1'] }, breaks: 'Asking only the lamps below for help. Here is no row below, so the switch of the lamp itself has to do it.', catches: ['Presses nothing in the first row'] },
    { name: 'One lamp that is off', in: { lamps: ['0'] }, breaks: 'Returning an empty list because nothing has to be done. That would mean it is impossible, but pressing nothing is an answer.' },
    { name: 'Five in a row, the middle one', in: { lamps: ['00100'] }, breaks: 'Calling it impossible because the equations do not fix every switch. They leave one free here, so there are two answers.', catches: ['Gives up when the equations leave a choice', 'Presses nothing in the first row'] },
    { name: 'Five in a row, the one beside it', in: { lamps: ['00010'] }, breaks: 'Returning switches although one equation says 0 = 1. Each switch changes an even number of the lamps 1, 2, 4 and 5, and one of these is on.', catches: ['Never notices that it is impossible'] },
    { name: 'A column of four', in: { lamps: ['1', '1', '0', '1'] }, breaks: 'Pressing every lamp that is on, from top to bottom. The next press lights lamps again that were put right before.', catches: ['Presses each lamp that is still on'] },
    { name: 'Two rows of three', in: { lamps: ['001', '110'] }, breaks: 'Taking a switch that is left free for an impossible case. Two of the three in the first row can be chosen at will here.', catches: ['Gives up when the equations leave a choice'] },
    { name: 'Four by four, all on', in: { lamps: ['1111', '1111', '1111', '1111'] }, breaks: 'Waiting for one equation for each switch of the first row. With four by four lamps nothing is left of them, so every first row works.', catches: ['Gives up when the equations leave a choice'] },
    { name: 'Four by four, a corner', in: { lamps: ['1000', '0000', '0000', '0000'] }, breaks: 'Returning what the run down gives without a look at the last row. No first row puts all its lamps right here.', catches: ['Never notices that it is impossible'] },
    { name: 'Ten rows of nine', size: 10, make: (r, n) => ({ lamps: rolledBoard(r, n, Math.max(1, Math.min(9, n - 1))) }), breaks: 'Reading the answer off a table that is a staircase only. The letters further right still stand in the upper equations.', catches: ['Reads the answer off too early', 'Presses nothing in the first row'] },
    { name: 'Twenty rows of eight', size: 20, make: (r, n) => ({ lamps: after(rolledBoard(r, n, Math.min(8, n))) }), breaks: 'Wanting a single answer. This board was made by pressing switches, so it can be solved, and six switches of the first row stay free.', catches: ['Gives up when the equations leave a choice'] },
    { name: 'Largest size, all on', size: 999, make: 'worst', breaks: 'Trying the first rows one after the other. Each try takes a million steps, and there are 2 to the power of 999 tries.', catches: ['try-first-rows', 'Gives up when the equations leave a choice'] },
    { name: 'Largest size, by chance', size: 999, make: 'random', breaks: 'Stopping once all equations are used. 32 of them have no letter left, and with lamps by chance one of these surely says 0 = 1.', catches: ['try-first-rows', 'Never notices that it is impossible'] },
    { name: 'Largest size, it can be done', size: 999, make: (r, n) => ({ lamps: after(rolledBoard(r, n, n)) }), breaks: 'Taking the 32 switches that stay free for a sign that nothing works. This board was made by pressing switches, so it can be done.', catches: ['try-first-rows', 'Gives up when the equations leave a choice', 'Reads the answer off too early'] },
    { name: 'A single long row', size: 998, make: (r, n) => ({ lamps: after(rolledBoard(r, 1, n)) }), breaks: 'Solving from the left and calling the last column impossible. In a row of 998 lamps one switch is free, and two answers are right.', catches: ['try-first-rows', 'Gives up when the equations leave a choice'] },
    { name: 'A single high column', size: 999, make: (r, n) => ({ lamps: rolledBoard(r, n, 1) }), breaks: 'Taking the first switch for 0. In one column the first switch decides all 998 others, and only the last lamp tells whether it was right.' },
  ],
  random(r, n) {
    if (n) return { lamps: rolledBoard(r, n, n) }
    const rows = r.int(1, 4), cols = r.int(1, 4)
    return { lamps: r.chance(0.5) ? after(rolledBoard(r, rows, cols)) : rolledBoard(r, rows, cols) }
  },
  worst: (n) => ({ lamps: Array(n).fill('1'.repeat(n)) }),
  approaches: [{ code: { js: `
// A sum of letters is a list of numbers with 32 bits. Bit c is the letter of column c.
const has = (sum, c) => (sum[c >> 5] >> (c & 31)) & 1;
const add = (sum, more) => { for (let w = 0; w < sum.length; w++) sum[w] ^= more[w]; };
const flip = (sum, c) => { sum[c >> 5] ^= 1 << (c & 31); };

function switchOff(lamps) {
  const rows = lamps.length, cols = lamps[0].length;
  const fresh = () => Array.from({ length: cols }, () => new Int32Array((cols >> 5) + 1));
  let above = fresh(), here = fresh(), below = fresh();
  for (let c = 0; c < cols; c++) flip(here[c], c);   //@ name
  for (const row of lamps) {
    for (let c = 0; c < cols; c++) {
      below[c].set(above[c]);                        //@ down
      add(below[c], here[c]);                        //@ down
      if (c > 0) add(below[c], here[c - 1]);         //@ down
      if (c < cols - 1) add(below[c], here[c + 1]);  //@ down
      if (row[c] === '1') flip(below[c], cols);      //@ down
    }
    [above, here, below] = [here, below, above];     //@ down
  }
  const table = here, holds = [];
  for (let c = 0; c < cols; c++) {
    const done = holds.length;
    let i = done;
    while (i < cols && !has(table[i], c)) i++;
    if (i === cols) continue;                        //@ free
    [table[done], table[i]] = [table[i], table[done]];             //@ swap
    for (let k = 0; k < cols; k++) {
      if (k !== done && has(table[k], c)) add(table[k], table[done]);      //@ clear
    }
    holds.push(c);
  }
  for (let i = holds.length; i < cols; i++) {
    if (has(table[i], cols)) return [];              //@ never
  }
  const first = new Uint8Array(cols);
  holds.forEach((c, i) => { first[c] = has(table[i], cols); });    //@ read
  const press = runDown(lamps, first);
  return press.slice(0, rows).map((row) => row.join(''));          //@ end
}
${RUN_DOWN.js}` } }],
}
