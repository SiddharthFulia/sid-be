// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const WORDS = ['barn', 'gate', 'shed', 'loft', 'safe', 'well', 'mill']
const wordOf = (i) => { let t = ''; for (let k = 0; k < 4; k++) { t = 'abcdefghijklmnopqrstuvwxyz'[i % 26] + t; i = Math.floor(i / 26) } return t }
export default {
  level: 'medium',
  call: {
    name: 'ringsFromNotes',
    takes: { notes: { type: 'string[][]', label: 'Notes (keys on one ring)', least: 1, upTo: 10000, most: 5 } },
    gives: 'string[][]',
    valid({ notes }) {
      if (notes.some((note) => !note.length || note.length > 4)) return 'Each note names 1 to 4 keys.'
      if (notes.flat().some((key) => !/^[a-z]{2,5}$/.test(key))) return 'A key has a name of 2 to 5 small letters, such as barn.'
      if (notes.some((note) => new Set(note).size < note.length)) return 'A note names each key only once.'
      if (notes.length < 6 && new Set(notes.flat()).size > 8) return 'The diagram shows up to 8 different keys.'
    },
  },
  examples: [
    { in: { notes: [['barn', 'gate'], ['loft', 'safe'], ['cart', 'shed'], ['gate', 'shed'], ['safe', 'well']] }, out: [['barn', 'cart', 'gate', 'shed'], ['loft', 'safe', 'well']], why: 'Note 4 shares gate with note 1 and shed with note 3, so these three describe one ring. Notes 2 and 5 share safe.' },
    { in: { notes: [['hen', 'coop'], ['mill'], ['coop', 'yard', 'hen']] }, out: [['coop', 'hen', 'yard'], ['mill']], why: 'Two shared keys are no more than one: the first and the last note mean the same ring. The mill key is alone on its ring.' },
    { in: { notes: [['pond', 'oak'], ['ford', 'dam'], ['dam', 'pond']] }, out: [['dam', 'ford', 'oak', 'pond']], why: 'The first two notes have no key in common. Only the third one shows that they belong together.' },
  ],
  cases: [
    { name: 'One note with one key', in: { notes: [['door']] } },
    { name: 'No key is named twice', in: { notes: [['tap', 'sink'], ['bell'], ['vat', 'ark']] } },
    { name: 'The same note three times', in: { notes: [['ice', 'box'], ['ice', 'box'], ['box', 'ice']] } },
    { name: 'A note joins three rings at once', in: { notes: [['ant', 'bee'], ['cow', 'dog'], ['elk', 'fox'], ['fox', 'bee', 'dog']] } },
    { name: 'A chain, read from both ends', in: { notes: [['aa', 'bb'], ['ee', 'ff'], ['bb', 'cc'], ['dd', 'ee'], ['cc', 'dd']] } },
    { name: 'Joined, and joined again', in: { notes: [['hut', 'inn'], ['jar', 'keg'], ['inn', 'jar'], ['log', 'mug'], ['keg', 'log']] } },
    { name: 'One key is on all notes', in: { notes: [['sun', 'red'], ['sky', 'sun'], ['sun'], ['tan', 'sun', 'tea']] } },
    { name: 'Three notes in a circle', in: { notes: [['fig', 'oat'], ['oat', 'rye'], ['fig', 'rye']] } },
    { name: 'Four keys on a note', in: { notes: [['oar', 'net', 'rod', 'eel'], ['bay', 'eel'], ['tin', 'can']] } },
  ],
  large: [1000, 10000],
  random(r, n) {
    if (n) { const pool = r.int(2 * n, 3 * n); return { notes: r.list(n, () => [...new Set(r.list(r.pick([1, 2, 2, 2, 3, 4]), () => wordOf(r.int(0, pool) * 97)))]) } }
    return { notes: r.list(r.int(1, 5), () => r.shuffle(WORDS).slice(0, r.pick([1, 2, 2, 2, 3]))) }
  },
  worst(n) {
    const half = Math.max(1, Math.ceil(n / 2)), notes = []
    for (let i = 0; i < half; i++) notes.push([wordOf(7 * i), wordOf(7 * i + 3)])
    for (let i = 0; notes.length < n; i++) notes.push([wordOf(7 * i + 3), wordOf(7 * (i + 1))])
    return { notes }
  },
  approaches: [{ code: { js: `
function ringsFromNotes(notes) {
  const parent = notes.map((_, i) => i);       //@ begin
  const first = new Map();                     //@ begin

  function top(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }

  notes.forEach((note, i) => {
    for (const key of note) {
      if (first.has(key)) {                    //@ look
        parent[top(i)] = top(first.get(key));  //@ join
      } else {
        first.set(key, i);                     //@ first
      }
    }
  });

  const rings = new Map();
  for (const key of [...first.keys()].sort()) {
    const ring = top(first.get(key));
    if (!rings.has(ring)) rings.set(ring, []);
    rings.get(ring).push(key);                 //@ collect
  }
  return [...rings.values()];                  //@ end
}
` } }],
}
