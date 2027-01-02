// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const takes = (part, bead) => bead !== undefined && (part[0] === '.' || part[0] === bead)
export default {
  level: 'hard',
  sections: ['strings'],
  call: {
    name: 'chainFits',
    takes: {
      chain: { type: 'string', label: 'Chain', least: 1, upTo: 1000, most: 6, letters: 'rgbyw', lettersSay: 'only the beads r, g, b, y and w' },
      plan: { type: 'string', label: 'Plan', least: 1, upTo: 1000, most: 8, letters: 'rgbyw.*', lettersSay: 'only r, g, b, y, w, the point and the star' },
    },
    gives: 'bool',
    valid: ({ plan }) => (plan[0] === '*' || plan.includes('**') ? 'Plan: in front of a star there has to be a bead or a point.' : undefined),
  },
  examples: [
    { in: { chain: 'rrgb', plan: 'r*.r*b' }, out: true, why: 'Two red beads for the first r*, the green one for the point, no red bead for the second r*, and a blue one at the end.' },
    { in: { chain: 'yyy', plan: 'y*y' }, out: true, why: 'The star may take only two of the yellow beads, so that one is left for the last y.' },
    { in: { chain: 'wgw', plan: 'w*' }, out: false, why: 'The star repeats the white bead. It does not stand for a green one.' },
  ],
  hidden: [
    { name: 'A star for no bead', in: { chain: 'w', plan: 'g*w' }, breaks: 'Code that wants the bead before a star at least once.', catches: ['Lets the star stand for any beads', 'Wants the bead before a star at least once'] },
    { name: 'One star too few', in: { chain: 'yyb', plan: 'y*' }, breaks: 'Code that lets the star stand for any beads.', catches: ['Lets the star stand for any beads', 'Is content when the plan is at its end'] },
    { name: 'The point needs a bead', in: { chain: 'b', plan: 'b.' }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Any chain at all', in: { chain: 'gybw', plan: '.*' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Two beads must stay', in: { chain: 'ggg', plan: 'g*gg' }, breaks: 'Code that takes as many beads as possible and never gives one back.', catches: ['Takes as many beads as possible and never gives one back'] },
    { name: 'One bead is missing', in: { chain: 'gg', plan: 'ggg*g' }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Anything between two red ones', in: { chain: 'rbgbr', plan: 'r.*r' }, breaks: 'Code that takes as many beads as possible and never gives one back.', catches: ['Takes as many beads as possible and never gives one back'] },
    { name: 'Two stars with the same colour', in: { chain: 'yy', plan: 'y*y*' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The end is wrong', in: { chain: 'wgw', plan: '.*g' }, breaks: 'Code that is content when the plan is at its end.', catches: ['Is content when the plan is at its end'] },
    { name: 'Every part may be left out', in: { chain: 'b', plan: 'r*g*b*y*' }, breaks: 'Code that wants the bead before a star at least once, or that lets the star stand for any beads.', catches: ['Lets the star stand for any beads', 'Wants the bead before a star at least once'] },
    { name: 'Only a point', in: { chain: 'r', plan: '.' }, breaks: 'Code that looks for a star behind a sign although the plan ends there.' },
    { name: 'Random, size 1,000', size: 1000, make: 'random', breaks: 'Ways that are right but too slow. “Without and with, at each star” runs out of time here.', catches: ['without-and-with-each-star', 'Is content when the plan is at its end'] },
    { name: 'Hardest, size 1,000', size: 1000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Without and with, at each star” runs out of time here.', catches: ['without-and-with-each-star'] },
  ],
  random: (r, n) => {
    const chain = r.word(n ?? r.int(1, 6), n ? 'rgb' : r.pick(['rg', 'rgb'])), size = n ?? 8
    let plan = ''
    for (let i = 0; i < chain.length;) {
      if (r.chance(0.15)) plan += `${r.pick(['r', 'g', 'b'])}*`
      const x = r.chance(0.2) ? '.' : r.chance(n ? 0.0005 : 0.1) ? 'y' : chain[i]
      if (r.chance(0.35)) { plan += `${x}*`; const most = r.int(0, 3); for (let k = 0; k < most && (x === '.' || chain[i] === x); k++) i++ } else { plan += x; i++ }
    }
    plan = plan.slice(0, size)
    return { chain: n && plan.length === size ? chain.slice(0, Math.floor(n * 0.7)) : chain, plan }
  },
  worst: (n) => ({ chain: 'r'.repeat(n), plan: `${'r*'.repeat(Math.max(1, Math.floor(n / 2) - 1))}rg` }),
  approaches: [{ code: { js: `
function chainFits(chain, plan) {
  const starred = (j) => plan[j + 1] === '*';

  function put(places, j) {
    while (!places.has(j)) {
      places.add(j);
      if (starred(j)) j += 2;
    }
  }

  let places = new Set();
  put(places, 0);                                //@ begin
  for (const bead of chain) {
    const after = new Set();
    for (const j of places) {
      if (plan[j] !== '.' && plan[j] !== bead) continue;   //@ lift
      put(after, starred(j) ? j : j + 1);        //@ move
    }
    places = after;
  }
  return places.has(plan.length);                //@ end
}
` } }],
}
