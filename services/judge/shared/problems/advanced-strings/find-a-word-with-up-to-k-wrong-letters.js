// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['binary-search'],
  call: {
    name: 'placesOfTheme',
    takes: {
      piece: { type: 'string', label: 'Piece', least: 1, upTo: 20000, most: 10, letters: 'a-g', lettersSay: 'only the notes a to g' },
      theme: { type: 'string', label: 'Theme', least: 1, upTo: 10000, most: 10, letters: 'a-g', lettersSay: 'only the notes a to g' },
      k: { type: 'int', label: 'Wrong notes allowed', min: 0, max: 5, most: 5 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { piece: 'gagdgafaga', theme: 'gagaga', k: 1 }, out: [0, 4], why: 'At place 0 only the d is wrong, at place 4 only the f. At place 2 both of them are, and that is one too many.' },
    { in: { piece: 'cabbage', theme: 'age', k: 2 }, out: [1, 4], why: '“abb” has the a in common with the theme, “age” has everything. At place 5 only two notes are left, so the theme would stick out.' },
    { in: { piece: 'bababab', theme: 'bab', k: 0 }, out: [0, 2, 4], why: 'No note may be wrong, so this is an ordinary search. The places overlap.' },
  ],
  hidden: [
    { name: 'It fits from the middle of a failed try', in: { piece: 'cdcdcedcdce', theme: 'cdce', k: 0 }, breaks: 'Code that goes on behind the last wrong note, not at the next place.', catches: ['Goes on behind the last wrong note, not at the next place', 'Forgets to start the count anew at each place'] },
    { name: 'One note, a wrong one', in: { piece: 'c', theme: 'd', k: 0 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'As many wrong notes as the theme has', in: { piece: 'abc', theme: 'fg', k: 2 }, breaks: 'Code that gives up at the k-th wrong note, not at the one behind it.', catches: ['Gives up at the k-th wrong note, not at the one behind it', 'Lets the theme stick out at the end', 'Forgets to start the count anew at each place'] },
    { name: 'The theme is longer than the piece', in: { piece: 'fade', theme: 'faded', k: 5 }, breaks: 'Code that lets the theme stick out at the end.', catches: ['Lets the theme stick out at the end'] },
    { name: 'Theme and piece have the same length', in: { piece: 'decade', theme: 'facade', k: 2 }, breaks: 'Code that gives up at the k-th wrong note, not at the one behind it.', catches: ['Gives up at the k-th wrong note, not at the one behind it', 'Lets the theme stick out at the end'] },
    { name: 'The first and the last note are wrong', in: { piece: 'gbcdg', theme: 'abcde', k: 2 }, breaks: 'Code that lets the theme stick out at the end.', catches: ['Gives up at the k-th wrong note, not at the one behind it', 'Lets the theme stick out at the end'] },
    { name: 'Two wrong notes side by side', in: { piece: 'aabbaaaabcaa', theme: 'aaaaaa', k: 2 }, breaks: 'Code that forgets to start the count anew at each place.', catches: ['Gives up at the k-th wrong note, not at the one behind it', 'Lets the theme stick out at the end', 'Forgets to start the count anew at each place'] },
    { name: 'One note too many at the very end', in: { piece: 'abcdefabcdab', theme: 'abcdef', k: 1 }, breaks: 'Code that lets the theme stick out at the end.', catches: ['Lets the theme stick out at the end'] },
    { name: 'All notes equal', in: { piece: 'eeeeeeeeee', theme: 'eeee', k: 3 }, breaks: 'Code that lets the theme stick out at the end.', catches: ['Lets the theme stick out at the end'] },
    { name: 'Two long stretches', in: { piece: 'cdecdecdecdefcdecdecdecde', theme: 'cdecdecdecdecdecdecdecd', k: 5 }, breaks: 'Code that lets the theme stick out at the end.', catches: ['Lets the theme stick out at the end'] },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Code that goes on behind the last wrong note, not at the next place.', catches: ['Goes on behind the last wrong note, not at the next place', 'Lets the theme stick out at the end', 'Forgets to start the count anew at each place'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Code that forgets to start the count anew at each place.', catches: ['Gives up at the k-th wrong note, not at the one behind it', 'Lets the theme stick out at the end', 'Forgets to start the count anew at each place'], near: ['note-by-note: python'] },
  ],
  random(r, n) {
    if (n === undefined || n < 12) {
      const size = n ?? r.int(1, 10), kinds = r.pick(['ab', 'abc', 'ga']), piece = r.word(size, kinds)
      return { piece, theme: r.word(r.int(1, Math.min(6, size + 1)), kinds), k: r.int(0, 2) }
    }
    const beat = r.word(r.int(1, 12), 'abcdefg'), row = [...beat.repeat(Math.ceil(n / beat.length))].slice(0, n), size = r.int(1, n >> 1), start = r.int(0, n - size)
    for (let c = 0; c < n / 60; c++) row[r.int(0, n - 1)] = r.pick([...'abcdefg'])
    const theme = row.slice(start, start + size)
    for (let c = 0; c < 2; c++) theme[r.int(0, size - 1)] = r.pick([...'abcdefg'])
    return { piece: row.join(''), theme: theme.join(''), k: r.int(0, 5) }
  },
  worst(n) {
    const size = Math.max(1, n >> 1), k = Math.min(5, size), theme = Array(size).fill('a')
    for (let c = 0; c < k; c++) theme[Math.floor(((c + 1) * size) / (k + 1))] = 'b'
    return { piece: 'a'.repeat(n), theme: theme.join(''), k }
  },
  approaches: [{ code: { js: `
const PRIME = 1000000007, BASE = 31;
// A product of two remainders has up to 60 bits. Two parts keep it exact.
const times = (a, b) => (((a * (b >>> 16)) % PRIME) * 65536 + a * (b & 65535)) % PRIME;

function printsOf(notes) {
  const prints = [0];
  for (let i = 0; i < notes.length; i++) {
    prints.push((prints[i] * BASE + notes.charCodeAt(i)) % PRIME);   //@ prints
  }
  return prints;
}

function placesOfTheme(piece, theme, k) {
  const n = piece.length, m = theme.length;
  const a = printsOf(piece), b = printsOf(theme), power = [1];
  for (let i = 0; i < m; i++) power.push((power[i] * BASE) % PRIME);

  function agree(i, j) {
    let low = 0, high = m - j;
    while (low < high) {
      const size = (low + high + 1) >> 1;
      const one = a[i + size] - times(a[i], power[size]);   //@ ask
      const two = b[j + size] - times(b[j], power[size]);   //@ ask
      if ((one - two) % PRIME === 0) {
        low = size;                                       //@ more
      } else {
        high = size - 1;                                  //@ less
      }
    }
    return low;
  }

  const places = [];
  for (let i = 0; i + m <= n; i++) {
    let wrong = 0, j = agree(i, 0);                       //@ jump
    while (j < m && wrong < k) {
      wrong++;
      j++;
      j += agree(i + j, j);                               //@ again
    }
    if (j === m) {                                        //@ out
      places.push(i);                                     //@ fits
    }
  }
  return places;                                          //@ end
}
` } }],
}
