// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['linked-lists'],
  call: {
    kind: 'class',
    name: 'VoteBoard',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', least: 1, upTo: 20000, most: 12 } },
    does: { up: { takes: { name: 'string' } }, down: { takes: { name: 'string' } }, most: { gives: 'string' }, least: { gives: 'string' } },
    valid({ calls }) {
      if (calls.some(([, name]) => name !== undefined && !/^[a-z]{1,8}$/.test(name))) return 'A flavour has 1 to 8 small letters from a to z.'
    },
  },
  examples: [
    { in: { calls: [['up', 'mint'], ['up', 'fig'], ['up', 'mint'], ['up', 'mint'], ['least'], ['most'], ['down', 'fig'], ['least'], ['up', 'plum'], ['up', 'plum'], ['down', 'mint'], ['most']] }, out: [null, null, null, null, 'fig', 'mint', null, 'mint', null, null, null, 'plum'], why: 'When fig loses its only vote, mint is alone on the board, with 3 votes. At the end mint and plum both have 2, but plum has had them for longer.' },
    { in: { calls: [['least'], ['up', 'kiwi'], ['down', 'kiwi'], ['most'], ['down', 'kiwi'], ['up', 'kiwi'], ['most']] }, out: ['', null, null, '', null, null, 'kiwi'], why: 'The second down finds no kiwi on the board and does nothing. So one up is enough to bring it back.' },
    { in: { calls: [['up', 'lime'], ['up', 'nut'], ['most'], ['least'], ['up', 'lime'], ['down', 'lime'], ['most']] }, out: [null, null, 'lime', 'lime', null, null, 'nut'], why: 'Both have one vote, and lime was first. Then lime goes up and comes back down, so by now nut has had its one vote for longer.' },
  ],
  hidden: [
    { name: 'An empty board', in: { calls: [['most'], ['least'], ['down', 'fig'], ['least']] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'The largest comes down', in: { calls: [['up', 'fig'], ['up', 'fig'], ['up', 'fig'], ['up', 'nut'], ['down', 'fig'], ['down', 'fig'], ['most'], ['down', 'fig'], ['most']] }, breaks: 'Code that takes the flavour that came onto the board first.', catches: ['Takes the flavour that came onto the board first'] },
    { name: 'A wide gap', in: { calls: [['up', 'a'], ['up', 'a'], ['up', 'a'], ['up', 'a'], ['up', 'b'], ['least'], ['down', 'b'], ['least'], ['up', 'b'], ['least']] }, breaks: 'Code that expects the fewest votes to change by one only.', catches: ['Expects the fewest votes to change by one only', 'Leaves flavours with 0 votes on the board'] },
    { name: 'The smallest goes up', in: { calls: [['up', 'a'], ['up', 'a'], ['up', 'b'], ['least'], ['up', 'b'], ['least'], ['up', 'b'], ['least'], ['most']] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Into the middle of the chain', in: { calls: [['up', 'a'], ['up', 'a'], ['up', 'a'], ['up', 'b'], ['up', 'c'], ['up', 'c'], ['down', 'a'], ['down', 'a'], ['most'], ['least']] }, breaks: 'Code that takes the flavour that came onto the board first.', catches: ['Takes the flavour that came onto the board first'] },
    { name: 'Down out of a full group', in: { calls: [['up', 'nut'], ['up', 'fig'], ['up', 'fig'], ['up', 'nut'], ['down', 'nut'], ['least'], ['most'], ['up', 'nut'], ['least'], ['most']] }, breaks: 'Code that takes the flavour that came onto the board first.', catches: ['Takes the flavour that came onto the board first'] },
    { name: 'Taken back too often', in: { calls: [['up', 'fig'], ['down', 'fig'], ['down', 'fig'], ['down', 'fig'], ['up', 'fig'], ['least']] }, breaks: 'Code that counts below 0 for a flavour without votes.', catches: ['Counts below 0 for a flavour without votes'] },
    { name: 'Equal for longest', in: { calls: [['up', 'b'], ['up', 'a'], ['up', 'c'], ['least'], ['up', 'b'], ['least'], ['up', 'c'], ['up', 'a'], ['most'], ['least']] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Nobody has voted yet', in: { calls: [['most']] }, breaks: 'Code that looks for the best flavour and does not ask whether there is any.' },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Code that leaves flavours with 0 votes on the board.', catches: ['Leaves flavours with 0 votes on the board', 'Counts below 0 for a flavour without votes', 'Takes the flavour that came onto the board first'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Code that expects the fewest votes to change by one only, or that leaves flavours with 0 votes on the board.', catches: ['Expects the fewest votes to change by one only', 'Leaves flavours with 0 votes on the board'], near: ['look-at-all-flavours: python'] },
  ],
  random(r, n = r.int(5, 9)) {
    const big = n > 12, names = big ? r.list(Math.ceil(n / 8), () => r.word(r.int(1, 8), 'abcdefghijklmnopqrstuvwxyz')) : ['fig', 'nut', 'kiwi']
    return { calls: r.list(n, () => { const verb = r.pick(['up', 'up', 'up', 'down', 'down', 'most', 'least']); return verb === 'up' || verb === 'down' ? [verb, r.pick(names)] : [verb] }) }
  },
  worst(n) {
    const word = (i) => [...String(i)].map((d) => 'abcdefghij'[d]).join('')
    return { calls: Array.from({ length: n }, (_, i) => (i < n / 8 ? ['up', 'mint'] : i < n / 4 ? [['up', 'fig'], ['least'], ['down', 'fig'], ['least']][i % 4] : i % 2 ? ['up', word(i)] : [i % 4 ? 'most' : 'least'])) }
  },
  approaches: [{ code: { js: `
class VoteBoard {
  constructor() {
    this.ends = { votes: 0, names: new Set() };     //@ begin
    this.ends.below = this.ends.above = this.ends;  // both ends meet here
    this.home = new Map();                          //@ begin
  }
  make(votes, below) {
    const group = { votes, names: new Set(), below, above: below.above };   //@ make
    below.above = group.above.below = group;        //@ make
    return group;
  }
  move(name, old, next) {
    if (next === this.ends) this.home.delete(name);   //@ leave
    else {
      next.names.add(name);                         //@ move
      this.home.set(name, next);
    }
    old.names.delete(name);
    if (old !== this.ends && old.names.size === 0) {
      old.below.above = old.above;                  //@ empty
      old.above.below = old.below;                  //@ empty
    }
  }
  up(name) {
    const old = this.home.get(name) || this.ends;   //@ up
    let next = old.above;
    if (next.votes !== old.votes + 1) next = this.make(old.votes + 1, old);   //@ up
    this.move(name, old, next);
  }
  down(name) {
    const old = this.home.get(name);                //@ down
    if (!old) return;
    let next = old.below;
    if (next.votes !== old.votes - 1) next = this.make(old.votes - 1, next);   //@ down
    this.move(name, old, next);
  }
  most() {
    const [name = ''] = this.ends.below.names;      //@ most
    return name;
  }
  least() {
    const [name = ''] = this.ends.above.names;      //@ least
    return name;
  }
}
` } }],
}
