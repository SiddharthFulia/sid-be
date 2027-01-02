// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const KINDS = 'BGPRWY'
const hang = (r, circles, n) => {
  const arrows = []
  for (const c of circles.split(' ')) { if (arrows.length + c.length > n) break; arrows.push(...[...c].map((from, i) => [from, c[(i + 1) % c.length]])) }
  const mixed = r.shuffle(arrows)
  return { now: mixed.map((a) => a[0]).join(''), plan: mixed.map((a) => a[1]).join('') }
}
const ONE_WAY = 'BYWR BYWGRP BYPWGR BYRPG BYPWG BYGRPW BYWR BYRP'
const TRIANGLES = `${'RGY GBW BRP '.repeat(4)}RG RG`
const THREES = 'BGY BRW PYR BGY BGY GPW BRW GPW PYR PYR BRW GPW PYR'
export default {
  level: 'very hard',
  sections: ['strings', 'backtracking'],
  call: {
    name: 'fewestSwaps',
    takes: {
      now: { type: 'string', label: 'How they hang now', least: 1, upTo: 40, most: 10, letters: 'RGBYWP', lettersSay: 'only the letters R, G, B, Y, W and P' },
      plan: { type: 'string', label: 'How they should hang', least: 1, upTo: 40, most: 10, letters: 'RGBYWP', lettersSay: 'only the letters R, G, B, Y, W and P' },
    },
    gives: 'int',
    valid: ({ now, plan }) => ([...now].sort().join('') === [...plan].sort().join('') ? undefined : 'Both texts need the same letters, each of them equally often.'),
  },
  examples: [
    { in: { now: 'RBWBPYGRG', plan: 'GRGWBRBPY' }, out: 6, why: 'Nine lanterns hang in a wrong place. Six swaps are enough if the right twins are chosen. Whoever always takes the first lantern that fits needs seven.' },
    { in: { now: 'PGWYWR', plan: 'WGPRWY' }, out: 2, why: 'Swap the pink one with the first white one, and the yellow one with the red one. The green one and the other white one stay where they are.' },
    { in: { now: 'WYW', plan: 'WYW' }, out: 0, why: 'Everything hangs as planned.' },
  ],
  hidden: [
    { name: 'One lantern', in: { now: 'P', plan: 'P' }, breaks: 'Making a swap before looking at the plan. There is nothing to swap with, and nothing is wrong.' },
    { name: 'A circle of four', in: { now: 'GWRY', plan: 'WRYG' }, breaks: 'Halving the number of wrong places. No single swap puts two of these four right, so three are needed.', catches: ['Believes that each swap puts two right'] },
    { name: 'The two ends', in: { now: 'YBBR', plan: 'RBBY' }, breaks: 'Moving lanterns only to the place beside them. That takes five steps, one swap of both ends is enough.', catches: ['Swaps neighbours only'] },
    { name: 'A twin that hangs right', in: { now: 'WYPYP', plan: 'PYWYP' }, breaks: 'Searching for a pink lantern from the right. The last one already hangs where it should.', catches: ['Takes the last lantern that fits'] },
    { name: 'The first one fits only half', in: { now: 'YRRB', plan: 'RBYR' }, breaks: 'Taking the first red lantern for the first place. The second one brings yellow home as well.', catches: ['Takes the first lantern that fits'] },
    { name: 'None for two at once', in: { now: 'PGWWR', plan: 'WWGRP' }, breaks: 'Looking one swap ahead. At the first place no swap puts two right, but the two white lanterns are not equally good.', catches: ['Puts two right if it can, else takes the first'] },
    { name: 'A triangle in the middle', in: { now: 'GBRPWGBYR', plan: 'YRPBGBWRG' }, breaks: 'Taking the circle red, green, blue because it is short. The six arrows around it make two more circles only if their neighbours are still there.', catches: ['Takes the shortest circles first'] },
    { name: 'Twenty lanterns', size: 20, make: 'random', breaks: 'Any rule that never looks further than the next swap. Twenty lanterns in six colours give it many chances to choose the wrong twin.', catches: ['Takes the first lantern that fits', 'Puts two right if it can, else takes the first'] },
    { name: 'Forty lanterns, by chance', size: 40, make: 'random', want: () => 19, breaks: 'Keeping all texts that come up. There are many millions of them before the plan is among them.', catches: ['ring-by-ring', 'Takes the first lantern that fits'] },
    { name: 'Forty lanterns, no direct swaps', size: 40, make: (r, n) => hang(r, ONE_WAY, n), want: () => 28, breaks: 'Hoping for swaps that put two right. At the beginning there is none, and the circles can be chosen in thousands of ways.', catches: ['ring-by-ring'] },
    { name: 'Forty lanterns, triangles', size: 40, make: (r, n) => hang(r, TRIANGLES, n), want: () => 26, breaks: 'Taking the first circle of three that turns up. Red, green and blue make one, and each time it is taken, three others fall apart.', catches: ['ring-by-ring', 'Takes the shortest circles first'] },
    { name: 'Thirty-nine lanterns, only threes', size: 39, make: (r, n) => hang(r, THREES, n), want: () => 26, breaks: 'Rolling a die for the twins and keeping the best of a hundred tries. Only about one try in five hundred finds all thirteen circles.', catches: ['ring-by-ring', 'Puts two right if it can, else takes the first'] },
    { name: 'Forty lanterns, two colours', size: 40, make: (r, n) => hang(r, 'RG '.repeat(20).trim(), n), want: () => 20, breaks: 'Keeping all texts that come up. With two colours every swap of a wrong pair is a good one, so nothing rules out any of the millions of texts.', catches: ['ring-by-ring'] },
    { name: 'Forty lanterns, one colour', size: 40, make: (r, n) => ({ now: 'B'.repeat(n), plan: 'B'.repeat(n) }), want: () => 0, breaks: 'Searching for a swap although the string is right from the start. All forty are blue.' },
  ],
  random(r, n = r.int(1, 8)) {
    const k = r.int(2, 6), now = range(0, n).map((i) => KINDS[n > 8 ? i % 6 : r.int(0, k - 1)])
    return { now: r.shuffle([...now]).join(''), plan: r.shuffle([...now]).join('') }
  },
  worst: (n) => { const at = range(0, n); return { now: at.map((i) => KINDS[i % 6]).join(''), plan: at.map((i) => KINDS[(n - 1 - i) % 6]).join('') } },
  approaches: [{ code: { js: `
function fewestSwaps(now, plan) {
  const k = 6, left = Array(k * k).fill(0), known = new Map();
  const place = (colour) => 'BGPRWY'.indexOf(colour);
  let arrows = 0, pairs = 0;
  for (let i = 0; i < now.length; i++) {
    if (now[i] === plan[i]) continue;
    left[place(now[i]) * k + place(plan[i])]++;        //@ arrow
    arrows++;                                          //@ arrow
  }
  for (let a = 0; a < k; a++) {
    for (let b = 0; b < a; b++) {
      const both = Math.min(left[a * k + b], left[b * k + a]);    //@ pair
      left[a * k + b] -= both;                         //@ pair
      left[b * k + a] -= both;                         //@ pair
      pairs += both;                                   //@ pair
    }
  }
  const most = () => {
    const key = left.join();
    if (known.has(key)) return known.get(key);
    const first = left.findIndex((count) => count > 0);
    if (first < 0) return 0;
    const start = Math.floor(first / k), used = Array(k).fill(false);
    let best = 0;
    const walk = (at) => {
      if (at === start) {
        const count = 1 + most();                      //@ circle
        best = Math.max(best, count);                  //@ best
        return;
      }
      used[at] = true;
      for (let to = 0; to < k; to++) {
        if (left[at * k + to] === 0 || used[to]) continue;
        left[at * k + to]--;
        walk(to);
        left[at * k + to]++;
      }
      used[at] = false;
    };
    left[first]--;                                     //@ first
    walk(first % k);                                   //@ first
    left[first]++;
    known.set(key, best);
    return best;
  };
  return arrows - pairs - most();                      //@ end
}
` } }],
}
