// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['hashing'],
  call: {
    kind: 'class',
    name: 'Drum',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 12 } },
    does: { add: { takes: { x: 'int' }, gives: 'bool' }, remove: { takes: { x: 'int' }, gives: 'bool' }, pick: { takes: { r: 'int' }, gives: 'int' } },
    valid({ calls }) {
      const inside = new Set()
      for (const [verb, x] of calls) {
        if (verb === 'add') inside.add(x)
        else if (verb === 'remove') inside.delete(x)
        else if (x >= inside.size) return inside.size ? `pick ${x} asks for a place that does not exist: ${inside.size === 1 ? 'one ticket is' : `${inside.size} tickets are`} inside, so r goes up to ${inside.size - 1}.` : `pick ${x} is called while the drum is empty.`
      }
    },
  },
  examples: [
    { in: { calls: [['add', 14], ['add', 27], ['add', 35], ['add', 27], ['add', 42], ['remove', 27], ['pick', 1], ['pick', 2], ['remove', 27], ['remove', 42], ['pick', 1]] }, out: [true, true, true, false, true, true, 42, 35, false, true, 35], why: 'The 27 is there already, so the second time brings `false`. When it is taken out of place 1, the last ticket, 42, moves there. Later the 42 leaves, and the 35 takes its place.' },
    { in: { calls: [['add', 6], ['remove', 6], ['add', 6], ['pick', 0]] }, out: [true, true, true, 6], why: 'A ticket that was taken out may come back.' },
    { in: { calls: [['remove', 3], ['add', 8], ['add', 5], ['remove', 5], ['pick', 0], ['add', 5], ['pick', 1]] }, out: [false, true, true, true, 8, true, 5], why: 'The 5 is the last ticket when it is taken out, so no other one has to move.' },
  ],
  hidden: [
    { name: 'The only ticket goes and another comes', in: { calls: [['add', 1], ['remove', 1], ['add', 2], ['pick', 0]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Taking out from an empty drum', in: { calls: [['remove', 9], ['remove', 9]] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'The first one goes, the last moves in', in: { calls: [['add', 1], ['add', 2], ['add', 3], ['add', 4], ['remove', 1], ['pick', 0], ['pick', 1], ['pick', 2]] }, breaks: 'Code that lets all later tickets move up by one.', catches: ['Lets all later tickets move up by one'] },
    { name: 'The moved ticket goes as well', in: { calls: [['add', 1], ['add', 2], ['add', 3], ['add', 4], ['remove', 1], ['remove', 4], ['pick', 0], ['pick', 1]] }, breaks: 'Code that does not note the new place of the moved ticket.', catches: ['Lets all later tickets move up by one', 'Does not note the new place of the moved ticket'] },
    { name: 'The last ticket goes and returns', in: { calls: [['add', 1], ['add', 2], ['remove', 2], ['remove', 2], ['add', 2], ['pick', 1]] }, breaks: 'Code that deletes first and then notes the place of the last one.', catches: ['Deletes first and then notes the place of the last one'] },
    { name: 'The same ticket three times', in: { calls: [['add', 5], ['add', 5], ['add', 5], ['remove', 5], ['remove', 5]] }, breaks: 'Code that puts in a ticket that is already there, or that deletes first and then notes the place of the last one.', catches: ['Puts in a ticket that is already there', 'Deletes first and then notes the place of the last one'] },
    { name: 'Two moves in a row to one place', in: { calls: [['add', 1], ['add', 2], ['add', 3], ['add', 4], ['add', 5], ['remove', 2], ['remove', 5], ['pick', 1], ['remove', 4], ['pick', 1]] }, breaks: 'Code that does not note the new place of the moved ticket, or that lets all later tickets move up by one.', catches: ['Lets all later tickets move up by one', 'Does not note the new place of the moved ticket'] },
    { name: 'Smallest and largest numbers', in: { calls: [['add', 0], ['add', 1000000000], ['add', 0], ['remove', 0], ['pick', 0]] }, breaks: 'Code that puts in a ticket that is already there.', catches: ['Puts in a ticket that is already there'] },
    { name: 'Ticket 0 is not there', in: { calls: [['remove', 0]] }, breaks: 'Code that takes the last ticket out without looking whether there is any.' },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that does not note the new place of the moved ticket, or that lets all later tickets move up by one.', catches: ['Lets all later tickets move up by one', 'Does not note the new place of the moved ticket', 'Puts in a ticket that is already there'], near: ['a-list-that-is-searched: python, java'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “One list that is searched through” runs out of time here in Python.', catches: ['a-list-that-is-searched: python', 'Puts in a ticket that is already there'], near: ['a-list-that-is-searched: js, java'] },
  ],
  random(r, n = r.int(4, 12)) {
    const top = n > 12 ? n : 6, tickets = [], place = new Map()
    return { calls: r.list(n, () => {
      const verb = r.pick(['add', 'add', 'add', 'remove', 'remove', 'pick'])
      if (verb === 'pick' && tickets.length) return ['pick', r.int(0, tickets.length - 1)]
      const x = r.int(1, top)
      if (verb === 'remove') {
        if (place.has(x)) { const at = place.get(x), last = tickets.pop(); if (last !== x) { tickets[at] = last; place.set(last, at) } place.delete(x) }
        return ['remove', x]
      }
      if (!place.has(x)) { place.set(x, tickets.length); tickets.push(x) }
      return ['add', x]
    }) }
  },
  worst(n) {
    const most = Math.floor(n * 0.9) // each new ticket is looked for in the whole list
    return { calls: Array.from({ length: n }, (_, i) => (i < most ? ['add', i] : i % 3 ? ['add', most - 1 - (i % 50)] : i % 2 ? ['remove', i] : ['pick', (i * 7) % most])) }
  },
  approaches: [{ code: { js: `
class Drum {
  constructor() {
    this.tickets = [];                           //@ begin
    this.place = new Map();                      //@ begin
  }
  add(x) {
    if (this.place.has(x)) return false;         //@ double
    this.place.set(x, this.tickets.length);      //@ add
    this.tickets.push(x);                        //@ add
    return true;
  }
  remove(x) {
    if (!this.place.has(x)) return false;        //@ missing
    const at = this.place.get(x);                //@ find
    const last = this.tickets[this.tickets.length - 1];   //@ find
    this.tickets[at] = last;                     //@ fill
    this.place.set(last, at);                    //@ fill
    this.tickets.pop();                          //@ forget
    this.place.delete(x);                        //@ forget
    return true;
  }
  pick(r) {
    return this.tickets[r];                      //@ pick
  }
}
` } }],
}
