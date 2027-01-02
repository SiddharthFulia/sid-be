// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['stacks-and-queues'],
  call: {
    kind: 'class',
    name: 'MinStack',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: -1000000000, max: 1000000000, least: 1, upTo: 100000, most: 14 } },
    does: { push: { takes: { x: 'int' } }, pop: { gives: 'int' }, min: { gives: 'int' } },
    valid({ calls }) {
      let size = 0
      for (const [verb] of calls) {
        if (verb !== 'push' && !size) return `There is a ${verb} while the stack is empty.`
        size += verb === 'push' ? 1 : verb === 'pop' ? -1 : 0
      }
    },
  },
  examples: [
    { in: { calls: [['push', 6], ['push', 3], ['push', 8], ['min'], ['pop'], ['pop'], ['min']] }, out: [null, null, null, 3, 8, 3, 6], why: 'With 6, 3, 8 in the stack the smallest is 3. After 8 and 3 are gone only 6 is left. A push returns nothing.' },
    { in: { calls: [['push', 2], ['push', 2], ['pop'], ['min']] }, out: [null, null, 2, 2], why: 'One of the two equal numbers is still there.' },
  ],
  hidden: [
    { name: 'One number', in: { calls: [['push', 5], ['min'], ['pop']] }, breaks: 'Code that takes a number off without giving it back.', catches: ['Takes a number off without giving it back'] },
    { name: 'Falling numbers', in: { calls: [['push', 3], ['push', 2], ['push', 1], ['min'], ['pop'], ['min'], ['pop'], ['min']] }, breaks: 'Code that keeps only one smallest number.', catches: ['Keeps only one smallest number', 'Takes a number off without giving it back'] },
    { name: 'Rising numbers', in: { calls: [['push', 1], ['push', 2], ['push', 3], ['min'], ['pop'], ['pop'], ['min']] }, breaks: 'Code that takes a number off without giving it back.', catches: ['Takes a number off without giving it back'] },
    { name: 'The smallest twice', in: { calls: [['push', 5], ['push', 1], ['push', 1], ['pop'], ['min'], ['pop'], ['min']] }, breaks: 'Code that skips equal numbers.', catches: ['Keeps only one smallest number', 'Skips equal numbers', 'Takes a number off without giving it back'] },
    { name: 'Emptied and filled again', in: { calls: [['push', 1], ['pop'], ['push', 9], ['min']] }, breaks: 'Code that keeps only one smallest number, or that takes a number off without giving it back.', catches: ['Keeps only one smallest number', 'Takes a number off without giving it back'] },
    { name: 'Smallest and largest', in: { calls: [['push', 1000000000], ['min'], ['push', -1000000000], ['min'], ['pop'], ['min']] }, breaks: 'Code that keeps only one smallest number, or that takes a number off without giving it back.', catches: ['Keeps only one smallest number', 'Takes a number off without giving it back'] },
    { name: 'A single 0', in: { calls: [['push', 0]] }, breaks: 'Code that compares a new number with the one below it, although there is none.' },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that skips equal numbers, or that keeps only one smallest number.', catches: ['Keeps only one smallest number', 'Skips equal numbers'], near: ['search-each-time: python, java'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Search when asked” runs out of time here in some languages.', catches: ['search-each-time: python, java'], near: ['search-each-time: js, cpp'] },
  ],
  random(r, n = r.int(1, 14)) {
    let size = 0
    return { calls: r.list(n, () => { const verb = size ? r.pick(['push', 'push', 'pop', 'min']) : 'push'; size += verb === 'push' ? 1 : verb === 'pop' ? -1 : 0; return verb === 'push' ? [verb, r.int(-4, 8)] : [verb] }) }
  },
  worst: (n) => ({ calls: Array.from({ length: n }, (_, i) => (i < n / 2 ? ['push', i] : ['min'])) }),
  approaches: [{ code: { js: `
class MinStack {
  constructor() {
    this.numbers = [];
    this.least = [];
  }
  push(x) {
    const before = this.least[this.least.length - 1] ?? x;   //@ push
    this.numbers.push(x);                                    //@ push
    this.least.push(Math.min(x, before));                    //@ least first
  }
  pop() {
    this.least.pop();                                        //@ pop
    return this.numbers.pop();                               //@ pop
  }
  min() {
    return this.least[this.least.length - 1];                //@ min
  }
}
` } }],
}
