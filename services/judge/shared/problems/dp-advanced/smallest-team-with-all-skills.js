// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const spoken = (xs, last = 'and') => (xs.length < 2 ? xs.join() : `${xs.slice(0, -1).join(', ')} ${last} ${xs.at(-1)}`)
const people = (n) => (n === 1 ? '1 person' : `${n} people`)
export default {
  level: 'hard',
  sections: ['bits'],
  call: {
    name: 'smallestTeam',
    takes: {
      needed: { type: 'string', label: 'Needed skills', least: 1, upTo: 14, most: 4, letters: 'A-Z', lettersSay: 'a capital letter for each skill' },
      people: { type: 'string[]', label: 'Skills of each person', least: 1, upTo: 60, most: 6 },
    },
    gives: 'int',
    valid: ({ needed, people: words }) => (new Set(needed).size < needed.length ? 'Needed skills: each letter only once.'
      : words.some((w) => !w || new Set(w).size < w.length) ? 'Skills of each person: at least one letter, and none of them twice.'
        : words.some((w) => [...w].some((skill) => !needed.includes(skill))) ? `Skills of each person: only skills that are needed, so ${spoken([...needed], 'or')}.` : undefined),
  },
  examples: [
    { in: { needed: 'CDMR', people: ['DM', 'CD', 'MR', 'C', 'R'] }, out: 2, why: 'The second person brings C and D, the third one M and R. Nobody can do all four alone.' },
    { in: { needed: 'CDM', people: ['CD', 'DM', 'D'] }, out: 2, why: 'The first two have all three skills. Both know D, and that does no harm.' },
    { in: { needed: 'CDMR', people: ['CD', 'M', 'CM'] }, out: -1, why: 'Nobody can work the radio.' },
    { in: { needed: 'MR', people: ['M', 'R', 'MR'] }, out: 1, why: 'The third person can do both.' },
  ],
  hidden: [
    { name: 'One skill, one person', in: { needed: 'C', people: ['C'] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Everybody can do one thing only', in: { needed: 'CDMR', people: ['R', 'C', 'M', 'D'] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The best of all stays at home', in: { needed: 'ABCDEF', people: ['ABCD', 'ABE', 'CDF'] }, breaks: 'Code that always takes the person who brings the most missing skills.', catches: ['Always takes the person who brings the most missing skills'] },
    { name: 'Two people share two skills', in: { needed: 'CDMR', people: ['CDM', 'DMR'] }, breaks: 'Code that allows no skill to come up twice in the team.', catches: ['Allows no skill to come up twice in the team'] },
    { name: 'Somebody can do everything', in: { needed: 'CDMR', people: ['CD', 'MR', 'CDMR', 'D'] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'The same person applied three times', in: { needed: 'CDM', people: ['CD', 'CD', 'CD'] }, breaks: 'Code that returns the size of the largest set when a skill is missing.', catches: ['Returns the size of the largest set when a skill is missing'] },
    { name: 'Three in a ring', in: { needed: 'ABCDEF', people: ['ABC', 'CDE', 'EFA', 'B', 'D'] }, breaks: 'Code that allows no skill to come up twice in the team.', catches: ['Allows no skill to come up twice in the team'] },
    { name: 'Six skills, three pairs', in: { needed: 'ABCDEF', people: ['BC', 'DE', 'AB', 'CD', 'EF', 'FA'] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'One skill is missing among eight', in: { needed: 'ABCDEFGH', people: ['ABC', 'BCD', 'CDE', 'DEF', 'EFG', 'AG'] }, breaks: 'Code that returns the size of the largest set when a skill is missing.', catches: ['Returns the size of the largest set when a skill is missing'] },
    { name: 'Random, size 60', size: 60, make: 'random', breaks: 'Code that always takes the person who brings the most missing skills, or that allows no skill to come up twice in the team.', catches: ['Always takes the person who brings the most missing skills', 'Allows no skill to come up twice in the team'] },
    { name: 'Hardest, size 60', size: 60, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every team, small ones first” runs out of time here.', catches: ['every-team'] },
  ],
  random: (r, n) => {
    const all = 'ABCDEFGHIJKLMN', needed = all.slice(0, n ? Math.min(14, 6 + Math.floor(n / 3)) : r.pick([3, 4, 4])), size = n ?? r.int(1, 6)
    return { needed, people: r.list(size, () => r.shuffle([...needed]).slice(0, n ? r.int(1, 4) : r.pick([1, 2, 2, 3])).sort().join('')) }
  },
  worst: (n) => {
    const needed = 'ABCDEFGHIJKLMN'.slice(0, Math.min(14, n)), s = needed.length
    return { needed, people: upTo(n).map((i) => [...new Set([i % s, (i * 5 + Math.floor(i / s) * 3 + 1) % s])].sort((a, b) => a - b).map((k) => needed[k]).join('')) }
  },
  approaches: [{ code: { js: `
function smallestTeam(needed, people) {
  const full = 2 ** needed.length - 1;
  const persons = people.map((word) => {
    let skills = 0;
    for (const skill of word) skills += 2 ** needed.indexOf(skill);
    return skills;
  });
  const fewest = Array(full + 1).fill(-1);
  fewest[0] = 0;                                         //@ start
  const sets = [0];
  for (let next = 0; next < sets.length; next++) {
    const have = sets[next];
    for (const skills of persons) {
      const both = have | skills;                        //@ join
      if (fewest[both] >= 0) continue;
      fewest[both] = fewest[have] + 1;                   //@ new
      if (both === full) return fewest[both];            //@ done
      sets.push(both);
    }
  }
  return -1;                                             //@ none
}
` } }],
}
