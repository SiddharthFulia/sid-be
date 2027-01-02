// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['hashing', 'linked-lists'],
  call: {
    kind: 'class',
    name: 'TallyStore',
    takes: {
      room: { type: 'int', label: 'Room', min: 1, max: 5000, most: 4 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000000, least: 1, upTo: 20000, most: 12 },
    },
    does: { put: { takes: { key: 'int', value: 'int' } }, get: { takes: { key: 'int' }, gives: 'int' } },
  },
  examples: [
    { in: { room: 3, calls: [['put', 4, 40], ['put', 7, 70], ['get', 4], ['put', 9, 90], ['get', 7], ['get', 7], ['put', 2, 20], ['get', 9], ['put', 5, 50], ['get', 4]] }, out: [null, null, 40, null, 70, 70, null, -1, null, 40], why: 'The 2 pushes out the 9, which has only one mark although it was used after the 4. Then the 5 pushes out the 2 for the same reason. The 4 has two marks and stays.' },
    { in: { room: 2, calls: [['put', 3, 30], ['put', 8, 80], ['get', 8], ['get', 3], ['put', 6, 60], ['get', 8], ['get', 3]] }, out: [null, null, 80, 30, null, -1, 30], why: '3 and 8 both have two marks. The 8 was not used for longer, so it has to go, although it came later than the 3.' },
    { in: { room: 2, calls: [['put', 1, 5], ['put', 1, 6], ['put', 2, 7], ['put', 9, 8], ['get', 1], ['get', 2]] }, out: [null, null, null, null, 6, -1], why: 'Changing the 1 counts as a use, so it has two marks. The 2 has one and makes way for the 9.' },
  ],
  hidden: [
    { name: 'A new value counts as a use', in: { room: 2, calls: [['put', 1, 10], ['put', 1, 11], ['put', 2, 20], ['put', 3, 30], ['get', 1], ['get', 2]] }, breaks: 'Code that gives no mark for a new value. Note 1 was written twice, so note 2 has to go, although it is the newer one.', catches: ['Gives no mark for a new value'] },
    { name: 'Gone, back, and gone again', in: { room: 2, calls: [['put', 1, 10], ['get', 1], ['put', 2, 20], ['get', 2], ['get', 2], ['put', 3, 30], ['put', 1, 11], ['put', 4, 40], ['get', 1], ['get', 2]] }, breaks: 'Code that remembers the marks of notes that were taken down. Note 1 begins at one again when it comes back, so it is the next to go.', catches: ['Remembers the marks of notes that were taken down'] },
    { name: 'Reading an empty board', in: { room: 3, calls: [['get', 5]] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Room for one note only', in: { room: 1, calls: [['put', 2, 10], ['get', 2], ['get', 2], ['put', 3, 11], ['get', 2], ['get', 3]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'All have one mark', in: { room: 2, calls: [['put', 1, 10], ['put', 2, 20], ['put', 3, 30], ['get', 1], ['get', 2], ['get', 3]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Came first, but was used last', in: { room: 2, calls: [['put', 1, 10], ['put', 2, 20], ['get', 2], ['get', 1], ['put', 3, 30], ['get', 1]] }, breaks: 'Code that takes the note that came first when marks are equal.', catches: ['Takes the note that came first when marks are equal'] },
    { name: 'Two changes beat one look', in: { room: 2, calls: [['put', 1, 10], ['put', 2, 20], ['put', 1, 11], ['put', 1, 12], ['get', 2], ['put', 3, 30], ['get', 1], ['get', 2]] }, breaks: 'Code that gives no mark for a new value.', catches: ['Takes down the note that was not used for the longest time', 'Gives no mark for a new value'] },
    { name: 'It comes back and begins at one', in: { room: 2, calls: [['put', 1, 1], ['get', 1], ['put', 2, 2], ['get', 2], ['get', 2], ['put', 3, 3], ['put', 1, 4], ['put', 5, 5], ['get', 2], ['get', 1]] }, breaks: 'Code that remembers the marks of notes that were taken down.', catches: ['Takes down the note that was not used for the longest time', 'Remembers the marks of notes that were taken down'] },
    { name: 'The same, with a third note', in: { room: 3, calls: [['put', 1, 1], ['put', 2, 2], ['put', 3, 3], ['get', 2], ['get', 3], ['put', 4, 4], ['put', 1, 5], ['put', 6, 6], ['get', 1], ['get', 2]] }, breaks: 'Code that takes down the note that was not used for the longest time.', catches: ['Takes down the note that was not used for the longest time', 'Remembers the marks of notes that were taken down'] },
    { name: 'A search without result is no use', in: { room: 2, calls: [['put', 1, 10], ['put', 2, 20], ['get', 7], ['get', 2], ['put', 3, 30], ['get', 1]] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'The row with one mark runs empty', in: { room: 2, calls: [['put', 1, 1], ['put', 2, 2], ['get', 1], ['get', 2], ['get', 2], ['put', 3, 3], ['get', 1], ['get', 2]] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Smallest and largest numbers', in: { room: 1, calls: [['put', 0, 1000000000], ['get', 0], ['put', 1000000000, 0], ['get', 1000000000]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Equal marks, the first was used last', in: { room: 3, calls: [['put', 1, 10], ['put', 2, 20], ['put', 3, 30], ['get', 3], ['get', 2], ['get', 1], ['put', 4, 40], ['get', 3], ['get', 1]] }, breaks: 'Code that takes the note that came first when marks are equal.', catches: ['Takes the note that came first when marks are equal'] },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Code that takes down the note that was not used for the longest time.', catches: ['Takes down the note that was not used for the longest time'], near: ['look-at-all-marks: python'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Code that takes down the note that was not used for the longest time.', catches: ['Takes down the note that was not used for the longest time'], near: ['look-at-all-marks: python'] },
  ],
  random(r, n = r.int(5, 12)) {
    const room = n > 12 ? r.int(1, n >> 2) : r.int(1, 3), keys = n > 12 ? room * 2 : room + 1
    return { room, calls: r.list(n, () => (r.chance(0.5) ? ['put', r.int(1, keys), r.int(0, 99)] : ['get', r.int(1, keys)])) }
  },
  worst(n) {
    const room = Math.max(1, n >> 2)
    return { room, calls: Array.from({ length: n }, (_, i) => (i < room ? ['put', i, i] : i < 2 * room ? ['get', i - room] : i % 4 ? ['put', i, i] : ['get', (i * 7) % room])) }
  },
  approaches: [{ code: { js: `
// a ring, the row itself is the guard
class Row {
  constructor() {
    this.next = this.back = this;
  }
  add(note) {
    note.back = this.back;
    note.next = this;
    note.back.next = note;
    this.back = note;
  }
}

class TallyStore {
  constructor(room) {
    this.room = room;                            //@ begin
    this.notes = new Map();                      //@ begin
    this.rows = new Map();                       //@ begin
    this.fewest = 1;                             //@ begin
  }
  row(uses) {
    if (!this.rows.has(uses)) this.rows.set(uses, new Row());
    return this.rows.get(uses);
  }
  get(key) {
    const note = this.notes.get(key);
    if (!note) return -1;                        //@ miss
    this.use(note);
    return note.value;
  }
  put(key, value) {
    let note = this.notes.get(key);
    if (note) {
      note.value = value;                        //@ change
      this.use(note);
      return;
    }
    if (this.notes.size === this.room) {         //@ drop
      const old = this.row(this.fewest).next;    //@ drop
      this.take(old);                            //@ drop
      this.notes.delete(old.key);                //@ drop
    }
    note = { key, value, uses: 1, next: null, back: null };   //@ add
    this.notes.set(key, note);                   //@ add
    this.row(1).add(note);                       //@ add
    this.fewest = 1;                             //@ add
  }
  use(note) {
    const empty = this.take(note);               //@ move
    if (empty && note.uses === this.fewest) {    //@ up
      this.fewest++;                             //@ up
    }
    note.uses++;                                 //@ move
    this.row(note.uses).add(note);               //@ move
  }
  // says whether the row is gone
  take(note) {
    note.back.next = note.next;
    note.next.back = note.back;
    const row = this.row(note.uses);
    return row.next === row && this.rows.delete(note.uses);
  }
}
` } }],
}
