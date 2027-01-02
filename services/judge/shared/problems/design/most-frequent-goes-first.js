// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['hashing', 'stacks-and-queues'],
  call: {
    kind: 'class',
    name: 'WishBox',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000000, least: 1, upTo: 20000, most: 12 } },
    does: { add: { takes: { song: 'int' } }, play: { gives: 'int' } },
  },
  examples: [
    { in: { calls: [['add', 4], ['add', 9], ['add', 4], ['add', 2], ['add', 9], ['add', 4], ['play'], ['play'], ['play'], ['play'], ['add', 4], ['play']] }, out: [null, null, null, null, null, null, 4, 9, 4, 2, null, 4], why: 'Song 4 is on three slips and goes first. Then 4 and 9 are on two each, and the last 9 came in after the last 4 that is left.' },
    { in: { calls: [['add', 6], ['add', 1], ['play'], ['play'], ['play'], ['add', 6], ['play']] }, out: [null, null, 1, 6, -1, null, 6], why: 'Each song is there once, so the newer slip goes first. The third play finds the box empty.' },
    { in: { calls: [['add', 3], ['add', 3], ['add', 5], ['play'], ['play'], ['add', 5], ['play']] }, out: [null, null, null, 3, 5, null, 5], why: 'One 3 is played, then 3 and 5 are there once each, and the 5 is newer. The new 5 is newer than the old 3 too.' },
  ],
  hidden: [
    { name: 'An empty box', in: { calls: [['play'], ['add', 7], ['play'], ['play']] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'One song only', in: { calls: [['add', 5], ['add', 5], ['add', 5], ['play'], ['play'], ['play'], ['play']] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'All different', in: { calls: [['add', 1], ['add', 2], ['add', 3], ['play'], ['play'], ['play']] }, breaks: 'Code that prefers the older one of two equal songs.', catches: ['Prefers the older one of two equal songs'] },
    { name: 'Four against three', in: { calls: [['add', 3], ['add', 2], ['add', 2], ['add', 3], ['add', 2], ['add', 2], ['add', 3], ['play'], ['play'], ['play'], ['play'], ['play']] }, breaks: 'Code that takes the newest slip without counting.', catches: ['Takes a song that falls back for a new one', 'Takes the newest slip without counting', 'Prefers the older one of two equal songs'] },
    { name: 'Equal again after playing', in: { calls: [['add', 1], ['add', 1], ['add', 2], ['add', 2], ['add', 1], ['play'], ['play'], ['play'], ['play'], ['play']] }, breaks: 'Code that takes a song that falls back for a new one.', catches: ['Takes a song that falls back for a new one', 'Takes the newest slip without counting', 'Prefers the older one of two equal songs'] },
    { name: 'New slips in between', in: { calls: [['add', 8], ['add', 8], ['play'], ['add', 8], ['add', 3], ['play'], ['play'], ['play']] }, breaks: 'Code that takes the newest slip without counting, or that takes a song that falls back for a new one.', catches: ['Takes a song that falls back for a new one', 'Takes the newest slip without counting', 'Prefers the older one of two equal songs'] },
    { name: 'Played and wished for again', in: { calls: [['add', 5], ['play'], ['add', 5], ['add', 6], ['play'], ['play']] }, breaks: 'Code that does not count down when a song is played.', catches: ['Prefers the older one of two equal songs', 'Does not count down when a song is played'] },
    { name: 'Down to none, then beaten', in: { calls: [['add', 3], ['add', 3], ['play'], ['play'], ['add', 3], ['add', 8], ['add', 8], ['play'], ['play'], ['play']] }, breaks: 'Code that does not count down when a song is played, or that prefers the older one of two equal songs.', catches: ['Prefers the older one of two equal songs', 'Does not count down when a song is played'] },
    { name: 'The old favourite comes back', in: { calls: [['add', 2], ['add', 2], ['add', 7], ['play'], ['play'], ['add', 7], ['add', 7], ['play'], ['add', 2], ['play'], ['play'], ['play']] }, breaks: 'Code that takes the newest slip without counting, or that takes a song that falls back for a new one.', catches: ['Takes a song that falls back for a new one', 'Takes the newest slip without counting', 'Prefers the older one of two equal songs'] },
    { name: 'The largest and the smallest number', in: { calls: [['add', 1000000000], ['add', 0], ['add', 1000000000], ['play'], ['play'], ['play']] }, breaks: 'Code that prefers the older one of two equal songs, or that takes a song that falls back for a new one.', catches: ['Takes a song that falls back for a new one', 'Prefers the older one of two equal songs'] },
    { name: 'The box is empty', in: { calls: [['play']] }, breaks: 'Code that draws from a box without looking whether there is a slip in it.' },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Code that does not count down when a song is played, or that takes the newest slip without counting.', catches: ['Takes a song that falls back for a new one', 'Takes the newest slip without counting', 'Prefers the older one of two equal songs', 'Does not count down when a song is played'], near: ['count-the-whole-box'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Count the whole box for each song” runs out of time here in some languages.', catches: ['count-the-whole-box: cpp', 'Takes a song that falls back for a new one', 'Takes the newest slip without counting', 'Prefers the older one of two equal songs'], near: ['count-the-whole-box: js, python, java'] },
  ],
  random(r, n = r.int(6, 12)) {
    const songs = n > 12 ? r.int(3, n >> 3) : 3
    return { calls: r.list(n, (i) => (r.chance(i < n / 2 ? 0.8 : 0.35) ? ['add', r.int(1, songs)] : ['play'])) }
  },
  worst: (n) => ({ calls: Array.from({ length: n }, (_, i) => (i < n / 2 ? ['add', i % 3 ? (i * 7919) % (n >> 2) : i % 11] : ['play'])) }),
  approaches: [{ code: { js: `
class WishBox {
  constructor() {
    this.count = new Map();                         //@ begin
    this.stacks = [];                               //@ begin
  }
  add(song) {
    const number = (this.count.get(song) || 0) + 1;   //@ number
    this.count.set(song, number);                   //@ number
    if (this.stacks.length < number) this.stacks.push([]);   //@ higher
    this.stacks[number - 1].push(song);             //@ push
  }
  play() {
    const highest = this.stacks.length;
    if (!highest) return -1;                        //@ empty
    const stack = this.stacks[highest - 1], song = stack.pop();   //@ pop
    this.count.set(song, highest - 1);              //@ lower
    if (!stack.length) this.stacks.pop();           //@ lose
    return song;
  }
}
` } }],
}
