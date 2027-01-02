// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length < 2 ? String(xs[0] ?? 'nobody') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
const number = (i) => ((i * 3701) % 10007) + 1
export default {
  level: 'medium',
  sections: ['heaps'],
  call: {
    kind: 'class',
    name: 'Feed',
    takes: {
      show: { type: 'int', label: 'Notes shown', min: 1, max: 10, most: 5 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 1, max: 100000, least: 1, upTo: 10000, most: 14 },
    },
    does: {
      post: { takes: { person: 'int', note: 'int' } },
      follow: { takes: { a: 'int', b: 'int' } },
      unfollow: { takes: { a: 'int', b: 'int' } },
      newest: { takes: { person: 'int' }, gives: 'int[]' },
    },
    valid({ calls }) {
      const notes = new Set()
      for (const [verb, a, b] of calls) {
        if (a > 100 || (verb !== 'post' && b > 100)) return 'The members have the numbers 1 to 100.'
        if (verb !== 'newest' && verb !== 'post' && a === b) return `${a} cannot ${verb} ${a}. Your own notes are always shown.`
        if (verb === 'post' && notes.has(b)) return `The note number ${b} is used twice.`
        if (verb === 'post') notes.add(b)
      }
    },
  },
  examples: [
    { in: { show: 3, calls: [['post', 1, 40], ['post', 2, 75], ['follow', 1, 2], ['post', 3, 18], ['post', 2, 33], ['newest', 1], ['follow', 1, 3], ['post', 1, 62], ['newest', 1], ['unfollow', 1, 2], ['newest', 1], ['newest', 2]] }, out: [null, null, null, null, null, [33, 75, 40], null, null, [62, 33, 18], null, [62, 18, 40], [33, 75]], why: 'Member 1 first sees 2 and themselves. The 75 was written before the follow and still counts. After the unfollow the notes of 2 are gone from the feed. Member 2 follows nobody and sees only their own.' },
    { in: { show: 2, calls: [['post', 5, 7], ['newest', 6], ['follow', 6, 5], ['newest', 6], ['post', 6, 3], ['newest', 5], ['newest', 6]] }, out: [null, [], null, [7], null, [7], [3, 7]], why: 'Before following anybody, 6 has an empty feed. Following works in one direction only, so 5 does not see the 3.' },
  ],
  hidden: [
    { name: 'Nobody has written anything', in: { show: 3, calls: [['newest', 1], ['follow', 1, 2], ['newest', 1]] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Only own notes, more than are shown', in: { show: 2, calls: [['post', 4, 9], ['post', 4, 5], ['post', 4, 7], ['newest', 4]] }, breaks: 'Code that leaves out what the person has written.', catches: ['Leaves out what the person has written', 'Takes only the last note of each member', 'Takes the right notes but the oldest first'] },
    { name: 'Followed twice, ended once', in: { show: 2, calls: [['post', 2, 6], ['follow', 1, 2], ['follow', 1, 2], ['newest', 1], ['unfollow', 1, 2], ['newest', 1]] }, breaks: 'Code that hands a note only to those who follow at that moment.', catches: ['Hands a note only to those who follow at that moment'] },
    { name: 'Ended without having followed', in: { show: 2, calls: [['post', 1, 8], ['post', 2, 6], ['unfollow', 1, 2], ['newest', 1], ['follow', 1, 2], ['newest', 1]] }, breaks: 'Code that takes the right notes but the oldest first.', catches: ['Leaves out what the person has written', 'Hands a note only to those who follow at that moment', 'Takes the right notes but the oldest first'] },
    { name: 'Followed again later', in: { show: 3, calls: [['follow', 1, 2], ['post', 2, 30], ['unfollow', 1, 2], ['post', 2, 20], ['newest', 1], ['follow', 1, 2], ['newest', 1]] }, breaks: 'Code that takes only the last note of each member.', catches: ['Hands a note only to those who follow at that moment', 'Takes only the last note of each member', 'Takes the right notes but the oldest first'] },
    { name: 'One member wrote all the newest ones', in: { show: 3, calls: [['post', 3, 1], ['post', 2, 9], ['post', 2, 4], ['post', 2, 6], ['post', 2, 2], ['follow', 1, 2], ['follow', 1, 3], ['newest', 1]] }, breaks: 'Code that hands a note only to those who follow at that moment, or that takes only the last note of each member.', catches: ['Hands a note only to those who follow at that moment', 'Takes only the last note of each member', 'Takes the right notes but the oldest first'] },
    { name: 'A single note is shown', in: { show: 1, calls: [['post', 1, 50], ['post', 2, 20], ['follow', 1, 2], ['newest', 1], ['post', 1, 10], ['newest', 1]] }, breaks: 'Code that leaves out what the person has written, or that hands a note only to those who follow at that moment.', catches: ['Leaves out what the person has written', 'Hands a note only to those who follow at that moment'] },
    { name: 'Strangers write in between', in: { show: 2, calls: [['follow', 1, 2], ['post', 2, 11], ['post', 3, 12], ['post', 4, 13], ['post', 2, 14], ['post', 3, 15], ['newest', 1]] }, breaks: 'Code that takes the right notes but the oldest first, or that takes only the last note of each member.', catches: ['Takes only the last note of each member', 'Takes the right notes but the oldest first'] },
    { name: 'Two members follow each other', in: { show: 4, calls: [['follow', 1, 2], ['follow', 2, 1], ['post', 1, 5], ['post', 2, 3], ['post', 1, 4], ['newest', 1], ['newest', 2]] }, breaks: 'Code that leaves out what the person has written, or that takes the right notes but the oldest first.', catches: ['Leaves out what the person has written', 'Takes only the last note of each member', 'Takes the right notes but the oldest first'] },
    { name: 'A feed without any note', in: { show: 1, calls: [['newest', 1]] }, breaks: 'Code that reads the notes of somebody who has never written one.' },
    { name: 'Highest person, highest note', in: { show: 1, calls: [['post', 100, 100000], ['newest', 100]] }, breaks: 'Lists that end one place too early: the highest person and the highest note have to fit.', catches: ['Leaves out what the person has written'] },
    { name: 'Random, size 10,000', size: 10000, make: 'random', breaks: 'Code that leaves out what the person has written, or that hands a note only to those who follow at that moment.', catches: ['Leaves out what the person has written', 'Hands a note only to those who follow at that moment', 'Takes only the last note of each member', 'Takes the right notes but the oldest first'] },
    { name: 'Hardest, size 10,000', size: 10000, make: 'worst', breaks: 'Code that takes the right notes but the oldest first.', catches: ['Takes the right notes but the oldest first'], near: ['gather-and-sort: js, python, cpp'] },
  ],
  random(r, n = r.int(5, 13)) {
    const people = n > 13 ? 60 : 3, a = n > 13 ? 7919 : 31
    return { show: n > 13 ? r.int(3, 10) : r.int(1, 3), calls: r.list(n, (i) => {
      const verb = r.pick(['post', 'post', 'post', 'follow', 'follow', 'unfollow', 'newest', 'newest']), p = r.int(1, people)
      if (verb === 'newest') return [verb, p]
      if (verb === 'post') return [verb, p, n > 13 ? number(i) : ((i * a) % 97) + 1]
      return [verb, p, ((p + r.int(0, people - 2)) % people) + 1]
    }) }
  },
  worst(n) {
    const friends = Math.min(80, Math.floor(n / 10)), wrote = Math.floor(n / 2)
    return { show: 10, calls: Array.from({ length: n }, (_, i) => {
      if (i < friends) return ['follow', 1, i + 2]
      if (i < wrote) return ['post', i < wrote / 2 ? (i % friends) + 2 : 90 + (i % 10), number(i)]
      return ['newest', 1]
    }) }
  },
  approaches: [{ code: { js: `
class Feed {
  constructor(show) {
    this.show = show;                            //@ begin
    this.time = 0;                               //@ begin
    this.notes = new Map();                      //@ begin
    this.follows = new Map();                    //@ begin
  }
  post(person, note) {
    if (!this.notes.has(person)) this.notes.set(person, []);   //@ post
    this.notes.get(person).push({ time: ++this.time, note });   //@ post
  }
  follow(a, b) {
    if (!this.follows.has(a)) this.follows.set(a, new Set());   //@ follow
    this.follows.get(a).add(b);                  //@ follow
  }
  unfollow(a, b) {
    this.follows.get(a)?.delete(b);              //@ unfollow
  }
  newest(person) {
    const heap = [], found = [];
    for (const who of [person, ...(this.follows.get(person) ?? [])]) {   //@ fill
      const mine = this.notes.get(who);          //@ fill
      if (mine) push(heap, { mine, i: mine.length - 1 });   //@ fill
    }
    while (heap.length && found.length < this.show) {
      const { mine, i } = pop(heap);             //@ take
      found.push(mine[i].note);                  //@ take
      if (i > 0) push(heap, { mine, i: i - 1 });   //@ next
    }
    return found;                                //@ answer
  }
}

const newer = (a, b) => a.mine[a.i].time > b.mine[b.i].time;

function push(heap, x) {
  let i = heap.push(x) - 1;
  for (let up; i > 0 && newer(x, heap[(up = (i - 1) >> 1)]); i = up) heap[i] = heap[up];
  heap[i] = x;
}

function pop(heap) {
  const top = heap[0], last = heap.pop();
  if (!heap.length) return top;
  let i = 0;
  for (let kid = 1; kid < heap.length; kid = 2 * i + 1) {
    if (kid + 1 < heap.length && newer(heap[kid + 1], heap[kid])) kid++;
    if (!newer(heap[kid], last)) break;
    heap[i] = heap[kid];
    i = kid;
  }
  heap[i] = last;
  return top;
}
` } }],
}
