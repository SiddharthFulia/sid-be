// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const takes = (part, bead) => bead !== undefined && (part[0] === '.' || part[0] === bead)
const large = (s) => `${s[0] === 't' ? 'T' : s[0]}${s.slice(1)}`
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
  cases: [
    { name: 'A star for no bead', in: { chain: 'w', plan: 'g*w' } },
    { name: 'One star too few', in: { chain: 'yyb', plan: 'y*' } },
    { name: 'The point needs a bead', in: { chain: 'b', plan: 'b.' } },
    { name: 'Any chain at all', in: { chain: 'gybw', plan: '.*' } },
    { name: 'Two beads must stay', in: { chain: 'ggg', plan: 'g*gg' } },
    { name: 'One bead is missing', in: { chain: 'gg', plan: 'ggg*g' } },
    { name: 'Anything between two red ones', in: { chain: 'rbgbr', plan: 'r.*r' } },
    { name: 'Two stars with the same colour', in: { chain: 'yy', plan: 'y*y*' } },
    { name: 'The end is wrong', in: { chain: 'wgw', plan: '.*g' } },
    { name: 'Every part may be left out', in: { chain: 'b', plan: 'r*g*b*y*' } },
    { name: 'Only a point', in: { chain: 'r', plan: '.' } },
  ],
  large: [200, 1000],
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
