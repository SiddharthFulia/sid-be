// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'
const numberOf = (step) => Number(step.slice(0, -1))
export default {
  level: 'hard',
  sections: ['strings', 'design'],
  call: {
    name: 'typeTogether',
    takes: {
      text: { type: 'string', label: 'Text at the beginning', least: 0, upTo: 500000, most: 8, letters: 'a-z' },
      places: { type: 'int[]', label: 'Letters left of each cursor', min: 0, max: 500000, least: 1, upTo: 100, most: 4 },
      steps: { type: 'string[]', label: 'Steps (person and key)', least: 0, upTo: 200000, most: 10 },
    },
    gives: 'string',
    valid({ text, places, steps }) {
      if (!/^[a-z]*$/.test(text)) return 'The text has only small letters from a to z.'
      if (places.some((p) => p > text.length)) return `The text has ${text.length} letters, so no more can stand left of a cursor.`
      const odd = steps.find((s) => !/^(0|[1-9]\d?)[a-z<>-]$/.test(s))
      if (odd !== undefined) return `“${odd}” is no step. It needs the number of a person and then a letter, <, > or -.`
      const far = steps.find((s) => numberOf(s) >= places.length)
      if (far !== undefined) return `There is no person ${numberOf(far)}. The last one is person ${places.length - 1}.`
    },
  },
  examples: [
    { in: { text: 'cart', places: [4, 4, 1], steps: ['0-', '0e', '1p', '2<', '0t', '2-'] }, out: 'carpet', why: 'The t is erased, and persons 0 and 1 stand behind the r now. When 0 types the e, person 1 stays left of it. So the p comes before the e. Person 2 goes to the front, where nothing can be erased.' },
    { in: { text: '', places: [0, 0], steps: ['0a', '1b', '0c', '1-', '1-'] }, out: 'ac', why: 'Person 1 stays left of the a and types the b there. Then this b is erased again, and the last step has nothing to erase.' },
    { in: { text: 'on', places: [0, 2], steps: ['0<', '0n', '1>', '1e'] }, out: 'none', why: 'Person 0 cannot go beyond the front, and person 1 not beyond the end. So both type where they stood at the beginning.' },
  ],
  hidden: [
    { name: 'Nobody does anything', in: { text: 'quiet', places: [0, 5], steps: [] }, breaks: 'Losing the first or the last letter on the way from the text to the chain and back.' },
    { name: 'An empty text', in: { text: '', places: [0], steps: ['0-', '0<', '0>', '0m', '0-', '0k'] }, breaks: 'Erasing or moving where no letter is. The text is empty twice here.' },
    { name: 'Erased under somebody else', in: { text: 'bolt', places: [3, 3], steps: ['0-', '1a'] }, breaks: 'A cursor that still holds on to the erased letter. What person 1 types then hangs on a letter that is no longer in the text.', catches: ['Leaves the others at the erased letter'] },
    { name: 'Two at one place', in: { text: 'we', places: [1, 1], steps: ['0r', '1i', '1n'] }, breaks: 'Taking the other cursor along when somebody types. Person 1 has to stay left of the r.', catches: ['Takes the others along when somebody types'] },
    { name: 'Erased twice under somebody', in: { text: 'hotel', places: [4, 3, 4], steps: ['0-', '1-', '2u', '0s'] }, breaks: 'Forgetting a cursor that had to give way already. Person 2 loses the letter on the left, and then the one before it as well.', catches: ['Leaves the others at the erased letter'] },
    { name: 'Beyond both ends', in: { text: 'sun', places: [0, 3], steps: ['0<', '1>', '0a', '1b', '0<', '0-', '0c'] }, breaks: 'Going round from the front to the end of the text, or from the end to the front.', catches: ['Walks on over the edge'] },
    { name: 'Somebody types farther left', in: { text: 'tree', places: [1, 3], steps: ['0h', '1x', '0-', '1y'] }, breaks: 'Keeping the place of person 1 as a number. A letter typed farther left moves everything that stands behind it.', catches: ['Counts only the own steps'] },
    { name: 'More than ten people', in: { text: 'abcdef', places: [0, 1, 2, 3, 4, 5, 6, 0, 0, 0, 5, 3], steps: ['10z', '1y', '11-', '0w', '10-', '9<', '9q'] }, breaks: 'Reading only one digit of the number. 10 and 11 are people of their own, and not person 1.', catches: ['Reads only the first digit', 'Walks on over the edge'] },
    { name: 'A thousand steps by chance', size: 1000, make: 'random', breaks: 'Any slip in a long run with cursors that often stand at the same place.', catches: ['Leaves the others at the erased letter', 'Erases on the wrong side'] },
    { name: 'Largest size, typed at the front', size: 200000, make: 'worst', want: ({ text, steps }) => steps.map((s) => s[1]).join('') + text, breaks: 'Moving the whole text for each letter. All of them are typed at the front, before half a million others.', catches: ['letters-in-an-array: python, js, cpp'], near: ['letters-in-an-array: java'] },
    { name: 'Largest size, a hundred erase together', size: 200000, make: (r, n) => ({ text: r.word(Math.floor(2.5 * n), ALPHABET), places: Array(100).fill(n), steps: range(0, n).map(() => `${r.int(0, 99)}-`) }), want: ({ text, steps }) => text.slice(steps.length), breaks: 'A look at every letter for each person. All 100 stand at the same place, and each erased letter was the one left of all of them.', catches: ['letters-in-an-array: python, js, cpp', 'Leaves the others at the erased letter'], near: ['letters-in-an-array: java'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Mixing up people or letters in a long text, with 100 cursors spread over all of it.', catches: ['Erases on the wrong side', 'Reads only the first digit'], near: ['letters-in-an-array'] },
  ],
  random(r, n = r.int(0, 7)) {
    const many = n > 8, text = many ? r.word(Math.floor(2.5 * n), ALPHABET) : r.word(r.int(0, 5), 'abcde'), crowd = many ? Math.min(100, n) : r.int(1, 3)
    const near = r.int(0, text.length), places = r.list(crowd, () => (many && n > 1000 ? r.int(0, text.length) : r.chance(0.6) ? near : r.int(0, text.length)))
    return { text, places, steps: r.list(n, () => `${r.int(0, crowd - 1)}${r.chance(0.35) ? '-' : r.chance(0.3) ? (r.chance(0.5) ? '<' : '>') : ALPHABET[r.int(0, 25)]}`) }
  },
  worst: (n) => ({ text: range(0, Math.floor(2.5 * n)).map((i) => ALPHABET[i % 26]).join(''), places: [0], steps: range(0, n).map((i) => `0${ALPHABET[(i * 7) % 26]}`) }),
  approaches: [{ code: { js: `
function typeTogether(text, places, steps) {
  const n = text.length, letter = ['', ...text];     //@ begin
  const before = letter.map((_, i) => (i + n) % (n + 1));   //@ begin
  const behind = letter.map((_, i) => (i + 1) % (n + 1));   //@ begin
  const note = [...places];                    //@ begin
  for (const step of steps) {
    const who = parseInt(step, 10), key = step[step.length - 1];   //@ read
    const x = note[who];                       //@ read
    if (key === '<') {
      if (x !== 0) note[who] = before[x];      //@ left
    } else if (key === '>') {
      if (behind[x] !== 0) note[who] = behind[x];   //@ right
    } else if (key === '-') {
      if (x === 0) continue;
      const a = before[x], b = behind[x];      //@ erase
      behind[a] = b;                           //@ erase
      before[b] = a;                           //@ erase
      for (let i = 0; i < note.length; i++) {
        if (note[i] === x) note[i] = a;        //@ others
      }
    } else {
      const b = behind[x], fresh = letter.length;   //@ type
      letter.push(key);                        //@ type
      before.push(x);                          //@ type
      behind.push(b);                          //@ type
      behind[x] = before[b] = fresh;           //@ type
      note[who] = fresh;                       //@ type
    }
  }
  const rest = [];
  for (let x = behind[0]; x !== 0; x = behind[x]) rest.push(letter[x]);
  return rest.join('');                        //@ end
}
` } }],
}
