// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const put = (text, i, letter) => text.slice(0, i) + letter + text.slice(i + 1)
const other = (r, letter, letters) => r.pick([...letters].filter((x) => x !== letter))
export default {
  level: 'medium',
  call: {
    name: 'oneLetterOff',
    takes: {
      names: { type: 'string[]', label: 'Names', least: 1, upTo: 5000, most: 5 },
      badges: { type: 'string[]', label: 'Badges', least: 1, upTo: 2000, most: 5 },
    },
    gives: 'bool[]',
    valid({ names, badges }) {
      const odd = [...names, ...badges].find((x) => !/^[a-z]{1,10}$/.test(x))
      if (odd !== undefined) return `“${odd}” is not allowed. Take 1 to 10 small letters from a to z.`
      if (new Set(names).size < names.length) return 'Every name may stand in the list only once.'
    },
  },
  examples: [
    { in: { names: ['mila', 'mina', 'nina', 'nino', 'tom'], badges: ['mimo', 'tom', 'tina'] }, out: [false, false, true], why: 'mimo has two wrong letters or more, whatever name you lay beside it. tom is a name itself, and no other one is close. tina becomes nina or mina by one letter.' },
    { in: { names: ['rose'], badges: ['rose', 'nose', 'ros', 'roses', 'nosy'] }, out: [false, true, false, false, false], why: 'Only nose has exactly one wrong letter. ros and roses have another length, and nosy has two wrong letters.' },
    { in: { names: ['ada', 'ida'], badges: ['ada', 'ida', 'eda'] }, out: [true, true, true], why: 'ada is one letter away from ida, and the other way round. eda is close to both.' },
  ],
  cases: [
    { name: 'A single letter', in: { names: ['a'], badges: ['a', 'b'] } },
    { name: 'A name that is close to another', in: { names: ['lena', 'lina', 'karl'], badges: ['lena', 'karl', 'lina'] } },
    { name: 'Beginning of a longer name', in: { names: ['rosemary', 'ann'], badges: ['nose', 'rosa', 'an', 'anna'] } },
    { name: 'Wrong letter in front and at the end', in: { names: ['paul', 'emma'], badges: ['saul', 'pauk', 'imma', 'emmy'] } },
    { name: 'Two letters swapped', in: { names: ['tom', 'leo'], badges: ['tmo', 'elo', 'lee'] } },
    { name: 'The right letter leads to a dead end', in: { names: ['bena', 'cara'], badges: ['bara', 'cena'] } },
    { name: 'Two faults in different names', in: { names: ['abcd', 'xycd'], badges: ['aycx', 'aycd', 'xbcd'] } },
    { name: 'Ten letters, wrong in the middle', in: { names: ['maximilian', 'bartholome'], badges: ['maxikilian', 'bartxxlome'] } },
    { name: 'The same badge twice', in: { names: ['ute', 'uwe'], badges: ['ule', 'ule', 'ulf'] } },
    { name: 'A single badge that is too short', in: { names: ['ada'], badges: ['ad'] } },
  ],
  large: [500, 5000],
  random(r, n) {
    const small = n === undefined, letters = small ? 'abc' : 'aeinrst'
    const names = [...new Set(r.list(n ?? r.int(2, 5), () => r.word(small ? r.int(1, 4) : r.int(4, 10), letters)))]
    const badges = r.list(small ? r.int(2, 5) : Math.min(n, 2000), () => {
      let x = r.pick(names)
      for (let faults = r.int(0, 2); faults > 0; faults--) { const i = r.int(0, x.length - 1); x = put(x, i, other(r, x[i], letters)) }
      return x
    })
    return { names, badges }
  },
  worst(n) {
    const name = (i, end) => LETTERS[i % 26] + LETTERS[Math.floor(i / 26) % 26] + LETTERS[Math.floor(i / 676) % 26] + 'berth' + end
    return { names: range(0, n).map((i) => name(i, 'ol')), badges: range(0, Math.min(n, 2000)).map((i) => name(i, i % 2 ? 'xy' : 'oy')) }
  },
  approaches: [{ code: { js: `
function oneLetterOff(names, badges) {
  const root = { kids: new Map(), end: false };
  for (const name of names) {
    let node = root;
    for (const letter of name) {
      if (!node.kids.has(letter)) node.kids.set(letter, { kids: new Map(), end: false });   //@ add
      node = node.kids.get(letter);
    }
    node.end = true;                             //@ mark
  }
  return badges.map((badge) => fits(root, badge, 0, false));
}

function fits(node, badge, i, slipped) {
  if (i === badge.length) return slipped && node.end;   //@ end
  const same = node.kids.get(badge[i]);
  if (same && fits(same, badge, i + 1, slipped)) return true;   //@ same
  if (slipped) return false;                     //@ stuck
  for (const [letter, child] of node.kids) {
    if (letter !== badge[i] && fits(child, badge, i + 1, true)) return true;   //@ slip
  }
  return false;                                  //@ none
}
` } }],
}
