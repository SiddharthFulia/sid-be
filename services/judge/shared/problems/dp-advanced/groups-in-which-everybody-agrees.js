// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const pairsOf = (r, guests, each) => r.shuffle(range(0, guests).flatMap((a) => range(0, a).filter((b) => each(a, b)).map((b) => (r.chance(0.5) ? [a, b] : [b, a]))))
const upTo21 = (n) => Math.max(1, Math.min(21, n))
export default {
  level: 'very hard',
  sections: ['bits', 'number-theory'],
  call: {
    name: 'countGuestLists',
    takes: {
      guests: { type: 'int', label: 'Guests', min: 1, max: 21, most: 4 },
      quarrels: { type: 'int[][]', label: 'Pairs who do not get along', min: 0, max: 20, least: 0, upTo: 210, most: 6 },
      evenings: { type: 'int', label: 'Evenings', min: 1, max: 1000, most: 3 },
    },
    gives: 'int',
    valid({ guests, quarrels }) {
      if (quarrels.some((pair) => pair.length !== 2 || pair[0] === pair[1])) return 'Pairs who do not get along: each pair needs two different guests.'
      if (quarrels.some((pair) => pair.some((g) => g >= guests))) return `Pairs who do not get along: the guests go from 0 to ${guests - 1}.`
      if (new Set(quarrels.map(([a, b]) => Math.min(a, b) * 32 + Math.max(a, b))).size < quarrels.length) return 'Pairs who do not get along: each pair comes only once.'
      return undefined
    },
  },
  examples: [
    { in: { guests: 4, quarrels: [[0, 2], [2, 3]], evenings: 2 }, out: 6, why: 'Guest 2 gets along with neither 0 nor 3. So 2 comes on one evening and the other two on the other one: 2 ways. Guest 1 can come on the first evening, on the second or on both: 3 ways. 2 · 3 = 6.' },
    { in: { guests: 2, quarrels: [[0, 1]], evenings: 3 }, out: 12, why: 'On each evening one of them comes or nobody. 6 ways have an evening without guests, in the other 6 one guest comes twice.' },
    { in: { guests: 3, quarrels: [], evenings: 2 }, out: 27, why: 'All get along. Each guest comes on the first evening, on the second or on both: 3 · 3 · 3.' },
    { in: { guests: 3, quarrels: [[0, 1], [0, 2], [1, 2]], evenings: 2 }, out: 0, why: 'Only one of the three can come on an evening, and there are two evenings.' },
  ],
  hidden: [
    { name: 'One guest, one evening', in: { guests: 1, quarrels: [], evenings: 1 }, breaks: 'Counting every way to fill the evening. The empty list is allowed, but then the only guest never comes.' },
    { name: 'One guest, three evenings', in: { guests: 1, quarrels: [], evenings: 3 }, breaks: 'Letting the guest come only once, or on all three evenings. Every choice but “never” counts, and that makes 7.', catches: ['Lets each guest come only once', 'Leaves no evening empty'] },
    { name: 'Two who never meet', in: { guests: 2, quarrels: [[0, 1]], evenings: 1 }, breaks: 'A quarrel that is noted with guest 0 only. When guest 1 is added, nobody knows of it any more.', catches: ['Notes a quarrel with one of the two only'] },
    { name: 'Three guests, three quarrels', in: { guests: 3, quarrels: [[1, 0], [2, 1], [0, 2]], evenings: 3 }, breaks: 'Taking away the ways without 0, without 1 and without 2, and stopping there. Ways that leave out two of them were taken away twice.', catches: ['Stops after the first subtraction'] },
    { name: 'Five in a ring', in: { guests: 5, quarrels: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]], evenings: 3 }, breaks: 'Thinking that two evenings are enough because everybody quarrels with only two others. A ring of five needs three.', catches: ['Lets each guest come only once', 'Notes a quarrel with one of the two only'] },
    { name: 'Everybody quarrels with guest 3', in: { guests: 4, quarrels: [[3, 0], [3, 1], [3, 2]], evenings: 4 }, breaks: 'Forgetting that evenings may stay empty or repeat a guest. The three others get along and can come in any mix.', catches: ['Lets each guest come only once', 'Leaves no evening empty', 'Stops after the first subtraction'] },
    { name: 'Two circles of friends', in: { guests: 6, quarrels: [[0, 1], [2, 0], [1, 2], [5, 4], [3, 5]], evenings: 4 }, breaks: 'Mixing up the two parts. Nobody of the first three quarrels with one of the last three, so the two counts are multiplied.', catches: ['Notes a quarrel with one of the two only', 'Stops after the first subtraction'] },
    { name: 'Two friends, eighteen evenings', in: { guests: 2, quarrels: [], evenings: 18 }, breaks: 'A remainder below 0. The ways without guest 1 end with larger digits than all ways together, so a million has to be added.', catches: ['Leaves a remainder below 0', 'Lets each guest come only once'] },
    { name: 'Three guests, nineteen evenings', in: { guests: 3, quarrels: [[0, 1]], evenings: 19 }, breaks: 'The same, after several subtractions. The sign may not be dropped either, 491,996 is wrong as well.', catches: ['Leaves a remainder below 0', 'Stops after the first subtraction'] },
    { name: 'Twelve guests, many quarrels', size: 12, make: (r, n) => { const guests = Math.min(12, n); return { guests, quarrels: pairsOf(r, guests, () => r.chance(0.6)), evenings: 5 } }, breaks: 'Ways that leave out many guests at once. Of twelve, up to eleven can be missing, and taking away only those without one of them is far off.', catches: ['Stops after the first subtraction'] },
    { name: 'All 21 get along', size: 21, make: (r, n) => ({ guests: upTo21(n), quarrels: [], evenings: 1000 }), want: ({ guests, evenings }) => Number(((2n ** BigInt(evenings) - 1n) ** BigInt(guests)) % 1000000n), breaks: 'Going through each set and all its parts. With 21 guests these are 10 billion pairs, and here every part is an allowed list.', catches: ['evening-by-evening', 'take-away-the-smaller-sets'] },
    { name: 'All 21 quarrel with each other', size: 21, make: (r, n) => ({ guests: upTo21(n), quarrels: pairsOf(r, upTo21(n), () => true), evenings: 1000 }), want: ({ guests, evenings }) => { let sum = 0n, choose = 1n; for (let j = 0; j <= guests; j++) { sum += (j % 2 ? -1n : 1n) * choose * BigInt(guests + 1 - j) ** BigInt(evenings); choose = (choose * BigInt(guests - j)) / BigInt(j + 1) } return Number(((sum % 1000000n) + 1000000n) % 1000000n) }, breaks: 'Going evening by evening. Only 22 lists are allowed, but there are a thousand evenings and two million sets.', catches: ['evening-by-evening', 'take-away-the-smaller-sets'] },
    { name: '21 guests, quarrels by chance', size: 21, make: 'random', breaks: 'The same number of pairs, whatever the quarrels are like: a table of sets does not get smaller when fewer lists are allowed.', catches: ['evening-by-evening', 'take-away-the-smaller-sets'] },
    { name: '21 guests in pairs who quarrel', size: 21, make: (r, n) => ({ guests: upTo21(n), quarrels: pairsOf(r, upTo21(n), (a, b) => a % 2 === 1 && b === a - 1), evenings: 7 }), want: ({ guests, evenings }) => Number(((3n ** BigInt(evenings) - 2n * 2n ** BigInt(evenings) + 1n) ** BigInt(guests >> 1)) * (guests % 2 ? 2n ** BigInt(evenings) - 1n : 1n) % 1000000n), breaks: 'Trying all lists for few evenings. Seven evenings are not many, but nearly 120,000 lists are allowed for each.', catches: ['evening-by-evening', 'take-away-the-smaller-sets'] },
  ],
  random: (r, n) => { const guests = n ? upTo21(n) : r.int(1, 4), often = r.pick([0.2, 0.5, 0.8]); return { guests, quarrels: pairsOf(r, guests, () => r.chance(n ? 0.25 : often)), evenings: n ? r.int(900, 1000) : r.int(1, 3) } },
  worst: (n) => ({ guests: upTo21(n), quarrels: [], evenings: 1000 }),
  approaches: [{ code: { js: `
function countGuestLists(guests, quarrels, evenings) {
  const size = 2 ** guests, foes = new Array(guests).fill(0);
  for (const [a, b] of quarrels) {
    foes[a] |= 1 << b;
    foes[b] |= 1 << a;
  }
  const lists = new Array(size).fill(1);       //@ one
  for (let g = 0; g < guests; g++) {
    const half = 1 << g;
    for (let set = 0; set < half; set++) {
      lists[half + set] = lists[set] + lists[set & ~foes[g]];   //@ double
    }
  }
  const known = new Array(size + 1).fill(-1);
  const ways = lists.map((count) => {
    if (known[count] >= 0) return known[count];
    let result = 1, base = count % 1000000;
    for (let left = evenings; left > 0; left >>= 1) {
      if (left & 1) result = (result * base) % 1000000;
      base = (base * base) % 1000000;
    }
    return (known[count] = result);            //@ power
  });
  for (let half = size / 2; half >= 1; half /= 2) {
    for (let set = 0; set < half; set++) ways[set] = ways[half + set] - ways[set];   //@ fold
  }
  return ((ways[0] % 1000000) + 1000000) % 1000000;   //@ end
}
` } }],
}
