// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function hiddenPairs(r, n) {
  const wishes = upTo(n >> 1).map((i) => [2 * i, 2 * i + 1])
  while (n > 1 && wishes.length < 1.5 * n) { const a = r.int(0, n - 1), b = r.int(0, n - 2); wishes.push([a, b < a ? b : b + 1]) }
  return { people: n, wishes: r.shuffle(wishes) }
}
function threes(r, n) {
  const k = Math.floor(n / 16), t = Math.floor((n - k) / 3), wishes = []
  for (let i = 0; i < t; i++) {
    const a = k + 3 * i
    wishes.push([a, a + 1], [a + 1, a + 2], [a + 2, a], ...upTo(k).map((x) => [x, a]))
  }
  return { people: n, wishes: r.shuffle(wishes) }
}
function byChance(r, n, count) {
  const wishes = []
  while (n > 1 && wishes.length < count) { const a = r.int(0, n - 1), b = r.int(0, n - 2); wishes.push([a, b < a ? b : b + 1]) }
  return { people: n, wishes }
}
export default {
  level: 'very hard',
  sections: ['graph-search'],
  call: {
    name: 'gamePairs',
    takes: {
      people: { type: 'int', label: 'People', min: 1, max: 500, most: 9 },
      wishes: { type: 'int[][]', label: 'Pairs who would play', min: 0, max: 499, least: 0, upTo: 5000, most: 12 },
    },
    gives: 'int[][]',
    valid({ people, wishes }) {
      if (wishes.some((w) => w.length !== 2)) return 'Each wish needs two people, such as [0, 3].'
      for (const [a, b] of wishes) {
        if (a >= people || b >= people) return `There is no person ${Math.max(a, b)}. With ${people} ${people === 1 ? 'person' : 'people'} the last one is ${people - 1}.`
        if (a === b) return 'Nobody can play a game for two alone.'
      }
    },
  },
  same(got, want, { people, wishes }) {
    if (!Array.isArray(got) || got.length !== want.length) return false
    const allowed = new Set(wishes.flatMap(([a, b]) => [a * people + b, b * people + a])), busy = new Set()
    for (const p of got) {
      if (!Array.isArray(p) || p.length !== 2 || !p.every((x) => Number.isInteger(x) && x >= 0 && x < people) || !allowed.has(p[0] * people + p[1])) return false
      if (busy.has(p[0]) || busy.has(p[1])) return false
      busy.add(p[0]).add(p[1])
    }
    return true
  },
  examples: [
    { in: { people: 8, wishes: [[5, 0], [2, 0], [7, 5], [4, 0], [2, 1], [4, 3], [1, 5], [1, 0], [2, 6]] }, out: [[0, 1], [2, 6], [3, 4], [5, 7]], why: 'For 3, 6 and 7 there is one person each: 4, 2 and 5. That leaves 0 and 1, and they would play each other. So everybody gets a game.' },
    { in: { people: 5, wishes: [[0, 3], [1, 4], [3, 1], [2, 0], [4, 2]] }, out: [[0, 3], [1, 4]], why: 'Five in a ring: 0, 3, 1, 4, 2 and back to 0. Two games are possible, and one of the five has to watch, whoever it is.' },
    { in: { people: 5, wishes: [[2, 0], [1, 2], [2, 3], [4, 2]] }, out: [[0, 2]], why: 'Everybody wants to play 2, and 2 can only sit at one table.' },
  ],
  hidden: [
    { name: 'Only one person has come', in: { people: 1, wishes: [] }, breaks: 'Code that looks for a second person without asking whether there is one.' },
    { name: 'Nobody wants to play', in: { people: 3, wishes: [] }, breaks: 'Code that takes at least one wish for granted. The list stays empty.' },
    { name: 'The middle pair comes first', in: { people: 4, wishes: [[1, 2], [0, 1], [2, 3]] }, breaks: 'Taking pairs as they come. With 1 and 2 at one table nobody is left for 0 and 3.', catches: ['Takes each pair that still fits'] },
    { name: 'The same wish from both sides', in: { people: 3, wishes: [[0, 2], [2, 0], [1, 2]] }, breaks: 'Counting a game from both sides, or taking two equal wishes for two games.', catches: ['Gives every game twice'] },
    { name: 'A ring of three and a tail', in: { people: 5, wishes: [[1, 2], [0, 3], [1, 0], [1, 4], [4, 2]] }, breaks: 'Walking on over somebody who is on the way already. In the end one person has two games.', catches: ['Walks in turns without looking for rings'] },
    { name: 'Out of a ring of five', in: { people: 6, wishes: [[3, 5], [2, 4], [4, 5], [4, 0], [0, 1], [3, 1], [3, 2]] }, breaks: 'Searching as if there were two sides. At first 4 can only be asked. Round the ring 4 may ask as well, and 5 is free.', catches: ['Searches as if there were two sides', 'Keeps the old way inside a ring'] },
    { name: 'Once round and out', in: { people: 7, wishes: [[6, 2], [5, 0], [2, 3], [3, 0], [1, 2], [6, 0], [1, 5]] }, breaks: 'Ignoring rings of odd length. The only way to one more game goes round the whole ring and leaves it at 2.', catches: ['Searches as if there were two sides'] },
    { name: 'Few wishes are no guide', in: { people: 8, wishes: [[2, 1], [5, 0], [7, 6], [2, 0], [3, 0], [1, 4], [6, 4], [5, 3], [4, 7], [3, 2]] }, breaks: 'Beginning with those who have the fewest wishes. 1, 5, 6 and 7 all have two, and a wrong choice among them costs a game.', catches: ['Begins with those who have the fewest wishes'] },
    { name: 'A ring of seven', in: { people: 8, wishes: [[5, 0], [3, 1], [4, 6], [7, 0], [1, 5], [2, 6], [2, 0], [6, 7], [4, 3]] }, breaks: 'Beginning with those who have the fewest wishes, and walking on over somebody who is on the way already.', catches: ['Begins with those who have the fewest wishes', 'Walks in turns without looking for rings'] },
    { name: 'A ring within a ring', in: { people: 10, wishes: [[2, 3], [2, 0], [1, 2], [6, 9], [5, 1], [3, 0], [5, 0], [1, 8], [8, 3], [7, 5], [8, 4], [7, 6], [6, 4]] }, breaks: 'Folding only one half of a ring. People on the other half never get to ask.', catches: ['Searches as if there were two sides'] },
    { name: 'Middle size, few wishes', size: 300, make: (r, n) => byChance(r, n, Math.floor(n * 1.4)), breaks: 'Trying everything. And with few wishes each there are long ways that lead through many rings.', catches: ['try-everything', 'Takes each pair that still fits'] },
    { name: 'Largest size, everybody has somebody', size: 500, make: (r, n) => hiddenPairs(r, n), want: ({ people }) => upTo(people >> 1).map((i) => [2 * i, 2 * i + 1]), breaks: 'Leaving a single game out. There are 500 people, and all of them can play at the same time.', catches: ['try-everything', 'Takes each pair that still fits', 'Walks in turns without looking for rings'] },
    { name: 'Largest size, groups of three', size: 480, make: (r, n) => threes(r, n), want: ({ people }) => { const k = Math.floor(people / 16), t = Math.floor((people - k) / 3); return [...upTo(t).map((i) => [k + 3 * i + 1, k + 3 * i + 2]), ...upTo(Math.min(k, t)).map((i) => [i, k + 3 * i])] }, breaks: 'In every group of three one is left over, and only 30 people would play them. So 120 searches end without a game, after folding many rings.', catches: ['try-everything'] },
    { name: 'Largest size, by chance', size: 500, make: (r, n) => byChance(r, n, 10 * n), breaks: 'Trying everything, with 5,000 wishes.', catches: ['try-everything'] },
  ],
  random(r, n) {
    if (n) return byChance(r, n, 3 * n)
    const people = r.int(1, 7), wishes = []
    for (let a = 0; a < people; a++) for (let b = a + 1; b < people; b++) if (r.chance(people > 5 ? 0.38 : 0.55)) wishes.push(r.chance(0.5) ? [a, b] : [b, a])
    return { people, wishes: r.shuffle(wishes).slice(0, 12) }
  },
  worst: (n) => { const k = (n >> 2) * 2; return { people: n, wishes: [...upTo(k - 1).map((i) => [i, i + 1]), ...upTo(n - k).map((i) => [0, k + i])] } },
  approaches: [{ code: { js: `
function gamePairs(people, wishes) {
  const near = Array.from({ length: people }, () => []);
  for (const [a, b] of wishes) {
    near[a].push(b);
    near[b].push(a);
  }
  const partner = Array(people).fill(-1), mark = Array(people).fill(0);
  let role, before, base, queue, sign = 0;

  function find(x) {
    while (base[x] !== x) x = base[x] = base[base[x]];
    return x;
  }

  function tipOf(x, y) {
    sign++;
    while (true) {
      if (x >= 0) {
        x = find(x);
        if (mark[x] === sign) return x;
        mark[x] = sign;
        x = partner[x] < 0 ? -1 : before[partner[x]];
      }
      [x, y] = [y, x];
    }
  }

  function fold(x, y, tip) {
    while (find(x) !== tip) {
      before[x] = y;
      y = partner[x];
      if (role[y] === 2) {
        role[y] = 1;
        queue.push(y);
      }
      if (base[x] === x) base[x] = tip;
      if (base[y] === y) base[y] = tip;
      x = before[y];
    }
  }

  function search(start) {
    role = Array(people).fill(0);
    before = Array(people).fill(-1);
    base = near.map((_, i) => i);
    queue = [start];
    role[start] = 1;                              //@ start
    for (const x of queue) {                      //@ stay
      for (const y of near[x]) {
        if (role[y] === 2 || find(x) === find(y)) continue;
        if (role[y] === 0) {
          role[y] = 2;                            //@ reach
          before[y] = x;                          //@ reach
          if (partner[y] < 0) {
            for (let u = y; u >= 0;) {            //@ turn
              const v = before[u], next = partner[v];
              partner[u] = v;                     //@ turn
              partner[v] = u;                     //@ turn
              u = next;
            }
            return;
          }
          role[partner[y]] = 1;
          queue.push(partner[y]);
        } else {
          const tip = tipOf(x, y);                //@ fold
          fold(x, y, tip);                        //@ fold
          fold(y, x, tip);                        //@ fold
        }
      }
    }
  }

  for (let x = 0; x < people; x++) if (partner[x] < 0) search(x);
  const pairs = [];
  partner.forEach((y, x) => { if (y > x) pairs.push([x, y]); });
  return pairs;                                   //@ end
}
` } }],
}
