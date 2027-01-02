// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const digits = (r, n, some = '0123456789') => r.list(n, () => r.pick([...some])).join('')
const MOST = 500
function pick(row, size) {
  const stack = [], pushed = []
  let spare = row.length - size
  for (let i = 0; i < row.length; i++) {
    while (spare && stack.length && row[stack.at(-1)] < row[i]) { pushed.push([stack.pop(), i]); spare-- }
    stack.push(i)
  }
  return { places: stack.slice(0, size), pushed, rest: stack.slice(size) }
}
export default {
  level: 'hard',
  sections: ['greedy', 'two-pointers'],
  call: {
    name: 'largestNumber',
    takes: {
      first: { type: 'string', label: 'First belt', least: 0, upTo: MOST, most: 4, letters: '0-9', lettersSay: 'only digits from 0 to 9' },
      second: { type: 'string', label: 'Second belt', least: 0, upTo: MOST, most: 4, letters: '0-9', lettersSay: 'only digits from 0 to 9' },
      k: { type: 'int', label: 'Tiles to lay down', min: 1, max: 2 * MOST, most: 8 },
    },
    gives: 'string',
    valid: ({ first, second, k }) => (k > first.length + second.length ? `There ${first.length + second.length === 1 ? 'is only 1 tile' : `are only ${first.length + second.length} tiles`} on both belts, so k can't be ${k}.` : undefined),
  },
  examples: [
    { in: { first: '5284', second: '5446', k: 5 }, out: '85464', why: '5 and 2 fall from the first belt, and 8 is laid down. Then come 5, 4 and 6 from the second belt, where one 4 falls, and at the end the 4 of the first one.' },
    { in: { first: '90', second: '909', k: 5 }, out: '99090', why: 'All five tiles are needed, so only the order is open. The second 0 that is laid down has to wait until the last 9 is out.' },
    { in: { first: '00', second: '0', k: 2 }, out: '00', why: 'Two tiles make two digits, even if both are 0.' },
  ],
  hidden: [
    { name: 'One tile and an empty belt', in: { first: '', second: '5', k: 1 }, breaks: 'Looking at the front tile of a belt that has none.' },
    { name: 'A belt with too few tiles', in: { first: '9', second: '12', k: 3 }, breaks: 'Asking a belt for more digits than it has. The first belt can give one tile only, and a shorter text like 92 looks larger than 912.', catches: ['Asks a belt for more than it has'] },
    { name: 'The second belt is empty', in: { first: '3091', second: '', k: 3 }, breaks: 'Pushing off every smaller digit that can be pushed off. Only one may go, and then the 0 is the one: 391.', catches: ['Asks a belt for more than it has'] },
    { name: 'Equal until one belt ends', in: { first: '83', second: '838', k: 5 }, breaks: 'Comparing only the next tiles. Both belts begin with 83, and only after that one of them has an 8 to offer.', catches: ['Compares only the next tile', 'Keeps one of several equal places'] },
    { name: 'Chosen after joining', in: { first: '19', second: '5', k: 2 }, breaks: 'Joining the belts to the largest number first and leaving digits out later. That gives 519 and then 59, but 95 is possible.', catches: ['Joins the belts first and picks later'] },
    { name: 'Belts that take turns', in: { first: '86', second: '75', k: 4 }, breaks: 'Emptying one belt and then the other. The best order changes the belt after every tile.', catches: ['Empties one belt after the other'] },
    { name: 'Zeros at the front', in: { first: '0', second: '00', k: 3 }, breaks: 'Turning the text into a number on the way. Then only one 0 is left of the three.', catches: ['Loses the zeros at the front'] },
    { name: 'The same digit twice', in: { first: '4185', second: '482', k: 5 }, breaks: 'Going on with one of the places where a digit is found and forgetting the other one. Only one of them leads to the best end.', catches: ['Joins the belts first and picks later', 'Keeps one of several equal places'] },
    { name: 'Too long for a number type', size: 30, make: (r, n) => ({ first: digits(r, n, '12'), second: digits(r, n, '12'), k: n }), breaks: 'Turning two results into numbers to compare them. With 30 digits they are rounded, and a later and larger one looks the same.', catches: ['Compares as numbers'] },
    { name: 'Largest size, by chance', size: MOST, make: 'random', breaks: 'Trying the choices one by one, and keeping a text for each pair of places.', catches: ['text-for-each-pair', 'Compares as numbers', 'Joins the belts first and picks later'] },
    { name: 'Largest size, all tiles', size: MOST, make: (r, n) => ({ first: digits(r, n, '12'), second: digits(r, n, '12'), k: 2 * n }), breaks: 'Comparing one tile ahead. No tile may fall, and with two digits only the same one lies at the front of both belts again and again.', catches: ['text-for-each-pair', 'Compares only the next tile', 'Keeps one of several equal places', 'Empties one belt after the other'] },
    { name: 'Largest size, only zeros', size: MOST, make: 'worst', want: ({ k }) => '0'.repeat(k), breaks: 'A comparison that always runs to the end, and numbers instead of texts.', catches: ['text-for-each-pair', 'Loses the zeros at the front'] },
    { name: 'Largest size, different at the very end', size: MOST, make: (r, n) => ({ first: '7'.repeat(n - 1) + '5', second: '7'.repeat(n - 1) + '9', k: n + (n >> 1) }), breaks: 'Comparing a few tiles and then giving up. The two belts are alike in all tiles but the last.', catches: ['text-for-each-pair'] },
  ],
  random(r, n = r.int(1, 4)) {
    if (n > 4) return { first: digits(r, n), second: digits(r, n), k: n }
    const some = r.pick(['0123456789', '123', '12', '5678', '019']), a = r.int(0, n), b = r.int(a ? 0 : 1, 4)
    return { first: digits(r, a, some), second: digits(r, b, some), k: r.int(1, a + b) }
  },
  worst: (n) => ({ first: '0'.repeat(n), second: '0'.repeat(n), k: 2 * n }),
  approaches: [{ code: { js: `
function nextPlaces(row) {
  const table = [Array(10).fill(row.length)];
  for (let i = row.length - 1; i >= 0; i--) {
    table.push([...table.at(-1)]);
    table.at(-1)[row[i]] = i;
  }
  return table.reverse();
}

function largestNumber(first, second, k) {
  const n = first.length, m = second.length, none = m + 1;
  const one = nextPlaces(first), two = nextPlaces(second);
  let reach = Array(n + 1).fill(none), number = "";     //@ begin
  reach[0] = 0;                                         //@ begin
  for (let need = k - 1; need >= 0; need--) {
    let digit = 9;
    for (; ; digit--) {
      const after = Array(n + 1).fill(none);
      let found = false;
      for (let i = 0; i <= n; i++) {                    //@ try
        const j = reach[i];                             //@ try
        if (j === none) continue;
        const p = one[i][digit], q = two[j][digit];     //@ try
        if (p < n && n - p - 1 + m - j >= need) {       //@ try
          after[p + 1] = Math.min(after[p + 1], j);     //@ try
          found = true;
        }
        if (q < m && n - i + m - q - 1 >= need) {       //@ try
          after[i] = Math.min(after[i], q + 1);         //@ try
          found = true;
        }
      }
      if (found) {
        reach = after;                                  //@ keep
        break;
      }
    }
    number += digit;                                    //@ keep
  }
  return number;                                        //@ end
}
` } }],
}
