// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const NOTES = 'abcdefg'
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const make = (left, right) => ({ size: left.size + right.size, height: 1 + Math.max(left.height, right.height), left, right })
function balance(a, b) {
  if (a.height > b.height + 1) return a.left.height >= a.right.height ? make(a.left, make(a.right, b)) : make(make(a.left, a.right.left), make(a.right.right, b))
  if (b.height > a.height + 1) return b.right.height >= b.left.height ? make(make(a, b.left), b.right) : make(make(a, b.left.left), make(b.left.right, b.right))
  return make(a, b)
}
function join(a, b) {
  if (!a || !b) return a || b
  if (a.height > b.height + 1) return balance(a.left, join(a.right, b))
  if (b.height > a.height + 1) return balance(join(a, b.left), b.right)
  return make(a, b)
}
export default {
  level: 'very hard',
  sections: ['search-trees', 'linked-lists'],
  call: {
    kind: 'class',
    name: 'Song',
    takes: {
      notes: { type: 'string', label: 'Notes of version 0', letters: 'a-g', lettersSay: 'only the notes a to g', least: 1, upTo: 100000, most: 7 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: MOST, least: 1, upTo: 10000, most: 10 },
    },
    does: {
      cut: { takes: { start: 'int', count: 'int' }, gives: 'int' },
      copy: { takes: { start: 'int', count: 'int', to: 'int' }, gives: 'int' },
      back: { takes: { version: 'int' } },
      play: { takes: { start: 'int', count: 'int' }, gives: 'string' },
    },
    valid({ notes, calls }) {
      const sizes = [notes.length]
      let now = notes.length
      for (const [verb, start, count, to] of calls) {
        if (verb === 'back') { if (start >= sizes.length) return `There is no version ${start} yet.`; now = sizes[start]; continue }
        if (count < 1) return 'A piece has at least one note.'
        if (verb === 'play') { if (start > now || count > 20) return '`play` begins inside the song and takes up to 20 notes.'; continue }
        if (start + count > now || to > now) return 'A piece has to lie inside the present version, and so does the place where it goes.'
        now += verb === 'cut' ? -count : count
        if (now > MOST) return 'No version has more than 1,000,000,000 notes.'
        sizes.push(now)
      }
    },
  },
  examples: [
    { in: { notes: 'cage', calls: [['cut', 1, 2], ['copy', 0, 2, 1], ['play', 0, 9], ['back', 0], ['copy', 1, 3, 0], ['play', 0, 9], ['back', 2], ['play', 1, 3]] }, out: [2, 4, 'ccee', null, 7, 'agecage', null, 'cee'], why: 'Without `ag` the song is `ce`, version 1. Copying `ce` between its two notes gives `ccee`, version 2. Back at version 0, a copy of `age` goes to the front: version 3. Version 2 is still there afterwards.' },
    { in: { notes: 'fa', calls: [['copy', 0, 2, 2], ['copy', 0, 4, 4], ['back', 1], ['cut', 0, 3], ['back', 2], ['play', 6, 5], ['back', 3], ['play', 0, 4]] }, out: [4, 8, null, 1, null, 'fa', null, 'a'], why: 'Version 1 is `fafa` and version 2 is `fafafafa`. The cut begins at version 1 and makes version 3, which is `a`. From place 6 of version 2 only two notes are left.' },
  ],
  hidden: [
    { name: 'A song with one note', in: { notes: 'd', calls: [['play', 0, 1]] }, breaks: 'Code that expects at least one change. The only version is the first one.' },
    { name: 'Nothing is left', in: { notes: 'deb', calls: [['cut', 0, 3], ['play', 0, 5], ['back', 0], ['copy', 2, 1, 3], ['play', 0, 9]] }, breaks: 'Reading a tree without any node. After the cut the song is empty, and that is a version like all others.' },
    { name: 'Copied in front of itself', in: { notes: 'abcdef', calls: [['copy', 3, 3, 0], ['play', 0, 12]] }, breaks: 'Copying note by note out of the song that is changing. Each note put in front pushes the piece one place further.', catches: ['Copies note by note while the song changes'] },
    { name: 'Copied into its own middle', in: { notes: 'bacde', calls: [['copy', 0, 5, 2], ['play', 0, 12]] }, breaks: 'The same mistake inside the piece. From the third note on, the notes that were just put in are copied once more.', catches: ['Copies note by note while the song changes'] },
    { name: 'The old version is still whole', in: { notes: 'gfed', calls: [['cut', 0, 2], ['back', 0], ['play', 0, 6], ['back', 1], ['play', 0, 6]] }, breaks: 'Changing the song itself. Version 0 has to be gfed after the cut as well.', catches: ['Keeps the same list for all versions'] },
    { name: 'To a version made before going back', in: { notes: 'abc', calls: [['cut', 0, 1], ['back', 0], ['cut', 2, 1], ['back', 1], ['play', 0, 3], ['back', 2], ['play', 0, 3]] }, breaks: 'Throwing away what came after the version one goes back to. Version 1 is still bc, and the second cut is version 2.', catches: ['Forgets later versions when going back'] },
    { name: 'Going back is no version', in: { notes: 'face', calls: [['copy', 0, 1, 0], ['back', 0], ['back', 1], ['cut', 0, 2], ['back', 2], ['play', 0, 9]] }, breaks: 'Giving a number to each step back. Only the copy and the cut made versions, so the cut is version 2.', catches: ['Counts going back as a version'] },
    { name: 'The piece stays where it was', in: { notes: 'bad', calls: [['copy', 0, 2, 3], ['play', 0, 9], ['copy', 1, 2, 0], ['play', 0, 9]] }, breaks: 'Moving the piece. A copy makes the song longer: 5 notes and then 7.', catches: ['Moves the piece and does not copy it'] },
    { name: 'A cut across a pasted piece', in: { notes: 'abcdefg', calls: [['copy', 1, 3, 5], ['cut', 4, 3], ['play', 0, 9], ['copy', 2, 5, 4], ['cut', 1, 9], ['play', 0, 9]] }, breaks: 'Losing notes where pieces meet. Both cuts begin in one piece and end in another.', catches: ['Moves the piece and does not copy it'] },
    { name: 'Played over the end', in: { notes: 'cdefab', calls: [['cut', 3, 3], ['play', 1, 9], ['copy', 0, 2, 3], ['play', 2, 20], ['play', 5, 1]] }, breaks: 'Reading on in the first song. Behind the last note of version 1 comes nothing, although version 0 goes on there.' },
    { name: 'A thousand calls, by chance', size: 1000, make: 'random', breaks: 'Any slip in a long life of a song: hundreds of versions, and each step back goes to some other one.', catches: ['Forgets later versions when going back', 'Counts going back as a version', 'Keeps the same list for all versions'] },
    { name: 'Largest size, cut and copied in turn', size: 10000, make: 'worst', breaks: 'Writing out each version. 7,500 versions with about 1,600,000 notes do not fit into the memory.', catches: ['whole-songs'] },
    { name: 'Largest size, a billion notes', size: 10000, make(r, n) {
      const calls = [], sizes = [10 * n]
      let size = 10 * n
      while (calls.length < n >> 1 && size < MOST) { const count = Math.min(size, MOST - size); calls.push(['copy', 0, count, size]); sizes.push(size += count) }
      calls.push(['play', size, 20])
      while (calls.length < n) { if (calls.length % 2) { const v = r.int(0, sizes.length - 1); size = sizes[v]; calls.push(['back', v]) } else calls.push(['play', r.int(0, size), r.int(1, 20)]) }
      return { notes: r.word(10 * n, NOTES), calls }
    }, want({ notes, calls }) {
      const sizes = [notes.length]
      let now = notes.length
      return calls.map(([verb, a, b]) => { if (verb === 'copy') { sizes.push(now += b); return now } if (verb === 'back') { now = sizes[a]; return null } return range(a, Math.min(now, a + b)).map((i) => notes[i % notes.length]).join('') })
    }, breaks: 'Keeping the song as a text. The whole song is copied behind itself 14 times, and then it has a billion notes.', catches: ['whole-songs'] },
    { name: 'Largest size, one note after the other', size: 10000, make(r, n) {
      const size = 10 * n, twice = Math.min(4, n >> 2), full = (size << twice) - twice
      return { notes: r.word(size, NOTES), calls: range(0, n).map((i) => (i === n - 1 ? ['play', full + twice - 5, 20] : i < twice ? ['copy', 0, size << i, size << i] : ['copy', r.int(0, full + i - 1), 1, full + i])) }
    }, breaks: 'A tree that is not kept low. Each call hangs one more note on the right, and without turning nodes round that is a branch of almost 10,000 nodes.', catches: ['whole-songs'] },
    { name: 'Largest size, by chance', size: 10000, make: 'random', breaks: 'Writing out each version, or sharing one list between them. Cuts and copies of all lengths, and steps back to one of the last 50 versions.', catches: ['whole-songs'] },
  ],
  random(r, n = r.int(4, 10)) {
    const small = n <= 10, most = small ? 14 : n <= 1000 ? 4000 : MOST, notes = r.word(small ? r.int(1, 5) : Math.min(100000, 2 * n), NOTES), sizes = [notes.length], calls = []
    let now = notes.length
    while (calls.length < n) {
      const verb = calls.length === n - 1 ? 'play' : r.pick(small ? ['cut', 'copy', 'copy', 'back', 'play'] : ['cut', 'copy', 'copy', 'back', 'play', 'play'])
      if (verb === 'back') { const v = r.int(small ? 0 : Math.max(0, sizes.length - 50), sizes.length - 1); now = sizes[v]; calls.push([verb, v]); continue }
      if (verb === 'play') { calls.push([verb, r.int(0, now), r.int(1, small ? 6 : 20)]); continue }
      if (!now) { now = sizes[0]; calls.push(['back', 0]); continue }
      const start = r.int(0, now - 1), count = r.int(1, verb === 'cut' ? Math.max(1, (now - start) >> (small ? 0 : 2)) : now - start)
      if (verb === 'copy' && now + count > most) continue
      calls.push(verb === 'cut' ? [verb, start, count] : [verb, start, count, r.int(0, now)])
      sizes.push(now += verb === 'cut' ? -count : count)
    }
    return { notes, calls }
  },
  worst(n) {
    const size = Math.max(4, 10 * n), twice = Math.min(4, n >> 2), full = size << twice, piece = Math.max(1, full >> 3)
    return { notes: range(0, size).map((i) => NOTES[(i * i) % 7]).join(''), calls: range(0, n).map((i) => (i < twice ? ['copy', 0, size << i, size << i] : i % 4 === 3 ? ['play', (i * 977) % (full >> 1), 20] : i % 4 === 1 ? ['cut', (i * 7919) % (full >> 1), piece] : ['copy', ...(i % 4 ? [(i * 104729) % (full >> 1), 1, 0] : [(i * 31) % (full >> 1), piece, (i * 613) % (full >> 1)])])) }
  },
  approaches: [{ code: { js: `
const leaf = (start, size) => ({ size, height: 0, start, left: null, right: null });
const make = (left, right) => {
  const height = 1 + Math.max(left.height, right.height);
  return { size: left.size + right.size, height, start: 0, left, right };
};
function balance(a, b) {
  if (a.height > b.height + 1) {
    const { left: x, right: y } = a;
    if (x.height >= y.height) return make(x, make(y, b));
    return make(make(x, y.left), make(y.right, b));
  }
  if (b.height > a.height + 1) {
    const { left: x, right: y } = b;
    if (y.height >= x.height) return make(make(a, x), y);
    return make(make(a, x.left), make(x.right, y));
  }
  return make(a, b);
}
function join(a, b) {
  if (!a || !b) return a || b;
  if (a.height > b.height + 1) return balance(a.left, join(a.right, b));
  if (b.height > a.height + 1) return balance(join(a, b.left), b.right);
  return make(a, b);
}
function split(tree, k) {
  if (!tree || k <= 0) return [null, tree];
  if (k >= tree.size) return [tree, null];
  if (!tree.left) return [leaf(tree.start, k), leaf(tree.start + k, tree.size - k)];
  if (k <= tree.left.size) {
    const [a, b] = split(tree.left, k);
    return [a, join(b, tree.right)];
  }
  const [a, b] = split(tree.right, k - tree.left.size);
  return [join(tree.left, a), b];
}

class Song {
  constructor(notes) {
    this.notes = notes;
    this.now = leaf(0, notes.length);            //@ begin
    this.versions = [this.now];                  //@ begin
  }
  save(tree) {
    this.versions.push(tree);                    //@ save
    this.now = tree;                             //@ save
    return tree ? tree.size : 0;                 //@ save
  }
  piece(start, count) {
    return split(split(this.now, start + count)[0], start)[1];
  }
  cut(start, count) {
    const a = split(this.now, start)[0];         //@ apart
    const b = split(this.now, start + count)[1];   //@ apart
    return this.save(join(a, b));                //@ join
  }
  copy(start, count, to) {
    const piece = this.piece(start, count);      //@ apart
    const [a, b] = split(this.now, to);          //@ apart
    return this.save(join(join(a, piece), b));   //@ join
  }
  back(version) {
    this.now = this.versions[version];           //@ back
  }
  play(start, count) {
    const out = [], todo = [this.piece(start, count)];   //@ play
    while (todo.length) {
      const node = todo.pop();
      if (node && node.left) todo.push(node.right, node.left);
      else if (node) out.push(this.notes.substring(node.start, node.start + node.size));
    }
    return out.join('');                         //@ play
  }
}
` } }],
}
