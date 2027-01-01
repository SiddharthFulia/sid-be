// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const word = (i) => { let out = ''; do { out = String.fromCharCode(97 + (i % 26)) + out; i = Math.floor(i / 26) } while (i > 0); return out }
function shelf(folders) {
  const place = new Map(folders.map(([name], i) => [name, i])), up = folders.map(([, inside]) => (inside === '-' ? -1 : place.get(inside) ?? -2)), kids = folders.map(() => [])
  up.forEach((p, i) => { if (p >= 0) kids[p].push(i) })
  return { place, up, kids, top: up.indexOf(-1), chain: (i) => { const out = []; for (; i >= 0; i = up[i]) out.push(i); return out } }
}
const filed = (names, on) => names.map((name, i) => [name, i ? names[on(i)] : '-'])
export default {
  level: 'easy',
  sections: ['linked-lists'],
  call: {
    name: 'wayToFolder',
    takes: {
      folders: { type: 'string[][]', label: 'Folder and where it lies', least: 1, upTo: 100000, most: 9, chars: 'abcdefghijklmnopqrstuvwxyz-' },
      open: { type: 'string', label: 'Open folder', least: 1, upTo: 10, most: 10, chars: 'abcdefghijklmnopqrstuvwxyz' },
    },
    gives: 'string[]',
    valid({ folders, open }) {
      const name = /^[a-z]{1,10}$/
      if (folders.some((f) => f.length !== 2)) return 'Each folder needs two words: its name and the name of the one it lies in.'
      if (folders.some(([a, b]) => !name.test(a) || (b !== '-' && !name.test(b)))) return 'Names have 1 to 10 small letters. Only the top folder has `-` as its second word.'
      if (!name.test(open)) return 'The open folder needs a name of 1 to 10 small letters.'
      const { place, up, kids, top } = shelf(folders)
      if (place.size < folders.length) return 'Each name may occur only once.'
      if (up.filter((p) => p === -1).length !== 1) return 'Exactly one folder is the top one. Write `-` there.'
      if (up.includes(-2)) return 'A folder lies in one that is not in the list.'
      const met = [top]
      for (const v of met) for (const w of kids[v]) met.push(w)
      if (met.length < folders.length) return 'Some folders lie inside each other in a circle.'
      return undefined
    },
  },
  examples: [
    { in: { folders: [['lake', 'trips'], ['dog', 'home'], ['all', '-'], ['boat', 'lake'], ['trips', 'all'], ['home', 'all'], ['alps', 'trips']], open: 'boat' }, out: ['all', 'trips', 'lake', 'boat'], why: 'The folder boat lies in lake, lake lies in trips, and trips lies in all. Written from the top, these are four names.' },
    { in: { folders: [['cats', 'zoo'], ['zoo', '-']], open: 'zoo' }, out: ['zoo'], why: 'The top folder itself is open. The way has just this one name.' },
    { in: { folders: [['cats', 'zoo'], ['zoo', '-']], open: 'dogs' }, out: [], why: 'There is no folder with this name.' },
  ],
  hidden: [
    { name: 'The top folder alone', in: { folders: [['all', '-']], open: 'all' }, breaks: 'Going one step up first. Above the top folder there is only the `-`, and that is no name.', catches: ['Writes the sign of the top folder too'] },
    { name: 'A name that does not exist', in: { folders: [['a', '-'], ['b', 'a'], ['bb', 'b']], open: 'ba' }, breaks: 'Writing down the name before looking whether there is such a folder.', catches: ['Does not notice an unknown folder'] },
    { name: 'Right below the top', in: { folders: [['all', '-'], ['trips', 'all'], ['lake', 'trips']], open: 'trips' }, breaks: 'Writing the folders inside as well. The way ends at trips, lake is not on it.', catches: ['Turns the list round wrongly'] },
    { name: 'The top folder stands first', in: { folders: [['a', '-'], ['b', 'a'], ['c', 'b'], ['d', 'c']], open: 'd' }, breaks: 'One round through the list from the front. When it has come to c, the line of b is long past.', catches: ['Goes through the list once'] },
    { name: 'Names of ten letters', in: { folders: [['photoalbum', '-'], ['photoalbun', 'photoalbum']], open: 'photoalbuk' }, breaks: 'Comparing only the beginning of a name. Here just the last letter is different, and the folder does not exist.', catches: ['Does not notice an unknown folder'] },
    { name: 'Names that begin alike', in: { folders: [['a', '-'], ['aa', 'a'], ['aaa', 'aa'], ['ab', 'a'], ['aab', 'ab']], open: 'aab' }, breaks: 'Guessing from the letters. aab begins like aa but lies in ab.' },
    { name: 'Two long arms', in: { folders: [['s', '-'], ['p', 's'], ['q', 's'], ['r', 'q'], ['t', 'p'], ['u', 'r'], ['v', 't']], open: 'u' }, breaks: 'Mixing two ways. Folder t lies as deep as r but on the other side.', catches: ['Leaves out the open folder', 'Goes through the list once'] },
    { name: 'Largest size, one inside the other', size: 100000, make: (r, n) => { const names = range(0, n).map(word); return { folders: filed(names, (i) => i - 1), open: names[n - 1] } }, want: ({ folders }) => folders.map(([name]) => name), breaks: 'A search through the list for every step, 5 billion comparisons. And putting each name in front of all others.', catches: ['search-the-list'] },
    { name: 'Largest size, mixed', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)).map(word); return { folders: r.shuffle(filed(names, (i) => Math.max(0, i - r.int(1, 2)))), open: names[n - 1] } }, breaks: 'Long ways again, now with names and lines in no order at all.', catches: ['search-the-list', 'Goes through the list once'] },
    { name: 'Largest size, near the top', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)).map(word); return { folders: r.shuffle(filed(names, (i) => r.int(0, i - 1))), open: names[n - 1] } }, breaks: 'Many folders and a short way. Whoever writes the way in the wrong order is found here as well.', catches: ['Writes the way upside down'] },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.6), names = r.shuffle(range(0, n > 8 ? n : 26)).slice(0, n).map(word), folders = filed(names, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1))
    return { folders: r.shuffle(folders), open: r.chance(0.1) && n < 20 ? word(r.int(26, 90)) : r.chance(0.5) ? names[n - 1] : r.pick(names) }
  },
  worst: (n) => { const names = range(0, n).map(word); return { folders: filed(names, (i) => i - 1).reverse(), open: names[n - 1] } },
  approaches: [{ code: { js: `
function wayToFolder(folders, open) {
  const above = new Map(folders);                 //@ map
  if (!above.has(open)) return [];                //@ none
  const way = [];
  let now = open;
  while (now !== '-') {
    way.push(now);                                //@ push
    now = above.get(now);                         //@ up
  }
  return way.reverse();                           //@ turn
}
` } }],
}
