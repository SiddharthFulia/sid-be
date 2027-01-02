// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['graph-search', 'sliding-window'],
  call: {
    name: 'longestFestival',
    takes: {
      n: { type: 'int', label: 'Puppets', min: 2, max: 50000, most: 8 },
      duels: { type: 'int[][]', label: 'Duels, evening by evening', min: 0, max: 49999, least: 1, upTo: 50000, most: 9 },
    },
    gives: 'int',
    valid({ n, duels }) {
      if (duels.some((d) => d.length !== 2)) return 'Duels: each evening needs two puppets, such as [0, 3].'
      const far = duels.flat().find((x) => x >= n)
      if (far !== undefined) return `Duels: there is no puppet ${far}. With ${n} puppets the last one is ${n - 1}.`
      const same = duels.find(([a, b]) => a === b)
      if (same) return `Duels: in [${same.join(', ')}] a puppet would fight itself.`
    },
  },
  examples: [
    { in: { n: 6, duels: [[3, 1], [1, 2], [4, 2], [1, 5], [1, 4], [2, 0], [5, 2], [4, 5]] }, out: 5, why: 'The five evenings from 2 to 6 work: 0, 4 and 5 are good, and 1 and 2 are evil. On evening 7 two good ones would meet, 4 and 5. Evening 1 cannot go along either, because there 1 fights 2.' },
    { in: { n: 3, duels: [[0, 1], [2, 1], [1, 0]] }, out: 3, why: 'Puppet 1 is evil, 0 and 2 are good. All three evenings work.' },
  ],
  hidden: [
    { name: 'One evening', in: { n: 2, duels: [[1, 0]] }, breaks: 'Returning the distance from the first to the last evening. A series of one evening has the length 1, not 0.' },
    { name: 'Three in a ring', in: { n: 3, duels: [[1, 2], [2, 0], [0, 1]] }, breaks: 'Reading the side of a puppet that stands at the top of its group. After taking back it may still hold a number from before, and then even three in a ring seem to fit.', catches: ['Keeps the side after taking back'] },
    { name: 'Four in a ring', in: { n: 4, duels: [[2, 0], [0, 3], [3, 1], [1, 2]] }, breaks: 'Stopping at every circle. In a ring of four good and evil alternate, and all four evenings work.', catches: ['Ends the series at every circle'] },
    { name: 'The same two again and again', in: { n: 2, duels: [[0, 1], [1, 0], [0, 1]] }, breaks: 'Calling it a clash when two meet who are already connected. They are on different sides, so they may fight as often as they like.', catches: ['Ends the series at every circle'] },
    { name: 'Two strangers on the same side', in: { n: 4, duels: [[0, 1], [2, 3], [2, 0]] }, breaks: 'Giving each puppet its side once and for all. When two groups meet, one of them may have to change all its sides.', catches: ['Never turns a group over'] },
    { name: 'Five in a ring', in: { n: 5, duels: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] }, breaks: 'Looking only for three puppets who all fight each other. A ring of five does not work either.', catches: ['Knows only rings of three'] },
    { name: 'Seven in a ring, out of order', in: { n: 7, duels: [[0, 1], [2, 3], [4, 5], [1, 2], [3, 4], [6, 0], [5, 6]] }, breaks: 'Testing only whether two puppets have fought the same third one. The last evening closes a ring of seven, and nobody close by shows that.', catches: ['Knows only rings of three'] },
    { name: 'A good part inside the failed one', in: { n: 4, duels: [[0, 1], [1, 2], [2, 0], [2, 3]] }, breaks: 'Going on from the evening of the clash. It is enough to give up evening 0, and the three after it work.', catches: ['Goes on from the clash'] },
    { name: 'The oldest join has to go', in: { n: 3, duels: [[0, 1], [0, 2], [2, 1], [0, 1], [0, 2]] }, breaks: 'Undoing the latest join when the first evening leaves. Any three evenings in a row are an odd ring here, so two is the most.', catches: ['Takes back the latest join'] },
    { name: 'Largest size, all in one ring', size: 50000, make: (r, n) => ({ n, duels: range(0, n).map((i) => [i, (i + 1) % n]) }), want: ({ duels }) => duels.length, breaks: 'Stopping at the circle that the last evening closes. And groups joined without a look at their size turn into one chain of 50,000 here.', catches: ['Ends the series at every circle'] },
    { name: 'Largest size, an odd ring all year', size: 50000, make: (r, n) => { const k = 2 * Math.floor(n / 5) + 1, order = r.shuffle(range(0, k)); return { n, duels: range(0, n).map((i) => { const e = order[i % k]; return [e, (e + 1) % k] }) } }, want: () => 20000, breaks: 'Beginning anew for each first evening. Every beginning gets 20,000 evenings far, and there are 30,000 of them.', catches: ['begin-anew'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Beginning anew for each first evening. Two random puppets hardly ever close an odd ring early, so each series goes on for about half a year.', catches: ['begin-anew'] },
  ],
  random(r, size) {
    const n = size ?? r.int(2, 7), count = size ?? r.int(1, 9)
    return { n, duels: r.list(count, () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n] }) }
  },
  worst(size) {
    const n = Math.max(3, size), k = Math.max(1, n >> 2)
    return { n, duels: range(0, n).map((t) => { const at = 3 * (t % k), e = Math.floor(t / k) % 3; return [at + e, at + ((e + 1) % 3)] }) }
  },
  approaches: [{ code: { js: `
function longestFestival(n, duels) {
  const parent = Array.from({ length: n }, (_, i) => i);              //@ begin
  const side = new Array(n).fill(0), size = new Array(n).fill(1);     //@ begin
  const log = [];                                                     //@ begin
  let best = 0;                                                       //@ begin

  const fits = (evening) => {
    let [a, b] = duels[evening], other = 1;
    for (; parent[a] !== a; a = parent[a]) other ^= side[a];
    for (; parent[b] !== b; b = parent[b]) other ^= side[b];
    if (a === b) return other === 0;                                  //@ clash
    if (size[a] > size[b]) [a, b] = [b, a];
    parent[a] = b;
    side[a] = other;
    size[b] += size[a];
    log.push(a);
    return true;
  };
  const takeBack = (mark) => {
    while (log.length > mark) {                                       //@ back
      const a = log.pop();                                            //@ back
      size[parent[a]] -= size[a];                                     //@ back
      parent[a] = a;                                                  //@ back
    }
  };
  const halve = (first, last, low, high) => {
    if (first > last) return;
    const mid = (first + last) >> 1, before = log.length;             //@ middle
    for (let e = mid; e <= last && e < low; e++) fits(e);             //@ put
    const shared = log.length;
    let stop = Math.max(low, mid);                                    //@ grow
    while (stop < high && fits(stop)) stop++;                         //@ grow
    best = Math.max(best, stop - mid);                                //@ best
    takeBack(shared);
    halve(first, mid - 1, low, stop);                                 //@ early
    takeBack(before);
    for (let e = Math.max(low, last + 1); e < stop; e++) fits(e);     //@ share
    halve(mid + 1, last, stop, high);                                 //@ late
    takeBack(before);
  };
  halve(0, duels.length - 1, 0, duels.length);
  return best;                                                        //@ end
}
` } }],
}
