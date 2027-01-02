// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const size = (rounds) => rounds.reduce((sum, walk) => sum + walk.length, 0)
const written = (row) => row.map((part) => (typeof part === 'string' ? part : `${part.sides ? `(${part.sides.map(written).join('|')})` : part.letter}${part.star ? '*' : ''}`)).join('')
const grow = (r, room, letters) => {
  const row = []
  while (room > 0 && (!row.length || r.chance(0.85))) {
    const star = room > 1 && r.chance(0.35)
    let part = { letter: r.pick([...letters]), star }
    if (room > 5 && r.chance(0.5)) {
      let left = room - 2 - star
      const sides = []
      for (let k = r.int(1, 3); k > 0 && left > 0; k--) { const side = r.chance(0.12) && sides.length ? [] : grow(r, r.int(1, Math.min(left, 60)), letters); sides.push(side); left -= written(side).length + 1 }
      part = { sides, star }
    }
    row.push(part)
    room -= written([part]).length
  }
  return row
}
const walked = (r, row, copies = 2) => row.map((part) => range(0, part.star ? r.int(0, copies) : 1).map(() => part.letter ?? walked(r, r.pick(part.sides), copies)).join('')).join('')
const spoiled = (r, walk, letters) => { const i = r.int(0, walk.length); return walk.slice(0, i) + r.pick([...letters, '']) + walk.slice(i + r.int(0, 1)) }
const QUICK = `
function roundsKeepToRule(rule, rounds) {
  const signs = '(' + rule + ').', end = signs.length - 1;  //@ begin
  const doors = Array.from(signs, () => []), open = [];   //@ begin
  for (let i = 0; i < end; i++) {
    let first = i;
    if (signs[i] === '(') {                               //@ open
      open.push([i]);                                     //@ open
      doors[i].push(i + 1);                               //@ open
    } else if (signs[i] === '|') {                        //@ bar
      const group = open[open.length - 1];                //@ bar
      doors[group[0]].push(i + 1);                        //@ bar
      group.push(i);                                      //@ bar
    } else if (signs[i] === ')') {                        //@ close
      const group = open.pop();                           //@ close
      first = group[0];                                   //@ close
      for (const bar of group.slice(1)) doors[bar].push(i);  //@ close
      doors[i].push(i + 1);                               //@ close
    }
    if (signs[i + 1] === '*') {                           //@ star
      doors[first].push(i + 1);                           //@ star
      doors[i + 1].push(first, i + 2);                    //@ star
    }
  }

  const spread = (spots) => {                             //@ start step
    const seen = new Uint8Array(end + 1);                 //@ start step
    for (const p of spots) seen[p] = 1;                   //@ start step
    for (const p of spots) {                              //@ start step
      for (const q of doors[p]) {                         //@ start step
        if (!seen[q]) { seen[q] = 1; spots.push(q); }     //@ start step
      }
    }
    return spots;                                         //@ start step
  };

  return rounds.map((walk) => {
    let now = spread([0]);                                //@ start
    for (const room of walk) {
      const there = now.filter((p) => signs[p] === room);  //@ step
      now = spread(there.map((p) => p + 1));              //@ step
    }
    return now.includes(end);                             //@ end
  });
}
`
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'design'],
  call: {
    name: 'roundsKeepToRule',
    takes: {
      rule: { type: 'string', label: 'Rule', least: 1, upTo: 300, most: 11, letters: 'a-z()|*', lettersSay: 'only small letters, brackets, bars and stars' },
      rounds: { type: 'string[]', label: 'Rounds', least: 1, upTo: 50, most: 5 },
    },
    gives: 'bool[]',
    valid({ rule, rounds }) {
      let open = 0
      for (let i = 0; i < rule.length; i++) {
        if (rule[i] === '(') open++
        if (rule[i] === ')' && --open < 0) return 'Rule: a bracket is closed that was never opened.'
        if (rule[i] === '*' && !/[a-z)]/.test(rule[i - 1] ?? '')) return 'Rule: a star needs a letter or a closed bracket before it.'
      }
      if (open) return 'Rule: a bracket is not closed.'
      if (rounds.some((walk) => !/^[a-z]*$/.test(walk))) return 'Rounds: only small letters from a to z.'
      if (size(rounds) > 20000) return 'Rounds: all together may have at most 20,000 letters.'
    },
  },
  examples: [
    { in: { rule: '(g|ck)*h', rounds: ['gckh', 'h', 'gcg'] }, out: [true, true, false], why: 'First g, then ck, then the h at the end. The star also allows no copy, so h alone is right. In the third round a g follows the c, where only k may come.' },
    { in: { rule: 'ab*|cd', rounds: ['abb', 'abab', 'cd', 'abd', 'a'] }, out: [true, false, true, false, true], why: 'The bar parts the whole rule: an a with any number of b, or c and d. The star repeats the b and not “ab”.' },
    { in: { rule: '(e|)x(yz*)*', rounds: ['x', 'exyzzy', 'eex', ''] }, out: [true, true, false, false], why: 'The empty side makes one e possible, but not two. Then yzz and y are two copies of the last bracket. The x must be there.' },
  ],
  hidden: [
    { name: 'A single room', in: { rule: 'm', rounds: ['m', '', 'mm', 'n'] }, breaks: 'Forgetting the empty round, or being content with the first m of two.', catches: ['Is content with a beginning that fits'] },
    { name: 'A star behind a letter', in: { rule: 'tu*', rounds: ['t', 'tuu', 'tutu'] }, breaks: 'Wanting at least one copy, or repeating “tu” as a whole.', catches: ['Wants at least one copy'] },
    { name: 'A star behind a bracket', in: { rule: '(pq)*r', rounds: ['pqpqr', 'r', 'pqqr', 'pqr'] }, breaks: 'Not knowing where the bracket began. Two copies of pq need the way back to the p.', catches: ['Forgets where the bracket began', 'Wants at least one copy'] },
    { name: 'A bar without brackets', in: { rule: 'kl|mn', rounds: ['kl', 'mn', 'kln', 'kmn'] }, breaks: 'Letting the bar choose between l and m only. It parts the whole rule.', catches: ['Lets the bar part only its neighbours'] },
    { name: 'Three sides', in: { rule: 'v(a|e|o)w', rounds: ['vaw', 'vew', 'vow', 'vw'] }, breaks: 'Losing the side in the middle. With e the round is right as well.', catches: ['Loses a side between two bars'] },
    { name: 'Nothing on one side', in: { rule: 'f(|oo|u)l', rounds: ['fl', 'fool', 'ful', 'fol'] }, breaks: 'Taking an empty side for a mistake, or leaving it out.', catches: ['Loses a side between two bars'] },
    { name: 'The star must give something back', in: { rule: 's*(st|s)', rounds: ['ssst', 'ss', 's', 'st', 't'] }, breaks: 'Letting the star take every s. Then none is left for the last part.', catches: ['Lets the star take all it can'] },
    { name: 'A star over something empty', in: { rule: '(a*|b)*c', rounds: ['aabac', 'c', 'bb'] }, breaks: 'Going round for ever: a copy of the bracket can be empty, and then another one, and another one.', catches: ['Follows only one door'] },
    { name: 'Stars inside stars', in: { rule: '((ab*)*c)*', rounds: ['abbacc', '', 'ababb', 'cabc'] }, breaks: 'Going back to the wrong bracket. The inner star repeats ab*, the outer one all of it with the c.', catches: ['Forgets where the bracket began'] },
    { name: '60 signs by chance', size: 60, make(r, n) { const row = grow(r, n, 'abc'); return { rule: written(row), rounds: range(0, 20).map((k) => { const walk = walked(r, row).slice(0, 60); return k % 3 ? walk : spoiled(r, walk, 'abc') }) } }, breaks: 'Any slip with brackets in brackets, bars in brackets or stars over both.' },
    { name: 'Largest size, two equal sides', size: 20000, make: (r, n) => ({ rule: '(a|a)*b', rounds: ['a'.repeat(n - (n >> 1)), `${'a'.repeat(Math.max(0, (n >> 1) - 1))}b`] }), breaks: 'Trying one way after the other. For each a there are two sides, and no choice of them helps, because the b is missing.' },
    { name: 'Largest size, 99 stars in each other', size: 20000, make: (r, n) => { const deep = Math.min(99, n); return { rule: `${'('.repeat(deep)}a${')*'.repeat(deep)}`, rounds: ['a'.repeat(n - (n >> 1)), `${'a'.repeat(Math.max(0, (n >> 1) - 1))}b`, ''] } }, want: ({ rounds }) => rounds.map((walk) => !walk.includes('b')), breaks: 'Following the doors without marking the spots. 99 stars lead into each other and back again, so without marks the walk never ends.', near: ['where-each-part-may-end: python, js, cpp'] },
    { name: 'Largest size, three stars, one letter', size: 20000, make: (r, n) => ({ rule: '((a*b|a)*c|a)*', rounds: ['a'.repeat(n - (n >> 1)), `${'a'.repeat(Math.max(0, (n >> 1) - 1))}b`] }), want: ({ rounds }) => rounds.map((walk) => !walk.slice(walk.lastIndexOf('c') + 1).includes('b')), breaks: 'Beginning a new copy at every place for each star. Three of them in each other make a third power of 10,000.', catches: ['where-each-part-may-end'] },
    { name: 'Largest size, 150 stars in a row', size: 20000, make: (r, n) => ({ rule: 'a*'.repeat(Math.min(150, n)), rounds: [`${'a'.repeat(n - 1)}b`] }), breaks: 'Following the doors from each spot anew for every star before it. Every one of the 150 stars is possible all the time.', near: ['where-each-part-may-end: cpp'] },
    { name: 'Largest size, 50 rounds', size: 20000, make(r, n) { const long = Math.max(1, Math.floor(n / 50)), rule = `(a|b)*a${'(a|b)'.repeat(Math.min(58, long >> 1))}`; return { rule, rounds: range(0, Math.min(50, n)).map(() => r.word(long, 'ab')) } }, breaks: 'Writing down beforehand what every set of spots leads to. Here the 59th letter from the end has to be an a, and there are 2 to the power of 59 sets.' },
  ],
  random(r, n = r.int(1, 10)) {
    const letters = r.pick(['ab', 'ab', 'abc']), row = grow(r, Math.min(n, 300), letters), most = n > 10 ? 400 : 7
    return { rule: written(row), rounds: range(0, r.int(1, 5)).map(() => { const walk = walked(r, row).slice(0, most); return r.chance(0.4) ? spoiled(r, walk, letters).slice(0, most) : walk }) }
  },
  approaches: [{ code: { js: QUICK } }],
}
