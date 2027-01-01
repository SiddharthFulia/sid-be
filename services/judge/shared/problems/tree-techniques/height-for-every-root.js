// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`
const linksOf = (sees) => { const links = range(0, sees.length + 1).map(() => []); for (const [a, b] of sees) { links[a]?.push(b); links[b]?.push(a) } return links }
function burn(links, first) {
  const minutes = links.map(() => -1), from = links.map(() => -1), order = [first]
  minutes[first] = 0
  for (const v of order) for (const w of links[v]) if (minutes[w] < 0) { minutes[w] = minutes[v] + 1; from[w] = v; order.push(w) }
  return { minutes, from, order, last: order.at(-1) }
}
export default {
  level: 'hard',
  sections: ['dp-advanced'],
  call: {
    name: 'minutesUntilAllBurn',
    takes: { sees: { type: 'int[][]', label: 'See each other', min: 0, max: 19999, least: 0, upTo: 19999, most: 7 } },
    gives: 'int[]',
    valid({ sees }) {
      const n = sees.length + 1
      if (sees.some((s) => s.length !== 2)) return 'Each entry names two towers that see each other.'
      if (sees.some((s) => s.some((v) => v >= n))) return `With ${many(n - 1, 'pair')} there are only the towers 0 to ${n - 1}.`
      if (burn(linksOf(sees), 0).order.length < n) return 'The pairs form a circle somewhere, or leave out a tower. Exactly one way has to lead from each tower to each other one.'
      return undefined
    },
  },
  examples: [
    { in: { sees: [[5, 0], [1, 6], [0, 3], [4, 5], [6, 2], [1, 5], [7, 2]] }, out: [5, 3, 5, 6, 5, 4, 4, 6], why: 'Light the fire on tower 1: towers 5 and 6 burn after 1 minute, towers 0, 2 and 4 after 2, towers 3 and 7 after 3. So the answer for tower 1 is 3. If tower 3 is the first, its sign needs 6 minutes to tower 7.' },
    { in: { sees: [[3, 1], [0, 3], [2, 0]] }, out: [2, 3, 3, 2], why: 'Four towers in a row: 1, 3, 0, 2. From an outer one the sign has to go along the whole row, 3 minutes. From an inner one it runs both ways at once and needs 2.' },
    { in: { sees: [[3, 0], [3, 1], [3, 2]] }, out: [2, 2, 2, 1], why: 'All see tower 3. If it begins, all burn after 1 minute. From another tower the sign first has to go to tower 3, and that makes 2.' },
  ],
  cases: [
    { name: 'A single tower', in: { sees: [] } },
    { name: 'Two towers', in: { sees: [[1, 0]] } },
    { name: 'Tower 0 in the middle of a row', in: { sees: [[0, 1], [2, 0], [1, 3], [4, 2]] } },
    { name: 'A row of six, two towers in the middle', in: { sees: [[4, 2], [1, 3], [2, 1], [0, 4], [5, 3]] } },
    { name: 'Many towers are equally far out', in: { sees: [[0, 1], [0, 2], [0, 3], [1, 4], [2, 5], [2, 6], [3, 7]] } },
    { name: 'Both long arms begin at tower 1', in: { sees: [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [5, 6]] } },
    { name: 'A row of thirty', in: { sees: range(0, 29).map((i) => [i + 1, i]) } },
    { name: 'Everybody has two further out', in: { sees: range(1, 31).map((i) => [(i - 1) >> 1, i]) } },
  ],
  large: [2000, 19999],
  random(r, n) {
    const count = n === undefined ? r.int(0, 7) : n, near = r.chance(0.5), names = r.shuffle(range(0, count + 1))
    return { sees: r.shuffle(r.list(count, (i) => { const pair = [names[r.int(near ? Math.max(0, i - 2) : 0, i)], names[i + 1]]; return r.chance(0.5) ? pair : pair.reverse() })) }
  },
  worst: (n) => ({ sees: range(0, n).map((i) => [i, i + 1]) }),
  approaches: [{ code: { js: `
function minutesUntilAllBurn(sees) {
  const n = sees.length + 1, links = Array.from({ length: n }, () => []);
  for (const [a, b] of sees) {
    links[a].push(b);
    links[b].push(a);
  }

  function burn(first) {
    const minute = Array(n).fill(-1), burning = [first];
    minute[first] = 0;
    for (let k = 0; k < burning.length; k++) {
      const v = burning[k];
      for (const w of links[v]) {
        if (minute[w] >= 0) continue;
        minute[w] = minute[v] + 1;
        burning.push(w);
      }
    }
    return { minute, last: burning[burning.length - 1] };
  }

  const a = burn(0).last;                     //@ first
  const { minute: fromA, last: b } = burn(a); //@ second
  const fromB = burn(b).minute, answer = [];  //@ third
  for (let v = 0; v < n; v++) {
    answer.push(Math.max(fromA[v], fromB[v]));   //@ larger
  }
  return answer;                              //@ end
}
` } }],
}
