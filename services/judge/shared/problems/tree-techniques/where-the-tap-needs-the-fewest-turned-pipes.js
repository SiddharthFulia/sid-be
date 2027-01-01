// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
function walk(pipes, start = 0) {
  const n = pipes.length + 1, links = range(0, n).map(() => []), back = Array(n).fill(-1), against = Array(n).fill(false), met = Array(n).fill(false), order = [start]
  for (const [a, b] of pipes) { links[a]?.push([b, false]); links[b]?.push([a, true]) }
  met[start] = true
  for (const v of order) for (const [w, wrong] of links[v]) if (!met[w]) { met[w] = true; back[w] = v; against[w] = wrong; order.push(w) }
  return { n, links, back, against, order }
}
export default {
  level: 'medium',
  sections: ['advanced-graphs'],
  call: {
    name: 'bestTaps',
    takes: { pipes: { type: 'int[][]', label: 'Pipes: water runs from, to', min: 0, max: 99999, least: 0, upTo: 99999, most: 8 } },
    gives: 'int[]',
    valid({ pipes }) {
      const n = pipes.length + 1
      if (pipes.some((p) => p.length !== 2)) return 'Each pipe joins two beds.'
      if (pipes.some((p) => p.some((v) => v >= n))) return `With ${many(n - 1, 'pipe')} there are only the beds 0 to ${n - 1}.`
      if (walk(pipes).order.length < n) return 'The pipes form a circle somewhere, or a bed is not joined to the others.'
      return undefined
    },
  },
  examples: [
    { in: { pipes: [[2, 0], [5, 2], [2, 4], [6, 2], [7, 4], [7, 3], [7, 1]] }, out: [5, 6], why: 'With the tap at bed 5 two pipes are wrong: the one from 6 to 2 and the one from 7 to 4. At bed 6 there are two as well, from 5 to 2 and from 7 to 4. Every other bed needs three or more.' },
    { in: { pipes: [[4, 2], [2, 0], [4, 5], [1, 3], [5, 1]] }, out: [4], why: 'From bed 4 the water reaches everything already, and no pipe has to be turned.' },
    { in: { pipes: [[1, 5], [4, 2], [0, 5], [2, 3], [5, 2]] }, out: [0, 1], why: 'All water runs towards bed 3. With the tap at 0 or 1 two pipes are wrong, at 4 or 5 there are three, and at 2 and 3 even more.' },
  ],
  hidden: [
    { name: 'One bed without a pipe', in: { pipes: [] }, breaks: 'Code that begins with the first pipe. There is none, and the tap goes to bed 0.' },
    { name: 'One pipe', in: { pipes: [[1, 0]] }, breaks: 'Counting in the wrong direction. The water runs from 1 to 0, so a tap at 1 needs no work, at 0 it does.', catches: ['Counts one more where it is one less'] },
    { name: 'A beginning that is not good', in: { pipes: [[0, 1], [1, 2], [3, 2], [3, 4]] }, breaks: 'Taking every bed into which no pipe leads. These are 0 and 3, but at bed 3 two pipes are wrong and at bed 0 only one.', catches: ['Takes every bed into which no pipe leads'] },
    { name: 'Everything runs away', in: { pipes: [[3, 1], [3, 0], [0, 4], [3, 2]] }, breaks: 'Returning several beds though one is best. From bed 3 all pipes are right, and every other bed needs at least one turned.', catches: ['Counts one more where it is one less'] },
    { name: 'By turns in a row', in: { pipes: [[0, 1], [2, 1], [2, 3], [4, 3], [4, 5], [6, 5]] }, breaks: 'Returning only one of several best beds. At 0, 2, 4 and 6 the number is the same.', catches: ['Returns only the first one'] },
    { name: 'A thousand by chance', size: 1000, make: 'random', breaks: 'Rules by eye, for instance the bed with the most outgoing pipes. Here they nearly never hit all best beds.', catches: ['Takes the bed with the most pipes that lead away', 'Takes the bed from which the water gets farthest'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => ({ pipes: range(1, n).map((i) => [i, i - 1]) }), want: ({ pipes: { length } }) => [length], breaks: 'A walk through the whole garden for every bed, 10 billion steps. A recursion would go 100,000 beds deep.', catches: ['walk-from-every-bed', 'Counts one more where it is one less'] },
    { name: 'Largest size, all lead to one bed', size: 100000, make: (r, n) => ({ pipes: r.shuffle(range(1, n)).map((i) => [i, 0]) }), want: ({ pipes: { length } }) => range(1, length + 1), breaks: 'Going through all neighbours of bed 0 again for each of the others. And an answer with 99,999 beds.', catches: ['walk-from-every-bed', 'Returns only the first one'] },
    { name: 'Largest size, by turns in a row', size: 100000, make: (r, n) => ({ pipes: range(1, n).map((i) => (i % 2 ? [i - 1, i] : [i, i - 1])) }), want: ({ pipes: { length } }) => range(0, length + 1).filter((i) => i % 2 === 0), breaks: 'A long row in which half of all beds are equally good. Too many walks again.', catches: ['walk-from-every-bed', 'Returns only the first one'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)); return { pipes: r.shuffle(range(1, n).map((i) => { const p = [names[r.int(Math.max(0, i - 50), i - 1)], names[i]]; return r.chance(0.5) ? p : p.reverse() })) } }, breaks: 'Mixed numbers, arms of every length and directions by chance.', catches: ['walk-from-every-bed'] },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5), names = r.shuffle(range(0, n)), away = r.pick([0.2, 0.5, 0.5, 0.8])
    return { pipes: r.shuffle(range(1, n).map((i) => { const p = [names[r.int(near ? Math.max(0, i - 3) : 0, i - 1)], names[i]]; return r.chance(away) ? p : p.reverse() })) }
  },
  worst: (n) => ({ pipes: range(1, n).map((i) => (i % 3 ? [i - 1, i] : [i, i - 1])) }),
  approaches: [{ code: { js: `
function bestTaps(pipes) {
  const links = Array.from({ length: pipes.length + 1 }, () => []);
  for (const [a, b] of pipes) {
    links[a].push([b, 1]);
    links[b].push([a, -1]);
  }
  const more = links.map(() => 0);                //@ begin
  const waiting = [[0, -1]];
  for (const [v, back] of waiting) {
    for (const [w, change] of links[v]) {
      if (w === back) continue;
      more[w] = more[v] + change;                 //@ move
      waiting.push([w, v]);
    }
  }
  const least = more.reduce((a, b) => Math.min(a, b));       //@ end
  return more.flatMap((m, v) => (m === least ? [v] : []));   //@ end
}
` } }],
}
