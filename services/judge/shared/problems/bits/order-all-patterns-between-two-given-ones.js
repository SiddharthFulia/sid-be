// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (n) => Array.from({ length: n }, (_, i) => i)
const isShow = (got, n, first, last) => Array.isArray(got) && got.length === 2 ** n && got[0] === first && got.at(-1) === last && got.every((x, i) => Number.isInteger(x) && x >= 0 && x < 2 ** n && (!i || Math.clz32(x ^ got[i - 1]) === 31 - Math.log2(x ^ got[i - 1]))) && new Set(got).size === got.length
function apart(r, n, many) {
  const first = r.int(0, 2 ** n - 1)
  return { spots: n, first, last: r.shuffle(range(n)).slice(0, many).reduce((x, k) => x ^ (1 << k), first) }
}
export default {
  level: 'very hard',
  sections: ['graph-search', 'dp-advanced'],
  call: {
    name: 'lightShow',
    takes: {
      spots: { type: 'int', label: 'Spotlights', min: 1, max: 17, most: 4 },
      first: { type: 'int', label: 'First pattern', min: 0, max: 131071, most: 15 },
      last: { type: 'int', label: 'Last pattern', min: 0, max: 131071, most: 15 },
    },
    gives: 'int[]',
    valid: ({ spots, first, last }) => (Math.max(first, last) < 2 ** spots ? undefined : `With so few spotlights the patterns have the numbers 0 to ${2 ** spots - 1}.`),
  },
  same: (got, want, { spots, first, last }) => (want.length ? isShow(got, spots, first, last) : Array.isArray(got) && got.length === 0),
  examples: [
    { in: { spots: 3, first: 5, last: 2 }, out: [5, 7, 3, 1, 0, 4, 6, 2], why: 'In base two: 101, 111, 011, 001, 000, 100, 110, 010. All eight patterns are there, and only one place changes each time. Other orders are right too.' },
    { in: { spots: 3, first: 4, last: 6 }, out: [4, 5, 1, 0, 2, 3, 7, 6], why: 'From 100 to 110 it would be a single step, but the other six patterns have to be shown in between.' },
    { in: { spots: 2, first: 3, last: 0 }, out: [], why: 'From 11 one switch leads to 01 or 10, and from there to 00 or back. But 00 may only come last, and then one pattern is missing.' },
  ],
  hidden: [
    { name: 'One spotlight', in: { spots: 1, first: 1, last: 0 }, breaks: 'A split that needs at least two lights. Here the whole show is the two given patterns.' },
    { name: 'Begins and ends alike', in: { spots: 2, first: 2, last: 2 }, breaks: 'Leaving out the question whether it can work. Each pattern comes once, so the show cannot come back to its beginning.', catches: ['Forgets to ask whether it can work'] },
    { name: 'Two lights differ', in: { spots: 3, first: 4, last: 7 }, breaks: 'Asking whether the numbers are even or odd. 4 and 7 look fine that way, but what counts is how many lights are on: one and three.', catches: ['Looks at the numbers, not at the lights', 'Forgets to ask whether it can work'] },
    { name: 'Both numbers even', in: { spots: 3, first: 6, last: 4 }, breaks: 'The same mistake the other way round. 6 and 4 are both even, and still there is a show, because one light differs.', catches: ['Looks at the numbers, not at the lights', 'Takes the usual row from the first pattern'] },
    { name: 'Light 0 is on at both ends', in: { spots: 4, first: 9, last: 13 }, breaks: 'Splitting at a light that is on in both patterns. Then the last pattern lies in the first half and is shown too early.', catches: ['Splits at a light without a look at it', 'Takes the usual row from the first pattern'] },
    { name: 'Three of four differ', in: { spots: 4, first: 2, last: 9 }, breaks: 'Knowing only shows whose ends lie side by side. Three lights differ here, and there is an order all the same.', catches: ['Gives up when more than one light differs', 'Takes the usual row from the first pattern'] },
    { name: 'Everything differs', in: { spots: 5, first: 21, last: 10 }, breaks: 'Beginning the second half next to the first pattern. The first half ended somewhere else, so two lights would change at once.', catches: ['Begins the second half beside the first pattern', 'Gives up when more than one light differs'] },
    { name: 'Six lights, one differs', in: { spots: 6, first: 27, last: 59 }, breaks: 'A door between the halves that is not the end of the first one. There are five such doors on the way here.', catches: ['Begins the second half beside the first pattern'] },
    { name: 'Largest size, all lights differ', size: 17, make: (r, n) => { const k = Math.min(17, n) | 1; return { spots: Math.min(17, k), first: 0, last: 2 ** Math.min(17, k) - 1 } }, breaks: 'Searching with steps back. From all dark to all on, a search gets lost long before it has seen all 131,072 patterns.', catches: ['search-with-steps-back', 'Gives up when more than one light differs', 'Takes the usual row from the first pattern'] },
    { name: 'Largest size, one light differs', size: 17, make: (r, n) => { const k = Math.min(17, n); return { spots: k, first: 2 ** k - 1, last: 2 ** k - 1 - 16 } }, breaks: 'The usual row as it is. It ends where its slowest light is switched, and that has to be the light that differs.', catches: ['search-with-steps-back', 'Takes the usual row from the first pattern', 'Splits at a light without a look at it'] },
    { name: 'Largest size, by chance', size: 17, make: (r, n) => apart(r, Math.min(17, n), Math.min(n, 9) | 1), breaks: 'Any order that is right only for some pairs of patterns. Nine lights differ here, somewhere among the seventeen.', catches: ['search-with-steps-back', 'Begins the second half beside the first pattern', 'Splits at a light without a look at it'] },
    { name: 'Largest size, and impossible', size: 17, make: (r, n) => apart(r, Math.min(17, n), 4), want: () => [], breaks: 'Searching until nothing is left to try. Four lights differ, so there is no show, and only thinking finds that out in time.', catches: ['Forgets to ask whether it can work'] },
  ],
  random: (r, n = r.int(1, 4)) => { const spots = Math.min(17, n); return apart(r, spots, r.int(0, spots)) },
  approaches: [{ code: { js: `
function lightShow(spots, first, last) {
  let odd = 0, now = first;
  for (let x = first ^ last; x > 0; x &= x - 1) odd ^= 1;  //@ check
  if (!odd) return [];                           //@ no
  const show = [], free = [];
  for (let k = 0; k < spots; k++) free.push(1 << k);
  while (free.length > 1) {
    const at = free.findIndex((bit) => (now ^ last) & bit);  //@ split
    const split = free.splice(at, 1)[0];         //@ split
    show.push(now);                              //@ row
    for (let i = 1; i < 1 << free.length; i++) {
      const k = 31 - Math.clz32(i & -i);         //@ row
      now ^= free[k];                            //@ row
      show.push(now);                            //@ row
    }
    now ^= split;                                //@ door
  }
  show.push(now, last);                          //@ end
  return show;                                   //@ end
}
` } }],
}
