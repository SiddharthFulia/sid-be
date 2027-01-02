// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const WAY = '(/[a-z]{1,6})', FILE = new RegExp(`^${WAY}{0,4}/[a-z]{1,6}\\.txt$`), FOLDER = new RegExp(`^${WAY}{1,4}$`)
export default {
  level: 'medium',
  call: {
    kind: 'class',
    name: 'Folders',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', least: 1, upTo: 10000, most: 10 } },
    does: { write: { takes: { path: 'string', text: 'string' } }, read: { takes: { path: 'string' }, gives: 'string' }, names: { takes: { path: 'string' }, gives: 'string[]' }, rename: { takes: { path: 'string', name: 'string' } } },
    valid({ calls }) {
      for (const [verb, path, word] of calls) {
        if ((verb === 'write' || verb === 'read') && !FILE.test(path)) return `${verb} needs the path of a file, such as /trips/map.txt, with names of 1 to 6 small letters and at most 4 folders.`
        if (verb === 'write' && !/^[a-z]{1,8}$/.test(word)) return 'A text has 1 to 8 small letters.'
        if (verb === 'names' && path !== '/' && !FOLDER.test(path)) return 'names needs / or the path of a folder, such as /trips/alps, with names of 1 to 6 small letters.'
        if (verb === 'rename' && (!FOLDER.test(path) || !/^[a-z]{1,6}$/.test(word))) return 'rename needs the path of a folder, such as /trips, and a new name of 1 to 6 small letters.'
      }
    },
  },
  examples: [
    { in: { calls: [['write', '/trips/alps/up.txt', 'north'], ['write', '/trips/go.txt', 'june'], ['write', '/do.txt', 'pay'], ['names', '/'], ['names', '/trips'], ['rename', '/trips', 'hikes'], ['read', '/hikes/alps/up.txt'], ['read', '/trips/go.txt'], ['write', '/trips/up.txt', 'south'], ['names', '/']] }, out: [null, null, null, ['do.txt', 'trips'], ['alps', 'go.txt'], null, 'north', '', null, ['do.txt', 'hikes', 'trips']], why: 'After the renaming both files are found under hikes, and there is nothing under trips any more. The last write makes a new folder trips.' },
    { in: { calls: [['write', '/a/x.txt', 'one'], ['write', '/b/x.txt', 'two'], ['rename', '/a', 'b'], ['read', '/a/x.txt'], ['read', '/b/x.txt'], ['write', '/a/x.txt', 'six'], ['read', '/a/x.txt']] }, out: [null, null, null, 'one', 'two', null, 'six'], why: 'A folder b is there already, so nothing is renamed. The second write to /a/x.txt puts a new text in place of the old one.' },
    { in: { calls: [['names', '/'], ['read', '/sea/x.txt'], ['write', '/sea/ice/x.txt', 'cold'], ['names', '/sea'], ['names', '/ice']] }, out: [[], '', null, ['ice'], []], why: 'Folder ice lies in sea and not at the top, so /ice does not exist.' },
  ],
  hidden: [
    { name: 'Nothing there', in: { calls: [['names', '/'], ['names', '/a'], ['read', '/x.txt'], ['rename', '/a', 'b'], ['names', '/']] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Names that begin alike', in: { calls: [['write', '/sea/x.txt', 'one'], ['write', '/seal/y.txt', 'two'], ['names', '/sea'], ['rename', '/sea', 'lake'], ['names', '/'], ['read', '/seal/y.txt']] }, breaks: 'Code that compares paths without the slash behind them.', catches: ['Keeps the old name when a folder is renamed', 'Compares paths without the slash behind them', 'Names everything below, not only what lies in the folder'] },
    { name: 'The same name twice', in: { calls: [['write', '/a/a/a.txt', 'deep'], ['write', '/a/a.txt', 'flat'], ['rename', '/a/a', 'b'], ['names', '/a'], ['read', '/a/b/a.txt'], ['read', '/a/a.txt']] }, breaks: 'Code that keeps the old name when a folder is renamed.', catches: ['Keeps the old name when a folder is renamed', 'Compares paths without the slash behind them'] },
    { name: 'The old name is free again', in: { calls: [['write', '/a/x.txt', 'one'], ['rename', '/a', 'b'], ['write', '/a/x.txt', 'two'], ['read', '/b/x.txt'], ['read', '/a/x.txt'], ['rename', '/b', 'a'], ['names', '/']] }, breaks: 'Code that pushes away a folder that has the new name already.', catches: ['Keeps the old name when a folder is renamed', 'Names everything below, not only what lies in the folder', 'Pushes away a folder that has the new name already'] },
    { name: 'Its own name', in: { calls: [['write', '/a/x.txt', 'one'], ['rename', '/a', 'a'], ['read', '/a/x.txt'], ['names', '/a']] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Four folders deep', in: { calls: [['write', '/a/b/c/winter/x.txt', 'snow'], ['rename', '/a/b', 'd'], ['names', '/a/d/c'], ['read', '/a/d/c/winter/x.txt'], ['names', '/a']] }, breaks: 'Code that names everything below, not only what lies in the folder.', catches: ['Keeps the old name when a folder is renamed', 'Names everything below, not only what lies in the folder'] },
    { name: 'In alphabetical order', in: { calls: [['write', '/c.txt', 'one'], ['write', '/b/x.txt', 'two'], ['write', '/a.txt', 'six'], ['write', '/a/x.txt', 'ten'], ['names', '/']] }, breaks: 'Code that names everything below, not only what lies in the folder.', catches: ['Names everything below, not only what lies in the folder'] },
    { name: 'Nothing is there yet', in: { calls: [['names', '/']] }, breaks: 'Code that only knows the first folder once something has been written.' },
    { name: 'Random, size 10,000', size: 10000, make: 'random', breaks: 'Code that pushes away a folder that has the new name already, or that compares paths without the slash behind them.', catches: ['Keeps the old name when a folder is renamed', 'Compares paths without the slash behind them', 'Names everything below, not only what lies in the folder', 'Pushes away a folder that has the new name already'] },
    { name: 'Hardest, size 10,000', size: 10000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “One map from the full path to the text” runs out of time here in some languages.', catches: ['one-map-of-full-paths: js, cpp', 'Keeps the old name when a folder is renamed'], near: ['one-map-of-full-paths: python, java'] },
  ],
  random(r, n = r.int(4, 7)) {
    const big = n > 10, folders = big ? r.list(24, () => r.word(r.int(1, 6), 'abcdefghij')) : ['a', 'b'], ends = big ? r.list(60, () => r.word(r.int(1, 6), 'abcdefghij')) : ['x', 'y']
    const way = (least) => { let s = ''; for (let k = r.int(least, big ? 4 : 2); k > 0; k--) s += `/${r.pick(folders)}`; return s }
    return { calls: r.list(n, (i) => {
      const verb = i ? r.pick(['write', 'write', 'write', 'read', 'read', 'names', 'names', 'rename']) : 'write'
      if (verb === 'names') return [verb, way(big ? 1 : 0) || '/']
      if (verb === 'rename') return [verb, way(1), r.pick(folders)]
      const path = `${way(0)}/${r.pick(ends)}.txt`
      return verb === 'read' ? [verb, path] : [verb, path, r.word(3, 'abcdefghij')]
    }) }
  },
  worst(n) {
    const word = (i) => [...String(i)].map((d) => 'abcdefghij'[d]).join(''), half = n >> 1, name = (i) => (i % 2 ? 'old' : 'new')
    return { calls: Array.from({ length: n }, (_, i) => (i < half ? ['write', `/old/${word(i % 40)}/${word(i)}.txt`, 'text'] : i % 3 === 0 ? ['rename', `/${name(1 + Math.floor((i - half + 2) / 3))}`, name(Math.floor((i - half + 2) / 3))] : i % 3 === 1 ? ['names', `/new/${word(i % 40)}`] : ['read', `/old/${word((i * 7) % 40)}/${word((i * 7) % half)}.txt`])) }
  },
  approaches: [{ code: { js: `
const cut = (path) => path.split('/').filter((name) => name);

class Folders {
  constructor() {
    this.top = new Map();                           //@ begin
  }
  find(way, make) {
    let folder = this.top;
    for (const name of way) {                       //@ walk
      if (!folder.has(name)) {
        if (!make) return new Map();
        folder.set(name, new Map());                //@ make
      }
      folder = folder.get(name);
    }
    return folder;
  }
  write(path, text) {
    const way = cut(path), name = way.pop();
    this.find(way, true).set(name, text);           //@ write
  }
  read(path) {
    const way = cut(path), name = way.pop();
    return this.find(way).get(name) ?? '';          //@ read
  }
  names(path) {
    return [...this.find(cut(path)).keys()].sort();   //@ names
  }
  rename(path, name) {
    const way = cut(path), old = way.pop(), folder = this.find(way);
    if (!folder.has(old) || folder.has(name)) return;   //@ look
    folder.set(name, folder.get(old));              //@ swap
    folder.delete(old);                             //@ swap
  }
}
` } }],
}
