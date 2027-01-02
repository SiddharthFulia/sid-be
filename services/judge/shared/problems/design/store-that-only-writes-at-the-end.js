// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, one) => `${n === 0 ? 'no' : n} ${one}${n === 1 ? '' : 's'}`
const QUICK = `
// A note is [key, value], with the value -1 for a removed key.
const place = (notes, key) => {
  let low = 0, high = notes.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (notes[mid][0] < key) low = mid + 1;
    else high = mid;
  }
  return low;
};
function merge(older, newer) {
  const out = [];
  let i = 0;
  for (const note of newer) {
    while (i < older.length && older[i][0] < note[0]) out.push(older[i++]);
    if (i < older.length && older[i][0] === note[0]) i++;
    out.push(note);
  }
  while (i < older.length) out.push(older[i++]);
  return out;
}

class FileStore {
  constructor(room) {
    this.room = room;
    this.total = 0;
    this.memory = new Map();                     //@ begin
    this.files = [];        // { level, notes }, the newest at the end  //@ begin
  }
  write(level, notes) {
    if (!this.files.length) notes = notes.filter(([, value]) => value >= 0);   //@ write
    this.files.push({ level, notes });           //@ write
    this.total += notes.length;                  //@ write
  }
  note(key, value) {
    this.memory.set(key, value);                 //@ note
    if (this.memory.size < this.room) return;
    this.write(0, [...this.memory].sort((a, b) => a[0] - b[0]));   //@ flush
    this.memory = new Map();                     //@ flush
    while (this.files.length > 1 && this.files.at(-1).level === this.files.at(-2).level) {
      const newer = this.files.pop(), older = this.files.pop();        //@ merge
      this.write(newer.level + 1, merge(older.notes, newer.notes));    //@ merge
    }
  }
  put(key, value) {
    this.note(key, value);
  }
  remove(key) {
    this.note(key, -1);
  }
  get(key) {
    if (this.memory.has(key)) return this.memory.get(key);   //@ memory
    for (let f = this.files.length - 1; f >= 0; f--) {       //@ search
      const { notes } = this.files[f], i = place(notes, key);   //@ search
      if (i < notes.length && notes[i][0] === key) return notes[i][1];   //@ search
    }
    return -1;                                   //@ nobody
  }
  keysFrom(key, count) {
    const memory = [...this.memory].sort((a, b) => a[0] - b[0]), out = [];   //@ stand
    const rows = [memory, ...this.files.map((file) => file.notes).reverse()];   //@ stand
    const at = rows.map((notes) => place(notes, key));   //@ stand
    while (out.length < count) {
      let best = null;
      rows.forEach((notes, r) => {                                            //@ smallest
        const note = notes[at[r]];                                            //@ smallest
        if (note && (!best || note[0] < best[0])) best = note;                //@ smallest
      });
      if (!best) break;
      if (best[1] >= 0) out.push(best[0]);
      rows.forEach((notes, r) => {                                            //@ step
        if (notes[at[r]]?.[0] === best[0]) at[r]++;                           //@ step
      });
    }
    return out;
  }
  written() {
    return this.total;                           //@ count
  }
}
`
export default {
  level: 'hard',
  sections: ['sorting', 'binary-search'],
  call: {
    kind: 'class',
    name: 'FileStore',
    takes: {
      room: { type: 'int', label: 'Keys that fit in memory', min: 1, max: 100, most: 100 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: MOST, least: 1, upTo: 100000, most: 10 },
    },
    does: { put: { takes: { key: 'int', value: 'int' } }, remove: { takes: { key: 'int' } }, get: { takes: { key: 'int' }, gives: 'int' }, keysFrom: { takes: { key: 'int', count: 'int' }, gives: 'int[]' }, written: { takes: {}, gives: 'int' } },
    valid: ({ calls }) => (calls.some(([verb, , count]) => verb === 'keysFrom' && (count < 1 || count > 10)) ? '`keysFrom` asks for 1 to 10 keys.' : undefined),
  },
  examples: [
    { in: { room: 2, calls: [['put', 6, 41], ['put', 9, 25], ['remove', 6], ['put', 4, 73], ['get', 6], ['put', 9, 38], ['get', 9], ['keysFrom', 5, 3], ['written']] }, out: [null, null, null, null, -1, null, 38, [9], 6], why: 'The first file has notes about 6 and 9, the second one about 4 and 6. That makes 4. Both have level 0, so they are merged. Nothing older is left, so the note that 6 is gone can go too, and 2 more are written. The last note about 9 is still in memory.' },
    { in: { room: 1, calls: [['put', 7, 12], ['remove', 7], ['put', 7, 55], ['remove', 3], ['written'], ['keysFrom', 0, 10]] }, out: [null, null, null, null, 7, [7]], why: 'Each note becomes a file. The first two merge into an empty one. The next two keep the note about 3 when they merge, because there is an older file, even if it is empty. Then both files of level 1 merge, and only 7 is left. 1 + 1 + 0 + 1 + 1 + 2 + 1 = 7.' },
  ],
  hidden: [
    { name: 'Nothing was ever noted', in: { room: 3, calls: [['get', 5]] }, breaks: 'Reading the first file when there is none.' },
    { name: 'A removed key stays removed', in: { room: 1, calls: [['put', 6, 10], ['put', 7, 20], ['put', 8, 30], ['put', 9, 40], ['remove', 6], ['put', 5, 50], ['get', 6], ['keysFrom', 5, 3]] }, breaks: 'Throwing the note about the removal away while an older file still knows the key. Then 6 comes back.', catches: ['Drops the notes about removed keys too early'] },
    { name: 'The newer value wins', in: { room: 1, calls: [['put', 4, 11], ['put', 4, 22], ['get', 4], ['put', 4, 33], ['get', 4], ['written']] }, breaks: 'Mixing up old and new. The merged file has 22, and the last file says 33.', catches: ['Keeps the older note when merging', 'Asks the oldest file first'] },
    { name: 'One key many times', in: { room: 2, calls: [['put', 3, 1], ['put', 3, 2], ['put', 3, 3], ['written'], ['remove', 3], ['put', 8, 4], ['written'], ['get', 3]] }, breaks: 'Counting notes instead of keys. Those about 3 replace each other, and only the 8 fills the memory. The first file is the oldest, so it keeps no note about 3.', catches: ['Writes a file after so many notes, not keys', 'Keeps the notes about removed keys for ever'] },
    { name: 'Removed without having been there', in: { room: 2, calls: [['put', 2, 9], ['put', 5, 9], ['remove', 1], ['remove', 7], ['written'], ['keysFrom', 0, 4]] }, breaks: 'Making no note because the key is unknown. Here two such notes fill a file, and that makes 4 written notes. The merged file has 2 more.', catches: ['Keeps the notes about removed keys for ever'] },
    { name: 'One merge starts the next', in: { room: 1, calls: [['put', 1, 5], ['put', 2, 5], ['put', 3, 5], ['written'], ['put', 4, 5], ['written']] }, breaks: 'Merging only once. The fourth file makes a pair, this pair makes one of level 1, and now there are two of those as well: 5 notes before, 12 after.', catches: ['Merges only the two newest files once'] },
    { name: 'A list over memory and files', in: { room: 3, calls: [['put', 30, 1], ['put', 10, 1], ['put', 50, 1], ['remove', 30], ['put', 20, 1], ['keysFrom', 10, 2], ['keysFrom', 11, 3], ['keysFrom', 51, 1]] }, breaks: 'Listing 30 from the file, although the memory knows that it is gone. And from 51 on there is nothing at all.', catches: ['Lists keys that were removed later'] },
    { name: 'The largest numbers', in: { room: 2, calls: [['put', MOST, MOST], ['put', 0, 0], ['get', MOST], ['get', 0], ['keysFrom', 0, 10], ['remove', 0], ['get', 0], ['keysFrom', MOST, 1]] }, breaks: 'Taking the value 0 for nothing. The key 0 has the value 0 until it is removed.' },
    { name: 'A thousand calls, by chance', size: 1000, make: 'random', breaks: 'Any slip that shows only after several merges. Keys come back after they were removed, and some are removed twice.', catches: ['Drops the notes about removed keys too early', 'Keeps the older note when merging', 'Keeps the notes about removed keys for ever', 'Merges only the two newest files once', 'Lists keys that were removed later', 'Writes a file after so many notes, not keys'] },
    { name: 'Largest size, everything written first', size: 100000, make: 'worst', breaks: 'Going through all notes for each question. 50,000 notes come first, and then 50,000 questions.', catches: ['one-long-list'] },
    { name: 'Largest size, room for 100 keys', size: 100000, make: (r, n) => ({ room: 100, calls: [...range(0, n - 1).map((i) => (i % 2 ? ['put', (i * 7919) % n, i] : i % 4 ? ['get', r.int(0, n - 1)] : ['keysFrom', r.int(0, n), 10])), ['written']] }), breaks: 'Going through all notes for each question. Every second call is one, and the store keeps growing.', catches: ['one-long-list'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Going through all notes for each question. Here keys are also removed and come back.', catches: ['one-long-list'] },
  ],
  random(r, n = r.int(5, 10)) {
    const small = n <= 10, keys = small ? 6 : n >> 2, room = small ? r.int(1, 3) : r.pick([1, 2, 3])
    return { room, calls: r.list(n, (i) => {
      const verb = i === n - 1 ? 'written' : r.pick(small ? ['put', 'put', 'put', 'remove', 'remove', 'get', 'keysFrom'] : ['put', 'put', 'put', 'remove', 'remove', 'get', 'get', 'keysFrom', 'written']), key = r.int(0, keys)
      return verb === 'written' ? [verb] : verb === 'put' ? [verb, key, small ? r.int(1, 99) : r.int(0, MOST)] : verb === 'keysFrom' ? [verb, key, r.int(1, small ? 3 : 10)] : [verb, key]
    }) }
  },
  worst: (n) => ({ room: 1, calls: range(0, n).map((i) => (i < n >> 1 ? ['put', (i * 7919) % n, i] : i % 2 ? ['get', n + i] : ['keysFrom', (i * 31) % n, 5])) }),
  approaches: [{ code: { js: QUICK } }],
}
