// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const join = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)
const noteOf = (n, next) => { const birds = []; for (let long = 0; long < n + 1;) { const bird = next(); birds.push(bird); long += bird.length + 1 } return birds.join(' ').slice(0, n).replace(/ $/, 'x') }
const nameOf = (i) => [17576, 676, 26, 1].map((k) => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(i / k) % 26]).join('')
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'rareGuests',
    takes: {
      mine: { type: 'string', label: 'My note', least: 0, upTo: 200000, most: 24, letters: 'a-z ', lettersSay: 'only small letters from a to z and spaces' },
      yours: { type: 'string', label: 'Your note', least: 0, upTo: 200000, most: 24, letters: 'a-z ', lettersSay: 'only small letters from a to z and spaces' },
    },
    gives: 'string[]',
    valid: ({ mine, yours }) => ([mine, yours].some((note) => /^ | $| {2}/.test(note)) ? 'Put one space between two birds, and none at the ends.' : undefined),
  },
  examples: [
    { in: { mine: 'wren owl jay owl', yours: 'tit wren' }, out: ['jay', 'tit'], why: 'The jay stands once in the first note and not in the second, the tit the other way round. The wren is in both. The owl is only in the first note, but twice.' },
    { in: { mine: '', yours: 'kite hen kite' }, out: ['hen'], why: 'The first note is empty. Of the birds in the second one only the hen stands there once.' },
    { in: { mine: 'crow rook', yours: 'rook crow crow' }, out: [], why: 'Both birds are in both notes. How often does not matter then.' },
  ],
  same: 'any order',
  hidden: [
    { name: 'Nobody saw anything', in: { mine: '', yours: '' }, breaks: 'Reading a first word without asking whether there is one. Both notes are empty, and the answer is an empty list.' },
    { name: 'One empty note', in: { mine: 'robin', yours: '' }, breaks: 'Cutting an empty text at its spaces. In some languages that gives one word without letters, and it would become a rare guest.', catches: ['Takes an empty note for a bird'] },
    { name: 'Twice in one note', in: { mine: 'rook swan rook', yours: 'ibis swan' }, breaks: 'Asking only whether the other note has the bird. The rook is missing there, but it stands twice here.', catches: ['Only asks whether the other note has it'] },
    { name: 'Something new in the second note', in: { mine: 'crow', yours: 'stork crow' }, breaks: 'Looking only at the birds of the first note. The stork stands in the second.', catches: ['Only goes through the first note'] },
    { name: 'One name inside another', in: { mine: 'owlet', yours: 'owl' }, breaks: 'Searching for letters instead of words. The letters owl also stand in owlet, but these are two birds.', catches: ['Searches for letters instead of words'] },
    { name: 'One name at the end of another', in: { mine: 'goldfinch wren', yours: 'finch wren' }, breaks: 'Looking for a name with a search in the whole text. finch is found in goldfinch, and a rare guest is lost.', catches: ['Searches for letters instead of words'] },
    { name: 'Three times', in: { mine: 'gull gull', yours: 'gull hen' }, breaks: 'Taking a bird out of a set when it comes back. At the third time it goes in again.', catches: ['Takes a bird out when it comes again'] },
    { name: 'Last word and first word', in: { mine: 'emu kite', yours: 'kite' }, breaks: 'Joining the notes without a space. Then a bird called kitekite appears.', catches: ['Joins the notes without a space'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Comparing each bird with all others. There are tens of thousands of them.', catches: ['compare-each'] },
    { name: 'Largest size, the same birds backwards', size: 200000, make: (r, n) => { const birds = range(0, Math.ceil((n + 1) / 5)).map(nameOf), cut = (list) => noteOf(n, () => list.pop()); return { mine: cut([...birds].reverse()), yours: cut([...birds]) } }, breaks: 'Searching the whole second note for each bird of the first. The first one has its partner at the very end.', catches: ['compare-each'] },
    { name: 'Largest size, one bird', size: 200000, make: (r, n) => ({ mine: noteOf(n, () => 'auk'), yours: noteOf(n, () => 'auk') }), want: () => [], breaks: 'Going through all birds again for each word, also when there is only one kind.', catches: ['compare-each'] },
  ],
  random: (r, n = 0) => {
    if (n) { const kinds = Math.max(3, n >> 4); return { mine: noteOf(n, () => nameOf(r.int(0, kinds) * 7)), yours: noteOf(n, () => nameOf(r.int(0, kinds) * 7)) } }
    const some = r.pick([['owl', 'owlet', 'tit'], ['jay', 'owl', 'tit', 'hen'], ['a', 'aa', 'b', 'emu', 'auk', 'kite']]), note = () => r.list(r.int(0, 4), () => r.pick(some)).join(' ')
    return { mine: note(), yours: note() }
  },
  worst: (n) => { let i = 0; return { mine: noteOf(n, () => nameOf(i++)), yours: noteOf(n, () => nameOf(i++)) } },
  approaches: [{ code: { js: `
function rareGuests(mine, yours) {
  const count = new Map();                         //@ begin
  for (const bird of (mine + " " + yours).split(" ")) {
    if (bird !== "") count.set(bird, (count.get(bird) ?? 0) + 1);  //@ count
  }
  return [...count.keys()].filter((bird) => count.get(bird) === 1);        //@ take
}
` } }],
}
