// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['binary-search'],
  call: {
    kind: 'class',
    name: 'LampBoard',
    takes: {
      lamps: { type: 'int', label: 'Number of lamps', min: 1, max: 1000, most: 6 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 10000, least: 1, upTo: 20000, most: 14 },
    },
    does: { set: { takes: { lamp: 'int', level: 'int' } }, photo: { gives: 'int' }, look: { takes: { lamp: 'int', photo: 'int' }, gives: 'int' } },
    valid({ lamps, calls }) {
      let photos = 0
      for (const [verb, lamp, photo] of calls) {
        if (verb === 'photo') photos++
        else if (lamp >= lamps) return `There is no lamp ${lamp}. The last one has the number ${lamps - 1}.`
        else if (verb === 'look' && photo >= photos) return photos ? `Photo ${photo} is not taken yet. The newest one is ${photos - 1}.` : 'There is a question before the first photo.'
      }
    },
  },
  examples: [
    { in: { lamps: 3, calls: [['set', 0, 5], ['set', 2, 8], ['photo'], ['set', 0, 9], ['photo'], ['photo'], ['set', 0, 4], ['look', 0, 0], ['look', 0, 2], ['look', 1, 1], ['look', 2, 2], ['photo'], ['look', 0, 3]] }, out: [null, null, 0, null, 1, 2, null, 5, 9, 0, 8, 3, 4], why: 'Lamp 0 had 5 on photo 0 and 9 on photos 1 and 2. The 4 came after photo 2 and shows up on photo 3. Lamp 1 was never on.' },
    { in: { lamps: 2, calls: [['set', 1, 3], ['set', 1, 6], ['photo'], ['set', 1, 0], ['photo'], ['look', 1, 0], ['look', 1, 1]] }, out: [null, null, 0, null, 1, 6, 0], why: 'Two changes before the same photo: only the last one is on it. A lamp can also be turned off again.' },
  ],
  hidden: [
    { name: 'A photo of a dark board', in: { lamps: 1, calls: [['photo'], ['look', 0, 0]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Changed only after the photo', in: { lamps: 2, calls: [['photo'], ['set', 1, 7], ['look', 1, 0], ['photo'], ['look', 1, 1]] }, breaks: 'Code that keeps the board itself instead of a copy.', catches: ['Keeps the board itself instead of a copy', 'Counts a change for the photo before it'] },
    { name: 'One change and many photos', in: { lamps: 1, calls: [['set', 0, 6], ['photo'], ['photo'], ['photo'], ['photo'], ['look', 0, 3], ['look', 0, 0]] }, breaks: 'Code that knows a level only on the photo right after the change.', catches: ['Knows a level only on the photo right after the change'] },
    { name: 'Changed three times before one photo', in: { lamps: 1, calls: [['set', 0, 1], ['set', 0, 2], ['set', 0, 3], ['photo'], ['look', 0, 0]] }, breaks: 'Code that keeps the first of several changes before one photo.', catches: ['Keeps the first of several changes before one photo'] },
    { name: 'A new level for every photo', in: { lamps: 1, calls: [['set', 0, 4], ['photo'], ['set', 0, 5], ['photo'], ['set', 0, 6], ['photo'], ['set', 0, 7], ['look', 0, 0], ['look', 0, 1], ['look', 0, 2]] }, breaks: 'Code that counts a change for the photo before it.', catches: ['Keeps the board itself instead of a copy', 'Counts a change for the photo before it'] },
    { name: 'First change late', in: { lamps: 2, calls: [['photo'], ['photo'], ['set', 0, 9], ['photo'], ['look', 0, 1], ['look', 0, 2], ['look', 1, 2]] }, breaks: 'Code that keeps the board itself instead of a copy, or that counts a change for the photo before it.', catches: ['Keeps the board itself instead of a copy', 'Counts a change for the photo before it'] },
    { name: 'Off and on again', in: { lamps: 1, calls: [['set', 0, 8], ['photo'], ['set', 0, 0], ['photo'], ['set', 0, 8], ['photo'], ['look', 0, 1], ['look', 0, 2]] }, breaks: 'Code that keeps the board itself instead of a copy, or that counts a change for the photo before it.', catches: ['Keeps the board itself instead of a copy', 'Counts a change for the photo before it'] },
    { name: 'Two lamps take turns', in: { lamps: 2, calls: [['set', 0, 1], ['photo'], ['set', 1, 2], ['photo'], ['set', 0, 3], ['photo'], ['look', 0, 1], ['look', 1, 0], ['look', 1, 2], ['look', 0, 2]] }, breaks: 'Code that knows a level only on the photo right after the change, or that keeps the board itself instead of a copy.', catches: ['Keeps the board itself instead of a copy', 'Knows a level only on the photo right after the change', 'Counts a change for the photo before it'] },
    { name: 'Largest level on the last lamp', in: { lamps: 1000, calls: [['set', 999, 10000], ['photo'], ['look', 999, 0], ['look', 0, 0]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Only a photo', in: { lamps: 1, calls: [['photo']] }, breaks: 'Code that counts the photos from 1. The first one has the number 0.' },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Code that keeps the first of several changes before one photo, or that knows a level only on the photo right after the change.', catches: ['Keeps the board itself instead of a copy', 'Knows a level only on the photo right after the change', 'Counts a change for the photo before it', 'Keeps the first of several changes before one photo'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Code that counts a change for the photo before it, or that keeps the board itself instead of a copy.', catches: ['Keeps the board itself instead of a copy', 'Counts a change for the photo before it'] },
  ],
  random(r, n = r.int(5, 13)) {
    const lamps = n > 13 ? r.int(20, 60) : r.int(1, 3)
    let photos = 0
    return { lamps, calls: r.list(n, () => {
      const verb = r.pick(['set', 'set', 'set', 'photo', 'photo', 'look', 'look', 'look'])
      if (verb === 'photo' || (verb === 'look' && !photos)) { photos++; return ['photo'] }
      return verb === 'set' ? [verb, r.int(0, lamps - 1), r.int(0, n > 13 ? 10000 : 20)] : [verb, r.int(0, lamps - 1), r.int(0, photos - 1)]
    }) }
  },
  worst(n) {
    const lamps = Math.min(1000, n), photos = Math.floor(n / 4)
    return { lamps, calls: Array.from({ length: n }, (_, i) => (i < 2 * photos ? (i % 2 ? ['photo'] : ['set', 0, i % 9973]) : ['look', i % 2, i % 4 < 2 ? photos - 1 : (i * 31) % photos])) }
  },
  approaches: [{ code: { js: `
class LampBoard {
  constructor(lamps) {
    this.notes = Array.from({ length: lamps }, () => []);   //@ begin
    this.photos = 0;                             //@ begin
  }
  set(lamp, level) {
    const mine = this.notes[lamp], last = mine[mine.length - 1];
    if (last && last.from === this.photos) {     //@ over
      last.level = level;                        //@ over
    } else {
      mine.push({ from: this.photos, level });   //@ add
    }
  }
  photo() {
    this.photos++;                               //@ photo
    return this.photos - 1;                      //@ photo
  }
  look(lamp, photo) {
    const mine = this.notes[lamp];               //@ open
    let low = 0, high = mine.length;             //@ open
    while (low < high) {
      const mid = (low + high) >> 1;             //@ mid
      if (mine[mid].from <= photo) {
        low = mid + 1;                           //@ right
      } else {
        high = mid;                              //@ left
      }
    }
    return low > 0 ? mine[low - 1].level : 0;    //@ answer
  }
}
` } }],
}
