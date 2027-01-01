// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, one, more) => (n === 1 ? `1 ${one}` : `${n} ${more}`)
export default {
  level: 'hard',
  sections: ['matrices'],
  call: {
    name: 'countPlaces',
    takes: {
      floor: { type: 'string[]', label: 'Rows of the floor', least: 1, upTo: 300, most: 5 },
      picture: { type: 'string[]', label: 'Rows of the picture', least: 1, upTo: 150, most: 4 },
    },
    gives: 'int',
    valid({ floor, picture }) {
      for (const [name, rows, most] of [['Rows of the floor', floor, 300], ['Rows of the picture', picture, 150]]) {
        if (rows.some((row) => !/^[a-i]+$/.test(row) || row.length > most)) return `${name}: 1 to ${most} letters from a to i in each row.`
        if (rows.some((row) => row.length !== rows[0].length)) return `${name}: all rows need the same length.`
      }
    },
  },
  examples: [
    { in: { floor: ['ababc', 'babaa', 'cbacb'], picture: ['ab', 'ba'] }, out: 3, why: 'The picture begins in row 0 at the columns 0 and 2, and in row 1 at column 1. The third place overlaps both others.' },
    { in: { floor: ['aaaa', 'aaaa'], picture: ['aa'] }, out: 6, why: 'In each of the two rows it begins at the columns 0, 1 and 2.' },
    { in: { floor: ['cab', 'cab'], picture: ['ab', 'ca'] }, out: 0, why: 'Both rows of the picture are there, “ab” in row 0 and “ca” in row 1. But they do not begin at the same column.' },
  ],
  hidden: [
    { name: 'One stone', in: { floor: ['a'], picture: ['a'] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'One stone of another colour', in: { floor: ['a'], picture: ['b'] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'As large as the floor', in: { floor: ['abc', 'def'], picture: ['abc', 'def'] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Higher than the floor', in: { floor: ['ab'], picture: ['ab', 'ab'] }, breaks: 'Code that reads below the last row of the floor. Here the picture has more rows than the floor, so it can be nowhere.' },
    { name: 'Wider than the floor', in: { floor: ['a', 'a'], picture: ['aa'] }, breaks: 'Code that reads past the right edge of the floor. Here the picture is wider than the floor, so it can be nowhere.' },
    { name: 'Two equal rows and another one', in: { floor: ['abab', 'abab', 'abba', 'baab'], picture: ['ab', 'ab', 'ba'] }, breaks: 'Code that adds up the colours and forgets their order.', catches: ['Finds the rows, but not at the same column', 'Leaves out the last row and the last column of places', 'Adds up the colours and forgets their order'] },
    { name: 'Only in the last corner', in: { floor: ['aaaa', 'aaaa', 'aaab'], picture: ['aa', 'ab'] }, breaks: 'Code that leaves out the last row and the last column of places.', catches: ['Finds the rows, but not at the same column', 'Leaves out the last row and the last column of places'] },
    { name: 'The right colours in the wrong order', in: { floor: ['abba', 'baab'], picture: ['ab', 'ab'] }, breaks: 'Code that finds the rows, but not at the same column.', catches: ['Finds the rows, but not at the same column', 'Adds up the colours and forgets their order'] },
    { name: 'One column of stones', in: { floor: ['a', 'b', 'a', 'b'], picture: ['a', 'b'] }, breaks: 'Code that leaves out the last row and the last column of places.', catches: ['Leaves out the last row and the last column of places'] },
    { name: 'All nine colours', in: { floor: ['abcdefghi', 'bcdefghia'], picture: ['ghi', 'hia'] }, breaks: 'Code that leaves out the last row and the last column of places.', catches: ['Leaves out the last row and the last column of places'] },
    { name: 'Two hits share a stone', in: { floor: ['aaaab'], picture: ['aa'] }, breaks: 'Code that goes on behind the picture after each hit.', catches: ['Goes on behind the picture after each hit'] },
    { name: 'Random, size 300', size: 300, make: 'random', breaks: 'Code that adds up the colours and forgets their order.', catches: ['Finds the rows, but not at the same column', 'Adds up the colours and forgets their order'] },
    { name: 'Hardest, size 300', size: 300, make: 'worst', breaks: 'Code that goes on behind the picture after each hit.', catches: ['Goes on behind the picture after each hit', 'Finds the rows, but not at the same column'], near: ['lay-it-everywhere: js'] },
  ],
  random(r, n) {
    const high = n ?? r.int(1, 4), wide = n ?? r.int(1, 5), letters = n ? r.pick(['ab', 'abc', 'abcdefghi']) : r.pick(['ab', 'ab', 'abc'])
    // A large floor repeats a small tile, with some wrong stones in it.
    const tile = range(0, r.int(1, 7)).map(() => ''), across = r.int(1, 7), rows = tile.map(() => r.word(across, letters))
    const floor = range(0, high).map((y) => (n ? rows[y % rows.length].repeat(Math.ceil(wide / across)).slice(0, wide) : r.word(wide, letters)))
    if (n) for (let i = 0; i < n / 6; i++) { const y = r.int(0, n - 1), x = r.int(0, n - 1); floor[y] = floor[y].slice(0, x) + r.pick([...letters]) + floor[y].slice(x + 1) }
    const h = r.int(1, n ? Math.ceil(n / 3) : Math.min(high, 3)), w = r.int(1, n ? Math.ceil(n / 3) : Math.min(wide, 3))
    const y = r.int(0, high - h), x = r.int(0, wide - w), own = !n && r.chance(0.2), size = r.int(1, 3)
    return { floor, picture: own ? range(0, r.int(1, 3)).map(() => r.word(size, letters)) : floor.slice(y, y + h).map((row) => row.slice(x, x + w)) }
  },
  worst(n) {
    const half = Math.max(1, Math.floor(n / 2)), row = 'a'.repeat(n)
    return { floor: range(0, n).map((y) => (y < n - 1 ? row : `${row.slice(1)}b`)), picture: Array(half).fill('a'.repeat(half)) }
  },
  approaches: [{ code: { js: `
const PRIME = 1099511627689, BASE = 1009;

function roll(digits, size) {
  let worth = 1, value = 0;
  for (let i = 0; i < size; i++) worth = (worth * BASE) % PRIME;
  const values = [];
  for (let i = 0; i < digits.length; i++) {
    value = (value * BASE + digits[i]) % PRIME;            //@ in
    if (i >= size) {
      value = (value - digits[i - size] * worth) % PRIME;  //@ out
      if (value < 0) value += PRIME;
    }
    if (i >= size - 1) values.push(value);
  }
  return values;
}

function countPlaces(floor, picture) {
  const h = picture.length, w = picture[0].length;
  const digitsOf = (row) => [...row].map((stone) => stone.charCodeAt(0) - 96);
  const numbers = new Map();
  const wanted = picture.map((row) => {
    const [value] = roll(digitsOf(row), w);
    if (!numbers.has(value)) numbers.set(value, numbers.size + 1);   //@ number
    return numbers.get(value);
  });
  const [goal] = roll(wanted, h);                          //@ goal

  const found = floor.map((row) => {
    return roll(digitsOf(row), w).map((value) => numbers.get(value) ?? 0);   //@ look
  });

  let places = 0;
  for (let c = 0; c < found[0].length; c++) {
    for (const value of roll(found.map((row) => row[c]), h)) {
      if (value === goal) places++;                        //@ count
    }
  }
  return places;                                           //@ end
}
` } }],
}
