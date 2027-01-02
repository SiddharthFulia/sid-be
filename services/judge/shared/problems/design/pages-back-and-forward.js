// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['linked-lists', 'stacks-and-queues'],
  call: {
    kind: 'class',
    name: 'Reader',
    takes: {
      start: { type: 'int', label: 'First page', min: 1, max: 100000, most: 999 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 1, max: 100000, least: 1, upTo: 50000, most: 12 },
    },
    does: { visit: { takes: { page: 'int' } }, back: { takes: { steps: 'int' }, gives: 'int' }, forward: { takes: { steps: 'int' }, gives: 'int' } },
  },
  examples: [
    { in: { start: 10, calls: [['visit', 25], ['visit', 7], ['visit', 31], ['back', 2], ['forward', 1], ['visit', 40], ['forward', 3], ['back', 1], ['back', 9]] }, out: [null, null, null, 25, 7, null, 40, 7, 10], why: 'Two back from 31 is 25, one forward is 7. The visit to 40 wipes out the 31, so there is nothing ahead any more. Nine steps back end at the first page.' },
    { in: { start: 4, calls: [['visit', 8], ['visit', 8], ['back', 1], ['back', 1], ['forward', 5]] }, out: [null, null, 8, 4, 8], why: 'The same page twice in a row counts twice in the trail.' },
    { in: { start: 12, calls: [['back', 3], ['forward', 1], ['visit', 60], ['back', 1]] }, out: [12, 12, null, 12], why: 'With a single page in the trail you stay where you are.' },
  ],
  hidden: [
    { name: 'Only visits, then back', in: { start: 1, calls: [['visit', 2], ['visit', 3], ['visit', 4], ['back', 3]] }, breaks: 'Code that goes a single page, whatever the number says.', catches: ['Goes a single page, whatever the number says'] },
    { name: 'All the way back and all the way forward', in: { start: 1, calls: [['visit', 2], ['visit', 3], ['back', 100000], ['forward', 100000]] }, breaks: 'Code that does not move at all when there are too many steps.', catches: ['Does not move at all when there are too many steps', 'Goes a single page, whatever the number says'] },
    { name: 'Exactly as many steps as there are', in: { start: 5, calls: [['visit', 6], ['visit', 7], ['back', 2], ['forward', 2], ['back', 2]] }, breaks: 'Code that goes a single page, whatever the number says.', catches: ['Goes a single page, whatever the number says'] },
    { name: 'A new page after going back twice', in: { start: 1, calls: [['visit', 2], ['visit', 3], ['visit', 4], ['back', 1], ['back', 1], ['visit', 9], ['back', 1], ['forward', 2]] }, breaks: 'Code that puts a new page at the end of the whole trail.', catches: ['Keeps the old way forward after a new visit', 'Puts a new page at the end of the whole trail', 'Does not move at all when there are too many steps'] },
    { name: 'New trail shorter than the old one', in: { start: 1, calls: [['visit', 2], ['visit', 3], ['visit', 4], ['visit', 5], ['back', 4], ['visit', 6], ['visit', 7], ['forward', 9], ['back', 1], ['forward', 9]] }, breaks: 'Code that keeps the old way forward after a new visit.', catches: ['Keeps the old way forward after a new visit', 'Does not move at all when there are too many steps', 'Goes a single page, whatever the number says'] },
    { name: 'Visiting the page you came from', in: { start: 3, calls: [['visit', 8], ['visit', 3], ['back', 1], ['visit', 3], ['forward', 1], ['back', 2]] }, breaks: 'Code that puts a new page at the end of the whole trail, or that keeps the old way forward after a new visit.', catches: ['Keeps the old way forward after a new visit', 'Puts a new page at the end of the whole trail', 'Goes a single page, whatever the number says'] },
    { name: 'Forward without having gone back', in: { start: 100000, calls: [['forward', 1], ['visit', 1], ['forward', 1], ['back', 1]] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Back at the very beginning', in: { start: 1, calls: [['back', 1]] }, breaks: 'Code that goes back to a page before the first one.' },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that does not move at all when there are too many steps, or that puts a new page at the end of the whole trail.', catches: ['Keeps the old way forward after a new visit', 'Puts a new page at the end of the whole trail', 'Does not move at all when there are too many steps', 'Goes a single page, whatever the number says'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Two stacks, one behind you, one ahead” runs out of time here in Python.', catches: ['two-stacks: python', 'Does not move at all when there are too many steps', 'Goes a single page, whatever the number says'], near: ['two-stacks: js, java, cpp'] },
  ],
  random(r, n = r.int(3, 12)) {
    const top = n > 12 ? 1000 : 30, far = n > 12 ? 40 : 3
    return { start: r.int(1, top), calls: r.list(n, () => { const verb = r.pick(['visit', 'visit', 'back', 'forward']); return [verb, r.int(1, verb === 'visit' ? top : far)] }) }
  },
  worst: (n) => ({ start: 1, calls: Array.from({ length: n }, (_, i) => (i < n / 2 ? ['visit', i + 2] : [i % 2 ? 'back' : 'forward', 100000])) }),
  approaches: [{ code: { js: `
class Reader {
  constructor(start) {
    this.trail = [start];                        //@ begin
    this.place = 0;                              //@ begin
    this.last = 0;                               //@ begin
  }
  visit(page) {
    this.place++;                                //@ visit
    this.trail[this.place] = page;               //@ longer over
    this.last = this.place;                      //@ visit
  }
  back(steps) {
    this.place = Math.max(0, this.place - steps);   //@ back
    return this.trail[this.place];               //@ back
  }
  forward(steps) {
    this.place = Math.min(this.last, this.place + steps);   //@ forward
    return this.trail[this.place];               //@ forward
  }
}
` } }],
}
