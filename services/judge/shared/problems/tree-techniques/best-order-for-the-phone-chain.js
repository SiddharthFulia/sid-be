// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
function walk(links, start = 0) {
  const back = links.map(() => -1), met = links.map(() => false), order = [start]
  met[start] = true
  for (const v of order) for (const w of links[v]) if (!met[w]) { met[w] = true; back[w] = v; order.push(w) }
  return { back, order }
}
const linksOf = (pairs) => { const links = range(0, pairs.length + 1).map(() => []); for (const [a, b] of pairs) { links[a]?.push(b); links[b]?.push(a) } return links }
const joined = (n, names, on) => range(1, n).map((i) => [names[on(i)], names[i]])
const rowTimes = (n) => range(0, n).map((i) => { const a = Math.max(i, n - 1 - i), b = Math.min(i, n - 1 - i); return b ? Math.max(a, b + 1) : a })
const bestOf = (times) => { const least = times.reduce((a, b) => Math.min(a, b)); return [least, ...times.flatMap((t, v) => (t === least ? [v] : []))] }
export default {
  level: 'hard',
  sections: ['sorting', 'greedy'],
  call: {
    name: 'phoneChain',
    takes: { numbers: { type: 'int[][]', label: 'Who knows whose number', min: 0, max: 99999, least: 0, upTo: 99999, most: 8 } },
    gives: 'int[]',
    valid({ numbers }) {
      const n = numbers.length + 1
      if (numbers.some((p) => p.length !== 2)) return 'Each pair needs two people.'
      if (numbers.some((p) => p.some((v) => v >= n))) return `With ${many(n - 1, 'pair')} there are only the people 0 to ${n - 1}.`
      if (walk(linksOf(numbers)).order.length < n) return 'The pairs form a circle somewhere, or somebody cannot be reached.'
      return undefined
    },
  },
  examples: [
    { in: { numbers: [[3, 0], [5, 3], [2, 4], [6, 3], [2, 5], [1, 3], [7, 2]] }, out: [4, 3, 5], why: 'Person 3 first calls 5 and then 0, 1 and 6, the last of them in minute 4. Meanwhile 5 calls 2 in minute 2, and 2 calls 4 and 7 in minutes 3 and 4. If 5 begins, 4 minutes are enough too. For all others it takes longer.' },
    { in: { numbers: [[2, 0], [3, 1], [1, 2], [3, 4]] }, out: [3, 1, 2, 3], why: 'Five people in a row: 0, 2, 1, 3, 4. Person 1 in the middle needs minute 1 for one side and minute 2 for the other. The last one hears it in minute 3. With 2 or 3 it also takes three minutes.' },
    { in: { numbers: [[1, 0]] }, out: [1, 0, 1], why: 'One call, and it does not matter who makes it.' },
  ],
  hidden: [
    { name: 'One person alone', in: { numbers: [] }, breaks: 'Code that takes the largest of no branches at all. There is nobody to call, so the answer is 0 minutes and person 0.' },
    { name: 'One in the middle of four', in: { numbers: [[2, 0], [2, 1], [3, 2], [2, 4]] }, breaks: 'Thinking that a neighbour who has nobody to call costs nothing. Four neighbours are four calls, one after the other.', catches: ['Calls all neighbours at once', 'Looks only at the two slowest branches'] },
    { name: 'The long arm comes last in the list', in: { numbers: [[0, 1], [0, 2], [0, 3], [3, 4], [4, 5]] }, breaks: 'Calling the neighbours in the order of the list. Person 3 has the longest way to go and has to be first.', catches: ['Calls in the order of the list', 'Calls the quickest branch first'] },
    { name: 'Two branches of equal length', in: { numbers: [[0, 1], [1, 2], [0, 3], [3, 4]] }, breaks: 'Only one of two equal branches can be called in the first minute. The other one is done a minute later.', catches: ['Calls all neighbours at once'] },
    { name: 'Many people who are quick', in: { numbers: [[0, 1], [0, 2], [2, 3], [1, 4], [4, 5], [3, 6], [6, 7], [3, 8], [7, 9], [8, 10], [5, 11]] }, breaks: 'Calling the branch with the most people first. Person 2 has six people behind 3 who need 3 minutes, and five behind 0 who stand in a row and need 4.', catches: ['Calls the branch with the most people first'] },
    { name: 'Sixty by chance', size: 60, make: 'random', breaks: 'Rules of thumb for the order. In a tree of this size there is nearly always a place where they fail.', catches: ['Calls in the order of the list', 'Calls the quickest branch first'] },
    { name: 'Three hundred by chance', size: 300, make: 'random', breaks: 'Any order but the best one, in a tree where many branches meet.', catches: ['Calls the quickest branch first', 'Calls the branch with the most people first'] },
    { name: 'Largest size, one who knows everybody', size: 100000, make: (r, n) => ({ numbers: r.shuffle(range(1, n)).map((i) => [0, i]) }), want: ({ numbers: { length } }) => [length, ...range(0, length + 1)], breaks: 'Sorting 99,999 neighbours again for each of them. Everybody can begin here, so the answer has 100,001 numbers.', catches: ['work-it-out-for-everybody'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => ({ numbers: range(1, n).map((i) => [i, i - 1]) }), want: ({ numbers: { length } }) => bestOf(rowTimes(length + 1)), breaks: 'A walk through all people for each of them, 10 billion steps. A recursion would go 100,000 people deep.', catches: ['work-it-out-for-everybody'] },
    { name: 'Largest size, arms of all lengths', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)), on = [0]; for (let arm = 1, i = 1; i < n; arm++) for (let k = 0; k < arm && i < n; k++, i++) on[i] = k ? i - 1 : 0; return { numbers: r.shuffle(joined(n, names, (i) => on[i])) } }, breaks: 'One person with more than 400 arms, from a single neighbour to a long row. Here the order decides, and so does everybody who is left out once.', catches: ['work-it-out-for-everybody'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)); return { numbers: r.shuffle(joined(n, names, (i) => (r.chance(0.3) ? Math.max(0, i - r.int(1, 30)) : Math.floor(i / r.int(2, 9))))) } }, breaks: 'Mixed numbers, many small branches and some long ones.', catches: ['work-it-out-for-everybody'] },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.4), names = r.shuffle(range(0, n))
    return { numbers: r.shuffle(joined(n, names, (i) => (near ? r.int(Math.max(0, i - 3), i - 1) : Math.floor(r.int(0, i - 1) / r.int(1, 3))))).map((p) => (r.chance(0.5) ? p : p.reverse())) }
  },
  worst: (n) => ({ numbers: range(1, n).map((i) => [(i - 1) >> 1, i]) }),
  approaches: [{ code: { js: `
function phoneChain(numbers) {
  const links = Array.from({ length: numbers.length + 1 }, () => []);
  for (const [a, b] of numbers) {
    links[a].push(b);
    links[b].push(a);
  }
  const back = links.map(() => -1), order = [0];
  for (const v of order) {
    for (const w of links[v]) {
      if (w === back[v]) continue;
      back[w] = v;
      order.push(w);
    }
  }
  const need = links.map(() => 0), above = links.map(() => 0), total = links.map(() => 0);     //@ begin
  for (let k = order.length - 1; k >= 0; k--) {
    const v = order[k];
    const times = links[v].filter((w) => w !== back[v]).map((w) => need[w]);
    times.sort((a, b) => b - a);
    times.forEach((t, i) => { need[v] = Math.max(need[v], t + i + 1); });        //@ need
  }
  for (const v of order) {
    const calls = links[v].map((w) => [w === back[v] ? above[v] : need[w], w]);
    calls.sort((a, b) => b[0] - a[0]);            //@ all
    const behind = Array(calls.length + 1).fill(0);
    for (let i = calls.length - 1; i > 0; i--) {
      behind[i] = Math.max(behind[i + 1], calls[i][0] + i);
    }
    calls.forEach(([t, w], i) => {
      if (w !== back[v]) above[w] = Math.max(total[v], behind[i + 1]); //@ out
      total[v] = Math.max(total[v], t + i + 1);   //@ total
    });
  }
  const fewest = total.reduce((a, b) => Math.min(a, b));     //@ end
  return [fewest].concat(links.map((_, v) => v).filter((v) => total[v] === fewest));           //@ end
}
` } }],
}
