// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'very hard',
  sections: ['dp-advanced'],
  call: {
    name: 'countRibbons',
    takes: {
      stripes: { type: 'int', label: 'Stripes', min: 1, max: 5000, most: 6 },
      colours: { type: 'string', label: 'Colours', least: 1, upTo: 26, most: 3, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      mark: { type: 'string', label: 'Mark', least: 1, upTo: 20, most: 4, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'int',
    valid({ colours, mark }) {
      if (new Set(colours).size < colours.length) return 'Colours: each letter may stand there only once.'
      const odd = [...mark].find((x) => !colours.includes(x))
      if (odd) return `Mark: ${odd} is not among the colours.`
    },
  },
  examples: [
    { in: { stripes: 4, colours: 'rb', mark: 'rbr' }, out: 12, why: 'There are 16 ribbons with 4 stripes. Four of them show the mark: rbrr, rbrb, rrbr and brbr.' },
    { in: { stripes: 3, colours: 'rb', mark: 'rr' }, out: 5, why: 'Of the 8 ribbons only rrr, rrb and brr have two red stripes side by side.' },
    { in: { stripes: 3, colours: 'rb', mark: 'rb' }, out: 4, why: 'The mark has two stripes again, but now one ribbon less is allowed: rbr, rbb, rrb and brb show it. The mark “rr” stands twice in rrr, so its copies need fewer ribbons.' },
    { in: { stripes: 2, colours: 'rbg', mark: 'gb' }, out: 8, why: 'With three colours there are 9 ribbons of 2 stripes. Only gb itself is forbidden.' },
  ],
  hidden: [
    { name: 'One stripe, one ribbon left', in: { stripes: 1, colours: 'rb', mark: 'r' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'A single stripe is the mark', in: { stripes: 4, colours: 'rbg', mark: 'b' }, breaks: 'Code that subtracts each place of the mark, also when it is there twice.', catches: ['Subtracts each place of the mark, also when it is there twice', 'Forbids the mark only at the end of the ribbon'] },
    { name: 'Only one colour', in: { stripes: 5, colours: 'r', mark: 'rr' }, breaks: 'Code that subtracts each place of the mark, also when it is there twice.', catches: ['Subtracts each place of the mark, also when it is there twice'] },
    { name: 'One colour, mark longer than the ribbon', in: { stripes: 3, colours: 'r', mark: 'rrrr' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'The mark is the whole ribbon', in: { stripes: 4, colours: 'rb', mark: 'rrbb' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A mark with 20 stripes', in: { stripes: 5, colours: 'rb', mark: 'rbrbrbrbrbrbrbrbrbrb' }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'The mark overlaps itself', in: { stripes: 6, colours: 'rb', mark: 'rbrb' }, breaks: 'Code that goes back to 0 after every stripe that does not fit.', catches: ['Subtracts each place of the mark, also when it is there twice', 'Goes back to 0 after every stripe that does not fit', 'Forbids the mark only at the end of the ribbon'] },
    { name: 'A wrong stripe that still helps', in: { stripes: 6, colours: 'rb', mark: 'rrbr' }, breaks: 'Code that forbids the mark only at the end of the ribbon.', catches: ['Goes back to 0 after every stripe that does not fit', 'Forbids the mark only at the end of the ribbon'] },
    { name: 'All 26 colours', in: { stripes: 2, colours: 'abcdefghijklmnopqrstuvwxyz', mark: 'zz' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'More than five digits', in: { stripes: 17, colours: 'rb', mark: 'rbrrbrrbr' }, breaks: 'Code that gives the whole number and not its last five digits.', catches: ['Subtracts each place of the mark, also when it is there twice', 'Goes back to 0 after every stripe that does not fit', 'Forbids the mark only at the end of the ribbon', 'Gives the whole number and not its last five digits'] },
    { name: 'Random, size 5,000', size: 5000, make: 'random', breaks: 'Ways that are right but too slow. “Weave every ribbon and look at it” does not get through here.', catches: ['weave-them-all', 'Subtracts each place of the mark, also when it is there twice', 'Goes back to 0 after every stripe that does not fit', 'Forbids the mark only at the end of the ribbon', 'Gives the whole number and not its last five digits'] },
    { name: 'Hardest, size 5,000', size: 5000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Weave every ribbon and look at it” does not get through here.', catches: ['weave-them-all', 'Subtracts each place of the mark, also when it is there twice', 'Forbids the mark only at the end of the ribbon'] },
  ],
  random(r, n = r.int(1, 6)) {
    const big = n > 6, a = big ? r.int(2, 4) : r.int(1, 3), colours = r.shuffle([...'rbgy']).slice(0, a).join('')
    const long = big ? r.int(2, [0, 0, 9, 6, 4][a]) : r.int(1, 4), piece = r.word(r.int(1, long), colours)
    return { stripes: n, colours, mark: r.chance(0.5) ? r.word(long, colours) : piece.repeat(long).slice(0, long) }
  },
  worst: (n) => ({ stripes: n, colours: 'rb', mark: 'rrrrrrrrr' }),
  approaches: [{ code: { js: `
function countRibbons(stripes, colours, mark) {
  const m = mark.length, after = [];
  for (let k = 0; k < m; k++) {
    after.push([]);
    for (const colour of colours) {
      const ribbon = mark.slice(0, k) + colour;
      let fit = k + 1;
      while (!ribbon.endsWith(mark.slice(0, fit))) fit--;
      after[k].push(fit);                                      //@ rule
    }
  }

  let counts = new Array(m).fill(0);
  counts[0] = 1;                                               //@ begin
  for (let i = 0; i < stripes; i++) {
    const fresh = new Array(m).fill(0);
    for (let k = 0; k < m; k++) {
      for (const fit of after[k]) {
        if (fit < m) fresh[fit] = (fresh[fit] + counts[k]) % 100000;   //@ move
      }
    }
    counts = fresh;
  }
  return counts.reduce((sum, count) => sum + count, 0) % 100000;   //@ end
}
` } }],
}
