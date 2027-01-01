// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const some = (k, one) => (k === 1 ? `1 ${one}` : `${k} ${one}s`)
const cards = (r, k) => { const seen = new Set([0, 1000000000].slice(0, k)); while (seen.size < k) seen.add(r.int(1, 999999999)); return r.shuffle([...seen]) }
const row = (r, n, each, mix) => {
  const people = cards(r, n * (each - 1) + 1), clubs = range(0, n).map((c) => r.shuffle(people.slice(c * (each - 1), (c + 1) * (each - 1) + 1)))
  return { clubs: mix ? r.shuffle(clubs) : clubs, teller: people[0], listener: people.at(-1) }
}
export default {
  level: 'hard',
  sections: ['shortest-paths', 'hashing'],
  call: {
    name: 'fewestClubs',
    takes: {
      clubs: { type: 'int[][]', label: 'Members of each club', min: 0, max: 1000000000, least: 1, upTo: 10000, most: 7 },
      teller: { type: 'int', label: 'Who knows it', min: 0, max: 1000000000, most: 1000000000 },
      listener: { type: 'int', label: 'Who should hear it', min: 0, max: 1000000000, most: 1000000000 },
    },
    gives: 'int',
    valid({ clubs }) {
      if (clubs.some((members) => members.length === 0)) return 'Each club needs at least one member.'
      if (clubs.some((members) => new Set(members).size < members.length)) return 'Nobody can be in the same club twice.'
      if (clubs.reduce((sum, members) => sum + members.length, 0) > 100000) return 'All clubs together may have 100,000 entries at most.'
    },
  },
  examples: [
    { in: { clubs: [[35, 11, 24], [42, 35], [42, 58, 63], [70, 24], [63, 70, 89]], teller: 11, listener: 89 }, out: 3, why: 'In club 0 person 24 hears it, in club 3 person 70, and in club 4 person 89. The way by 35, 42 and 63 goes through four clubs.' },
    { in: { clubs: [[5, 6], [7, 8], [6, 9]], teller: 9, listener: 7 }, out: -1, why: 'From 9 the news gets to 6 and then to 5. Nobody of these three is in the club of 7 and 8.' },
    { in: { clubs: [[3, 4]], teller: 12, listener: 12 }, out: 0, why: 'This person knows it already, and it does not matter that 12 is in no club.' },
  ],
  hidden: [
    { name: 'One club with one member', in: { clubs: [[7]], teller: 7, listener: 7 }, breaks: 'Going to a club first and looking afterwards. That gives 1, although the news has nowhere to go.', catches: ['Forgets that both may be the same person'] },
    { name: 'The same person, in no club', in: { clubs: [[1, 2]], teller: 5, listener: 5 }, breaks: 'Looking for the clubs of person 5 and returning -1 as there are none. This person knows it already.', catches: ['Forgets that both may be the same person'] },
    { name: 'Nobody can tell the listener', in: { clubs: [[1, 2], [2, 3]], teller: 1, listener: 4 }, breaks: 'Expecting everybody to be in some club. Person 4 is in none, and the answer is -1.' },
    { name: 'Together in one club', in: { clubs: [[8, 2], [6, 2, 9]], teller: 9, listener: 6 }, breaks: 'Counting people instead of clubs. Two people know it in the end, but it went through one club.', catches: ['Counts people instead of clubs'] },
    { name: 'The clubs stand in a good order', in: { clubs: [[1, 2], [2, 3], [3, 4]], teller: 1, listener: 4 }, breaks: 'Going through the list once and letting the news run on at once. Everybody would know it after one round, but it takes three clubs.', catches: ['Lets the news run on in the same round'] },
    { name: 'The clubs stand in the worst order', in: { clubs: [[3, 4], [2, 3], [1, 2]], teller: 1, listener: 4 }, breaks: 'Going through the list only once. Club 0 meets first, and at that time nobody there knows anything.' },
    { name: 'Member of three clubs', in: { clubs: [[1, 2], [3, 9], [2, 3], [2, 8]], teller: 1, listener: 9 }, breaks: 'Keeping only one club for each person. 2 is in three of them, and only club 2 leads on.', catches: ['Keeps only one club for each person'] },
    { name: 'A long way and a short one', in: { clubs: [[1, 2, 3], [2, 4], [3, 4], [4, 5], [5, 9], [2, 9]], teller: 1, listener: 9 }, breaks: 'Following one trail to its end and believing it. By 3, 4 and 5 it takes more clubs than the two by 2.', catches: ['Takes the first trail that gets there'] },
    { name: 'Five clubs in a ring', in: { clubs: [[1, 2], [2, 9], [1, 3], [3, 4], [4, 9]], teller: 1, listener: 9 }, breaks: 'Going deep first. The trail by 3 and 4 gets to 9 as well, but it goes through three clubs instead of two.', catches: ['Takes the first trail that gets there'] },
    { name: 'The smallest and the largest number', in: { clubs: [[0, 1000000000]], teller: 1000000000, listener: 0 }, breaks: 'Taking the number 0 for nobody, as in `if (!listener)`. Person 0 is a member like all others.', catches: ['Counts people instead of clubs'] },
    { name: 'Largest size, by chance', size: 10000, make: 'random', breaks: 'Letting the news run on within one round. Here it makes a few rounds look like one or two.', catches: ['Lets the news run on in the same round'] },
    { name: 'Largest size, 10,000 clubs in a row', size: 10000, make: 'worst', want: ({ clubs }) => clubs.length, breaks: 'Asking all clubs again in every round. Each round reaches one more club, so there are 10,000 rounds with 100,000 looks each.', catches: ['round-by-round'] },
    { name: 'Largest size, everybody in one club', size: 100000, make: (r, n) => { const people = cards(r, n - 2); return { clubs: [people.slice(0, n >> 1), [people[0]], people.slice(n >> 1).concat(people[(n >> 1) - 1])], teller: people[0], listener: people.at(-1) } }, want: () => 2, breaks: 'Linking each member with each other one. A club of 50,000 would make more than a billion links.', catches: ['Counts people instead of clubs'] },
    { name: 'Largest size, one person in all clubs', size: 10000, make: (r, n) => { const people = cards(r, 9 * n + 1); return { clubs: range(0, n).map((c) => [people[9 * n], ...people.slice(9 * c, 9 * c + 9)]), teller: people[0], listener: people[9 * (n >> 1)] } }, want: () => 2, breaks: 'Linking clubs that share a member. One person is in all 10,000, so each club is linked with each other: 50 million links.', catches: ['Keeps only one club for each person'] },
    { name: 'Largest size, nobody can help', size: 10000, make: (r, n, half = Math.max(1, n >> 1)) => { const one = row(r, half, 11, true), people = cards(r, 20), taken = new Set(one.clubs.flat()); return { clubs: [...one.clubs, ...range(0, n - half).map((c) => range(0, 9).map((i) => people[(c + i) % 20])).map((xs) => xs.filter((p) => !taken.has(p))).filter((xs) => xs.length)], teller: one.teller, listener: people[3] === one.teller ? people[4] : [...people].find((p) => !taken.has(p)) } }, want: () => -1, breaks: 'Waiting for a listener who never hears it. The news runs through 5,000 clubs, and then nobody new is left.', catches: ['round-by-round'] },
  ],
  random(r, n) {
    if (n) {
      const people = cards(r, n * 6), clubs = range(0, n).map(() => [...new Set(r.list(Math.min(10, people.length), () => r.pick(people)))])
      return { clubs, teller: clubs[0][0], listener: r.pick(clubs.at(-1)) }
    }
    const last = r.int(3, 12)
    return { clubs: range(0, r.int(1, 7)).map(() => [...new Set(r.ints(r.pick([1, 2, 2, 3, 3, 4]), 1, last))]), teller: r.int(1, last), listener: r.int(1, last) }
  },
  worst: (n) => ({ clubs: range(0, n).map((c) => range(0, 10).map((i) => (c === n - 1 && i === 9 ? 1000000000 : 9 * c + i))), teller: 0, listener: 1000000000 }),
  approaches: [{ code: { js: `
function fewestClubs(clubs, teller, listener) {
  if (teller === listener) return 0;             //@ same
  const clubsOf = new Map();
  clubs.forEach((members, c) => {
    for (const person of members) {
      if (!clubsOf.has(person)) clubsOf.set(person, []);
      clubsOf.get(person).push(c);               //@ index
    }
  });

  const known = new Set([teller]), entered = Array(clubs.length).fill(false);    //@ begin
  let ring = [teller];                           //@ begin
  for (let count = 1; ring.length > 0; count++) {    //@ round
    const later = [];
    for (const person of ring) {
      for (const c of clubsOf.get(person) ?? []) {
        if (entered[c]) continue;
        entered[c] = true;                       //@ enter
        for (const other of clubs[c]) {
          if (known.has(other)) continue;
          known.add(other);                      //@ tell
          later.push(other);                     //@ tell
          if (other === listener) return count;  //@ done
        }
      }
    }
    ring = later;                                //@ next
  }
  return -1;                                     //@ end
}
` } }],
}
