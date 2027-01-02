// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (n) => `${n} ${n === 1 ? 'letter' : 'letters'}`
export default {
  level: 'easy',
  sections: ['strings', 'two-pointers'],
  call: {
    name: 'noteFits',
    takes: {
      note: { type: 'string', label: 'Note', least: 1, upTo: 100000, most: 9, letters: 'a-z*', lettersSay: 'only small letters and one star' },
      password: { type: 'string', label: 'Password', least: 1, upTo: 100000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'bool',
    valid: ({ note }) => (note.indexOf('*') !== note.lastIndexOf('*') ? 'Note: at most one star is allowed.' : undefined),
  },
  examples: [
    { in: { note: 'mar*de', password: 'marmalade' }, out: true, why: 'The password begins with “mar” and ends with “de”. The star stands for “mala”.' },
    { in: { note: 'pap*apa', password: 'papa' }, out: false, why: 'The password begins with “pap” and ends with “apa”, but together these are six letters, and it has only four.' },
    { in: { note: 'tul*ip', password: 'tulip' }, out: true, why: 'Front and back fill the whole password. The star stands for no letter.' },
    { in: { note: 'rose', password: 'roses' }, out: false, why: 'There is no star on the slip, so the password would have to be exactly “rose”.' },
  ],
  hidden: [
    { name: 'Only a star', in: { note: '*', password: 'q' }, breaks: 'Stumbling over an empty front and an empty back. The star alone fits every password.' },
    { name: 'The star for nothing', in: { note: 'sun*', password: 'sun' }, breaks: 'Wanting at least one letter for the star. It may stand for none.', catches: ['Wants a letter for the star', 'Takes the star for exactly one letter'] },
    { name: 'The star for many letters', in: { note: 'c*t', password: 'chocolat' }, breaks: 'Taking the star for exactly one letter.', catches: ['Takes the star for exactly one letter'] },
    { name: 'Both parts share a letter', in: { note: 'lev*vel', password: 'level' }, breaks: 'Looking only at the beginning and the end. The v in the middle would be used twice.', catches: ['Lets front and back share letters'] },
    { name: 'The note is longer', in: { note: 'aaa*aaa', password: 'aaaa' }, breaks: 'Looking only at the beginning and the end. Both fit, but six letters do not go into four.', catches: ['Lets front and back share letters'] },
    { name: 'Letters behind the end', in: { note: 'bl*k', password: 'blinks' }, breaks: 'Being content when the back comes somewhere behind the front. After the k there is one more letter.', catches: ['Finds the back anywhere'] },
    { name: 'The back in the middle', in: { note: '*lo', password: 'colour' }, breaks: 'Searching for the back from the left. “lo” is inside, but the password ends with “ur”.', catches: ['Finds the back anywhere'] },
    { name: 'No star, one letter more', in: { note: 'moon', password: 'moons' }, breaks: 'Asking only whether the password begins with the note. Without a star nothing may be left over.', catches: ['Is content with a beginning without a star'] },
    { name: 'No star, all equal', in: { note: 'dew', password: 'dew' }, breaks: 'Expecting a star on every slip. Here the note is the password itself.' },
    { name: 'The star in front', in: { note: '*berry', password: 'blueberry' }, breaks: 'Comparing letter by letter from the left, although nothing is known about the first ones.', catches: ['Takes the star for exactly one letter'] },
    { name: 'Largest size, one letter too few', size: 100000, make: (r, n) => ({ note: `${'a'.repeat(n >> 1)}*${'a'.repeat(Math.max(1, n - (n >> 1) - 1))}`, password: 'a'.repeat(Math.max(1, n - 2)) }), want: () => false, breaks: 'Letting front and back share a letter. Everything is an a, and only the length says no.', catches: ['Lets front and back share letters'] },
    { name: 'Largest size, just long enough', size: 100000, make: (r, n) => ({ note: `${'a'.repeat(n >> 1)}*${'a'.repeat(Math.max(1, n - (n >> 1) - 1))}`, password: 'a'.repeat(n - 1) }), want: () => true, breaks: 'Asking for more letters than front and back have together. The star stands for nothing here.', catches: ['Wants a letter for the star'] },
    { name: 'Largest size, the end one too late', size: 100000, make(r, n) { const back = r.word(Math.max(1, n >> 1), 'xy'); return { note: `a*c${back}`, password: `${'a'.repeat(Math.max(1, n - back.length - 2))}c${back}z` } }, want: () => false, breaks: 'Searching for the back from the left. All 50,000 letters of it are there, and then comes one more.', catches: ['Finds the back anywhere'] },
    { name: 'Largest size, no star', size: 100000, make(r, n) { const password = r.word(n, 'uvw'); return { note: password.slice(0, n - 1), password } }, want: () => false, breaks: 'Asking only whether the password begins with the note. 99,999 letters agree and one is left over.', catches: ['Is content with a beginning without a star'] },
  ],
  random(r, n = r.int(1, 8)) {
    const alphabet = r.pick(['ab', 'ab', 'a', 'abc']), password = r.word(n, alphabet), most = n > 10 ? n : 8
    if (r.chance(0.2)) return { note: (r.chance(0.5) ? password : password.slice(0, r.int(1, n)) + r.word(r.int(0, 1), alphabet)).slice(0, most), password }
    const front = password.slice(0, r.int(0, n)), back = password.slice(r.int(0, n)), swap = (piece) => (piece && r.chance(0.2) ? piece.slice(0, -1) + r.pick([...alphabet]) : piece)
    return { note: `${swap(front).slice(0, most >> 1)}*${swap(back).slice(0, (most >> 1) - 1)}`, password }
  },
  approaches: [{ code: { js: `
function noteFits(note, password) {
  const m = note.length, n = password.length;             //@ length
  if (n < m - 1) return false;                            //@ length
  let left = 0;
  while (left < m && note[left] !== '*') {                //@ left
    if (left === n || note[left] !== password[left]) {    //@ left
      return false;                                       //@ differ
    }
    left++;
  }
  if (left === m) {
    return m === n;                                       //@ whole
  }
  let right = 1;
  while (note[m - right] !== '*') {                       //@ right
    if (note[m - right] !== password[n - right]) {        //@ right
      return false;                                       //@ differ
    }
    right++;
  }
  return true;                                            //@ end
}
` } }],
}
