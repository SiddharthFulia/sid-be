// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const balance = (people, lunches, payer) => { const more = Array(people).fill(0); lunches.forEach(([a, b], i) => { more[payer[i]]++; more[a + b - payer[i]]-- }); return more }
function wide(r, n) {
  const k = Math.max(0, (n - 2) >> 1), lunches = [...upTo(k).map((i) => [0, i + 1]), ...upTo(k).map((i) => [i + 1, k + 1]), ...upTo(k).map((i) => [k + 1, k + 2 + i])]
  return { people: n, lunches: r ? r.shuffle(lunches) : lunches }
}
function fair({ people, lunches }) {
  const near = upTo(people + 1).map(() => []), payer = [], used = []
  let count = lunches.length
  lunches.forEach(([a, b], i) => { near[a].push([b, i]); near[b].push([a, i]) })
  for (let p = 0; p < people; p++) if (near[p].length % 2) { near[p].push([people, count]); near[people].push([p, count++]) }
  for (let start = 0; start < people; start++) for (let here = start; near[here].length;) { const [other, i] = near[here].pop(); if (used[i]) continue; used[i] = true; payer[i] = here; here = other }
  return payer.slice(0, lunches.length)
}
export default {
  level: 'medium',
  sections: ['graph-search'],
  call: {
    name: 'whoPays',
    takes: {
      people: { type: 'int', label: 'People', min: 1, max: 100000, most: 7 },
      lunches: { type: 'int[][]', label: 'Lunches', min: 0, max: 99999, least: 0, upTo: 100000, most: 10 },
    },
    gives: 'int[]',
    valid({ people, lunches }) {
      for (const lunch of lunches) {
        if (lunch.length !== 2) return 'For each lunch there are two people, such as [0, 3].'
        if (lunch[0] === lunch[1]) return `Person ${lunch[0]} cannot go to lunch with themselves.`
        if (Math.max(...lunch) >= people) return `There is no person ${Math.max(...lunch)}. The last one is ${people - 1}.`
      }
    },
  },
  same(got, want, { people, lunches }) {
    if (!Array.isArray(got) || got.length !== lunches.length) return false
    for (let i = 0; i < got.length; i++) if (got[i] !== lunches[i][0] && got[i] !== lunches[i][1]) return false
    return balance(people, lunches, got).every((x) => Math.abs(x) <= 1)
  },
  examples: [
    { in: { people: 6, lunches: [[0, 1], [1, 2], [0, 3], [3, 2], [4, 2], [4, 5]] }, out: [1, 2, 0, 3, 4, 5], why: 'Persons 0, 1, 3 and 4 have two lunches each. They pay one and are invited to the other. Person 2 has three and is invited to two of them. Person 5 has only one and pays it.' },
    { in: { people: 5, lunches: [[1, 2], [3, 4], [1, 3]] }, out: [2, 3, 1], why: 'Person 1 is invited by 2 and pays for 3, and 3 pays for 4. Person 0 never goes along, and 0 and 0 are equal too.' },
    { in: { people: 2, lunches: [[0, 1], [0, 1], [1, 0]] }, out: [0, 1, 0], why: 'With three lunches one of the two has to pay twice. A difference of one is allowed.' },
  ],
  hidden: [
    { name: 'Nobody goes to lunch', in: { people: 1, lunches: [] }, breaks: 'Code that begins with the first lunch without asking if there is one.' },
    { name: 'One in the middle', in: { people: 6, lunches: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]] }, breaks: 'Letting the first one pay. Person 0 would pay five times.', catches: ['The one named first always pays'] },
    { name: 'Invited by everybody', in: { people: 5, lunches: [[1, 0], [2, 0], [3, 0], [4, 0]] }, breaks: 'Looking only for people who pay too much. Nobody does here, but person 0 never pays.', catches: ['Helps only those who pay too much'] },
    { name: 'Who has paid less so far', in: { people: 6, lunches: [[5, 2], [0, 4], [5, 0], [1, 3]] }, breaks: 'Choosing lunch after lunch by looking at the numbers so far. What seems fair at first cannot be mended later.', catches: ['Lets the one pay who has paid less so far'] },
    { name: 'Two groups and a loner', in: { people: 7, lunches: [[0, 1], [1, 2], [2, 0], [5, 4], [5, 6], [4, 6]] }, breaks: 'Going only where you get to from person 0. People 4, 5 and 6 never eat with that group.', catches: ['Goes only through the group of person 0'] },
    { name: 'Two with an odd number', in: { people: 6, lunches: [[5, 3], [1, 0], [1, 4], [2, 3], [2, 0], [4, 0], [3, 0], [4, 2], [1, 3], [1, 2]] }, breaks: 'Walking without thinking of the odd numbers. Then a walk ends somewhere else than it began, and a line stays open.', catches: ['Walks without evening out the odd numbers'] },
    { name: 'The same two again and again', in: { people: 3, lunches: [[0, 1], [1, 0], [0, 1], [1, 0], [0, 1], [2, 1]] }, breaks: 'Keeping one entry for every two people. They have five lunches, and each one needs somebody who pays.', catches: ['Leaves the lunches with the purse in the list'] },
    { name: 'Two rings that share a person', in: { people: 5, lunches: [[2, 0], [2, 1], [0, 1], [2, 3], [2, 4], [4, 3]] }, breaks: 'Letting somebody pay every second time by the order of the list only. The others need their turn too.', catches: ['The one named first pays every second time'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', want: fair, breaks: 'Going only through one group. There are some ten thousand of them, and many people never go along.', catches: ['Goes only through the group of person 0', 'Lets the one pay who has paid less so far'] },
    { name: 'Largest size, one eats with all', size: 100000, make: (r, n) => ({ people: n, lunches: r.shuffle(upTo(n - 1)).map((i) => [0, i + 1]) }), want: fair, breaks: 'Repairing one lunch after the other. Person 0 has 99,999 of them, and 50,000 repairs each look at all.', catches: ['one-repair-after-the-other', 'The one named first always pays'] },
    { name: 'Largest size, the two ends far apart', size: 66668, make: (r, n) => wide(r, n), want: fair, breaks: 'Searching the whole network for each repair. The ones who pay too little sit at its other end.', catches: ['one-repair-after-the-other', 'Leaves the lunches with the purse in the list'] },
    { name: 'Largest size, one long ring', size: 100000, make: (r, n) => ({ people: n, lunches: r.shuffle(upTo(n)).map((i) => (i < n >> 1 ? [i, (i + 1) % n] : [(i + 1) % n, i])) }), want: fair, breaks: 'A walk that calls itself for the next person. It goes 100,000 calls deep here.', catches: ['The one named first always pays', 'Lets the one pay who has paid less so far'] },
  ],
  random(r, n) {
    const people = n ?? r.int(1, 7), few = Math.max(1, people - r.int(0, 2))
    return { people, lunches: people < 2 || few < 2 ? [] : r.list(n ?? r.int(0, 10), () => { const a = r.int(0, few - 1), b = (a + r.int(1, few - 1)) % few; return [a, b] }) }
  },
  worst: (n) => wide(null, n),
  approaches: [{ code: { js: `
function whoPays(people, lunches) {
  const near = Array.from({ length: people + 1 }, () => []);
  lunches.forEach(([a, b], i) => {
    near[a].push([b, i]);
    near[b].push([a, i]);
  });
  let count = lunches.length;
  for (let p = 0; p < people; p++) {
    if (near[p].length % 2 === 1) {            //@ purse
      near[p].push([people, count]);
      near[people].push([p, count]);
      count++;
    }
  }
  const used = Array(count).fill(false);
  const payer = Array(lunches.length).fill(0);
  for (let start = 0; start < people; start++) {
    let here = start;
    while (near[here].length) {                //@ round
      const [other, i] = near[here].pop();
      if (used[i]) continue;
      used[i] = true;                          //@ walk
      if (i < lunches.length) payer[i] = here; //@ pay
      here = other;
    }
  }
  return payer;                                //@ end
}
` } }],
}
