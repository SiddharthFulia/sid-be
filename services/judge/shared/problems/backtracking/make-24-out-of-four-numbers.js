// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function read(text) {
  const parts = text.match(/\d+|\S/g) ?? [], used = []
  let at = 0
  const fail = () => { throw new Error('no formula') }
  const one = () => {
    const part = parts[at++]
    if (part === '(') { const inside = sum(); if (parts[at++] !== ')') fail(); return inside }
    if (!/^\d+$/.test(part ?? '')) fail()
    used.push(+part)
    return [+part, 1]
  }
  const product = () => {
    let [p, q] = one()
    while (parts[at] === '*' || parts[at] === '/') { const sign = parts[at++], [r, t] = one(); if (sign === '*') { p *= r; q *= t } else { if (!r) fail(); p *= t; q *= r } }
    return [p, q]
  }
  function sum() {
    let [p, q] = product()
    while (parts[at] === '+' || parts[at] === '-') { const sign = parts[at++] === '+' ? 1 : -1, [r, t] = product(); p = p * t + sign * r * q; q *= t }
    return [p, q]
  }
  try { const value = sum(); return at === parts.length ? { value, used } : null } catch { return null }
}
function makes24(text, numbers) {
  const it = typeof text === 'string' ? read(text) : null, order = (list) => [...list].sort((a, b) => a - b).join()
  return !!it && it.value[0] === 24 * it.value[1] && order(it.used) === order(numbers)
}
export default {
  level: 'hard',
  sections: ['numbers'],
  call: {
    name: 'make24',
    takes: { numbers: { type: 'int[]', label: 'Four numbers', min: 1, max: 13, least: 4, upTo: 4, most: 4 } },
    gives: 'string',
  },
  same: (got, want, { numbers }) => (want === '' ? got === '' : makes24(got, numbers)),
  examples: [
    { in: { numbers: [12, 2, 5, 10] }, out: '2 * (12 + 5) - 10', why: '12 + 5 is 17, twice that is 34, and 10 less makes 24. All four numbers are used.' },
    { in: { numbers: [10, 5, 2, 5] }, out: '5 * (5 - 2 / 10)', why: 'There is no way without a fraction: 2 / 10 is 1/5, and 5 times 24/5 is 24.' },
    { in: { numbers: [9, 2, 9, 9] }, out: '', why: 'Nothing works, whatever you try. That is so for 458 of the 1,820 possible draws.' },
  ],
  hidden: [
    { name: 'Four times 1', in: { numbers: [1, 1, 1, 1] }, breaks: 'Dividing by 1 − 1. With fractions as two numbers, 0/0 looks like 24, because 0 is 24 times 0.', catches: ['Lets a division by 0 pass'] },
    { name: 'Eight thirds on the way', in: { numbers: [8, 3, 8, 3] }, breaks: 'Comparing decimals with 24 exactly. The only formula is 8 / (3 − 8 / 3), and rounded it gives a tiny bit less than 24.', catches: ['Compares decimals with exactly 24', 'Cuts off what is behind the point'] },
    { name: 'Two brackets side by side', in: { numbers: [5, 1, 3, 1] }, breaks: 'Going on from one intermediate result only. Here 24 needs two of them: (1 + 3) · (1 + 5).', catches: ['Sets brackets from the left only'] },
    { name: 'Another order', in: { numbers: [11, 9, 7, 1] }, breaks: 'Leaving the numbers where they are. 9 − 7 and 1 + 11 have to come together first.', catches: ['Keeps the order of the numbers'] },
    { name: 'The later minus the earlier', in: { numbers: [4, 9, 7, 11] }, breaks: 'Subtracting in one direction only. 24 is 7 · (9 − 4) − 11, and 9 was drawn after 4. The other way, 11 · (7 − 4) − 9, needs the same.', catches: ['Subtracts and divides one way only'] },
    { name: 'Two pairs', in: { numbers: [13, 6, 13, 6] }, breaks: 'Dividing 13 − 13 by 6 − 6. That is 0/0 again, and no formula with these numbers has the value 24.', catches: ['Lets a division by 0 pass'] },
    { name: '24 too early', in: { numbers: [3, 8, 11, 5] }, breaks: 'Stopping at 3 · 8 = 24 with 11 and 5 still on the table.', catches: ['Stops although numbers are left'] },
    { name: 'Brackets that matter', in: { numbers: [4, 10, 1, 1] }, breaks: 'Writing down the steps without brackets. 4 + 10 · (1 + 1) is 24, but 4 + 10 · 1 + 1 is 15.', catches: ['Leaves out the brackets'] },
    { name: 'Four times 13', in: { numbers: [13, 13, 13, 13] }, breaks: 'Forcing an answer. The largest numbers do not reach 24 in any way, so the text stays empty.', catches: ['Lets a division by 0 pass'] },
    { name: 'A larger fraction', in: { numbers: [7, 13, 9, 3] }, breaks: 'Dividing whole numbers. 9 · (7 − 13 / 3) needs the exact third, although 7 · 9 − 3 · 13 works without it.' },
    { name: 'One fraction, once', in: { numbers: [5, 1, 5, 5] }, breaks: 'Cutting off after the point: 1 / 5 becomes 0, and 5 · 5 is 25. Exact it is 5 · (5 − 1 / 5).', catches: ['Cuts off what is behind the point'] },
  ],
  random(r) {
    const a = r.int(1, 13), b = r.int(1, 13)
    return { numbers: r.chance(0.2) ? [a, b, a, b] : r.list(4, () => r.int(1, 13)) }
  },
  worst: () => ({ numbers: [13, 13, 13, 13] }),
  approaches: [{ code: { js: `
function joined([p, q, s], [r, t, u]) {
  const all = [                                            //@ join
    [p * t + r * q, q * t, \`(\${s} + \${u})\`],               //@ join
    [p * t - r * q, q * t, \`(\${s} - \${u})\`],
    [r * q - p * t, q * t, \`(\${u} - \${s})\`],
    [p * r, q * t, \`(\${s} * \${u})\`],
  ];
  if (r !== 0) all.push([p * t, q * r, \`(\${s} / \${u})\`]);
  if (p !== 0) all.push([r * q, t * p, \`(\${u} / \${s})\`]);
  return all;
}

function search(cards) {
  if (cards.length === 1) {
    const [top, bottom, text] = cards[0];                  //@ test
    return top === 24 * bottom ? text : '';                //@ test
  }
  for (let i = 0; i < cards.length; i++) {
    for (let j = 0; j < i; j++) {
      const rest = cards.filter((_, k) => k !== i && k !== j);   //@ pair
      for (const card of joined(cards[j], cards[i])) {     //@ pair
        const text = search([...rest, card]);              //@ pair
        if (text) return text;                             //@ back found
      }
    }
  }
  return '';                                               //@ none
}

function make24(numbers) {
  return search(numbers.map((x) => [x, 1, String(x)]));
}
` } }],
}
