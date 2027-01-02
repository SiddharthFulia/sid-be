// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i)
const over = (beam, place) => beam.start + beam.climb * place
const level = (beam, place) => (over(beam, place) < 0 ? 'under the floor' : `at ${over(beam, place)}`)
export default {
  level: 'hard',
  sections: ['geometry'],
  call: {
    kind: 'class',
    name: 'LightShow',
    takes: {
      last: { type: 'int', label: 'Last place', min: 1, max: 100000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: -1000, max: 1000000, least: 1, upTo: 20000, most: 8 },
    },
    does: { beam: { takes: { start: 'int', climb: 'int' } }, highest: { takes: { place: 'int' }, gives: 'int' } },
    valid({ last, calls }) {
      for (const [verb, a, b] of calls) {
        if (verb === 'beam' && a < 0) return 'Calls: a beam starts at height 0 or higher.'
        if (verb === 'beam' && b > 1000) return 'Calls: a beam climbs by at most 1000 with each place.'
        if (verb === 'highest' && (a < 1 || a > last)) return `Calls: the places go from 1 to ${last}.`
      }
      return undefined
    },
  },
  examples: [
    { in: { last: 7, calls: [['beam', 7, -1], ['highest', 5], ['beam', 0, 1], ['highest', 5], ['beam', 5, 0], ['highest', 1], ['highest', 3], ['highest', 7]] }, out: [null, 2, null, 5, null, 6, 5, 7], why: 'Over place 5 the first beam has come down to 2, and the second one has climbed to 5. In the end each of the three is the highest somewhere: the first over place 1, the third over place 3, the second over place 7.' },
    { in: { last: 4, calls: [['highest', 2], ['beam', 2, -1], ['highest', 1], ['highest', 4]] }, out: [0, null, 1, 0], why: 'At first there is no light at all. The beam meets the floor at place 2 and never gets to place 4.' },
    { in: { last: 3, calls: [['beam', 2, 0], ['beam', 0, 1], ['highest', 2], ['highest', 3]] }, out: [null, null, 2, 3], why: 'Over place 2 both beams are at 2. After that the second one is higher.' },
  ],
  hidden: [
    { name: 'No beam yet', in: { last: 3, calls: [['highest', 1], ['highest', 3]] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'One place only', in: { last: 1, calls: [['beam', 2, 0], ['highest', 1], ['beam', 1, 3], ['highest', 1], ['beam', 3, 0], ['highest', 1]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'All meet over one place', in: { last: 7, calls: [['beam', 0, 1], ['beam', 4, 0], ['beam', 8, -1], ...range(1, 5).map((p) => ['highest', p])] }, breaks: 'Code that forgets a beam that is equally high over the middle.', catches: ['Keeps one beam only, the one that is higher over the middle', 'Sends the lower beam into the wrong half', 'Reads only the note of the place itself', 'Forgets a beam that is equally high over the middle'] },
    { name: 'The steep one wins at the very end', in: { last: 8, calls: [['beam', 8, 0], ['beam', 1, 1], ['highest', 6], ['highest', 7], ['highest', 8]] }, breaks: 'Code that keeps one beam only, the one that is higher over the middle.', catches: ['Keeps one beam only, the one that is higher over the middle', 'Sends the lower beam into the wrong half', 'Reads only the note of the place itself'] },
    { name: 'Only at the first place', in: { last: 8, calls: [['beam', 3, 0], ['beam', 5, -1], ['beam', 2, 1], ['highest', 1], ['highest', 2], ['highest', 8]] }, breaks: 'Code that sends the lower beam into the wrong half.', catches: ['Keeps one beam only, the one that is higher over the middle', 'Sends the lower beam into the wrong half', 'Reads only the note of the place itself'] },
    { name: 'Beams that end at the floor', in: { last: 5, calls: [['beam', 0, -1], ['beam', 3, -3], ['highest', 1], ['beam', 2, -1], ['highest', 1], ['highest', 2], ['highest', 5]] }, breaks: 'Code that reads only the note of the place itself.', catches: ['Reads only the note of the place itself'] },
    { name: 'Side by side', in: { last: 6, calls: [['beam', 1, 1], ['beam', 3, 1], ['beam', 2, 1], ['beam', 3, 1], ['highest', 1], ['highest', 3], ['highest', 6]] }, breaks: 'Code that reads only the note of the place itself.', catches: ['Reads only the note of the place itself'] },
    { name: 'Six beams, asked everywhere', in: { last: 8, calls: [['beam', 9, -2], ['beam', 1, 1], ['beam', 5, 0], ['beam', 0, 2], ['beam', 7, -1], ['beam', 3, 1], ...range(1, 8).map((p) => ['highest', p])] }, breaks: 'Code that keeps one beam only, the one that is higher over the middle.', catches: ['Keeps one beam only, the one that is higher over the middle', 'Sends the lower beam into the wrong half', 'Reads only the note of the place itself'] },
    { name: 'The largest numbers', in: { last: 100000, calls: [['beam', 1000000, -1000], ['beam', 0, 1000], ['highest', 1], ['highest', 500], ['highest', 501], ['highest', 100000], ['beam', 1000000, 1000], ['highest', 100000]] }, breaks: 'Code that sends the lower beam into the wrong half.', catches: ['Keeps one beam only, the one that is higher over the middle', 'Sends the lower beam into the wrong half', 'Reads only the note of the place itself'] },
    { name: 'No beam is switched on', in: { last: 1, calls: [['highest', 1]] }, breaks: 'Code that begins with the height of a beam that is not there.' },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Ways that are right but too slow. “Keep the highest number of each place” runs out of time here in Python.', catches: ['highest-so-far-at-each-place: python', 'Keeps one beam only, the one that is higher over the middle', 'Sends the lower beam into the wrong half', 'Reads only the note of the place itself'], near: ['look-at-every-beam: python', 'highest-so-far-at-each-place: js, cpp'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Keep the highest number of each place” runs out of time here in Python.', catches: ['highest-so-far-at-each-place: python', 'Keeps one beam only, the one that is higher over the middle', 'Sends the lower beam into the wrong half', 'Reads only the note of the place itself', 'Forgets a beam that is equally high over the middle'], near: ['look-at-every-beam: python', 'highest-so-far-at-each-place: js, cpp'] },
  ],
  random(r, n) {
    if (n) {
      const last = 5 * n
      return { last, calls: r.list(n, () => { const climb = r.int(-1000, 1000); return r.chance(0.5) ? ['beam', r.chance(0.8) ? 1000000 - climb * climb : r.int(0, 1000000), climb] : ['highest', r.chance(0.5) ? r.int(1, Math.min(last, 2200)) : r.int(1, last)] }) }
    }
    const last = r.int(4, 8), beam = () => { const climb = r.pick([-1, -1, 0, 1, 1]); return ['beam', climb > 0 ? r.int(0, 3) : climb ? r.int(4, 8) : r.int(2, 6), climb] }
    return { last, calls: [beam(), beam(), ...r.list(r.int(4, 6), () => (r.chance(0.35) ? beam() : ['highest', r.int(1, last)]))] }
  },
  worst: (n) => ({ last: 5 * n, calls: range(0, n - 1).map((i) => { const climb = (i * 617) % 2001 - 1000; return 2 * i < n ? ['beam', 1000000 - climb * climb, climb] : ['highest', (i * 7919) % (5 * n) + 1] }) }),
  approaches: [{ code: { js: `
const over = (beam, place) => beam.start + beam.climb * place;

class LightShow {
  constructor(last) {
    this.last = last;
    this.notes = Array(last + 1).fill(null);      //@ begin
  }
  beam(start, climb) {
    const { notes } = this;
    let mine = { start, climb }, lo = 1, hi = this.last;
    while (lo <= hi) {
      const middle = (lo + hi) >> 1;
      let other = notes[middle];
      if (!other) {
        notes[middle] = mine;                     //@ write
        return;
      }
      if (over(mine, middle) > over(other, middle)) {   //@ middle
        notes[middle] = mine;                     //@ swap
        [mine, other] = [other, mine];
      }
      if (mine.climb > other.climb) lo = middle + 1;        //@ right
      else if (mine.climb < other.climb) hi = middle - 1;   //@ left
      else return;                                //@ drop
    }
  }
  highest(place) {
    let best = 0, lo = 1, hi = this.last, middle = 0;
    while (middle !== place) {
      middle = (lo + hi) >> 1;
      const note = this.notes[middle];
      if (note) best = Math.max(best, over(note, place));   //@ read
      if (place < middle) hi = middle - 1;
      else lo = middle + 1;
    }
    return best;                                  //@ answer
  }
}
` } }],
}
