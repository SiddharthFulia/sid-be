// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const words = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : String(list[0]))
const letter = (g) => 'ABCDEF'[g]
const stations = (list) => `${list.length === 1 ? 'station' : 'stations'} ${words(list)}`
const SPOTS = [[0, 0.1], [1, 0], [2, 0.1], [1, 0.62], [2, 0.52], [0, 0.52]]
function map(n, gondolas, there, more = {}) {
  const lines = new Map()
  gondolas.forEach(([a, b], g) => { const key = `${Math.min(a, b)},${Math.max(a, b)}`; lines.set(key, [...(lines.get(key) ?? []), g]) })
  const ends = (g) => [Math.min(...gondolas[g].slice(0, 2)), Math.max(...gondolas[g].slice(0, 2))], now = more.now ?? [], tone = (list) => [...new Map(list.map((g) => [String(ends(g)), ends(g)])).values()]
  const on = tone(now), blue = tone(there).filter((e) => !on.some((x) => String(x) === String(e))), off = [...lines.keys()].map((k) => k.split(',').map(Number)).filter((e) => ![...on, ...blue].some((x) => String(x) === String(e)))
  return { nodes: range(0, n), edges: [...lines].map(([key, list]) => [...key.split(',').map(Number), list.map(letter).join('')]), pos: SPOTS.slice(0, n), paths: { now: on, pair: blue, gone: off }, tone: more.tone ?? {} }
}
export default {
  level: 'very hard',
  sections: ['graph-search'],
  call: {
    name: 'canRide',
    takes: {
      stations: { type: 'int', label: 'Stations', min: 2, max: 10000, most: 6 },
      hours: { type: 'int', label: 'Hours', min: 1, max: 10000, most: 8 },
      gondolas: { type: 'int[][]', label: 'Gondolas: [a, b, start, stop]', min: 0, max: 10000, least: 1, upTo: 10000, most: 6 },
      questions: { type: 'int[][]', label: 'Questions: [a, b, hour]', min: 0, max: 9999, least: 1, upTo: 10000, most: 4 },
    },
    gives: 'bool[]',
    valid({ stations: n, hours, gondolas, questions }) {
      for (const g of gondolas) {
        if (g.length !== 4) return 'Gondolas: each one needs four numbers, two stations, start and stop.'
        const [a, b, start, stop] = g
        if (Math.max(a, b) >= n) return `Gondolas: there is no station ${Math.max(a, b)}. The last one is ${n - 1}.`
        if (a === b) return `Gondolas: one goes from station ${a} to itself.`
        if (start >= stop) return `Gondolas: one starts in hour ${start} and stops in hour ${stop}. It has to run for an hour at least.`
        if (stop > hours) return `Gondolas: one runs until ${stop}, but the timetable has only ${hours} hours.`
      }
      for (const q of questions) {
        if (q.length !== 3) return 'Questions: each one needs three numbers, two stations and the hour.'
        const [a, b, hour] = q
        if (Math.max(a, b) >= n) return `Questions: there is no station ${Math.max(a, b)}. The last one is ${n - 1}.`
        if (a === b) return `Questions: one asks for the way from station ${a} to itself.`
        if (hour >= hours) return `Questions: there is no hour ${hour}. The last one is ${hours - 1}.`
      }
    },
  },
  examples: [
    { in: { stations: 5, hours: 8, gondolas: [[0, 1, 0, 8], [1, 2, 2, 6], [2, 3, 0, 3], [3, 4, 4, 8], [0, 3, 5, 7]], questions: [[0, 3, 3], [2, 4, 5], [0, 3, 2]] }, out: [false, true, true], why: 'Question 1: in hour 3 the gondola from 2 to 3 has stopped, so no way leads from 0 to 3. Question 2: in hour 5 the way from 2 to 4 leads over 1, 0 and 3. Question 3: in hour 2 the way from 0 to 3 leads over 1 and 2.' },
    { in: { stations: 3, hours: 4, gondolas: [[0, 1, 1, 2], [1, 2, 2, 4], [1, 0, 3, 4]], questions: [[0, 2, 3], [0, 1, 0], [0, 1, 1], [0, 2, 2]] }, out: [true, false, true, false], why: 'There are 3 stations and 4 hours. Two gondolas run between 0 and 1, but at different times.' },
  ],
  cases: [
    { name: 'One gondola, one hour', in: { stations: 2, hours: 1, gondolas: [[0, 1, 0, 1]], questions: [[1, 0, 0]] } },
    { name: 'Before, at the start, at the stop', in: { stations: 2, hours: 5, gondolas: [[0, 1, 1, 3]], questions: [[0, 1, 0], [0, 1, 1], [0, 1, 2], [0, 1, 3]] } },
    { name: 'Two gondolas on the same way', in: { stations: 3, hours: 6, gondolas: [[0, 1, 0, 4], [1, 0, 2, 6], [1, 2, 0, 6]], questions: [[0, 2, 1], [0, 2, 3], [2, 0, 5]] } },
    { name: 'A ring that opens', in: { stations: 4, hours: 7, gondolas: [[0, 1, 0, 7], [1, 2, 0, 7], [2, 3, 0, 5], [3, 0, 0, 3]], questions: [[0, 3, 2], [0, 3, 4], [0, 3, 6], [1, 3, 3]] } },
    { name: 'Never at the same time', in: { stations: 3, hours: 8, gondolas: [[0, 1, 0, 4], [1, 2, 4, 8]], questions: [[0, 2, 3], [0, 2, 4], [1, 0, 3], [1, 2, 4]] } },
    { name: 'All questions for one hour', in: { stations: 5, hours: 6, gondolas: [[4, 3, 1, 5], [2, 1, 3, 4], [3, 2, 0, 6]], questions: [[1, 4, 3], [0, 4, 3], [2, 4, 3], [0, 1, 3]] } },
    { name: 'Questions from late to early', in: { stations: 4, hours: 8, gondolas: [[0, 1, 1, 7], [2, 3, 3, 5], [1, 2, 2, 8]], questions: [[0, 2, 7], [0, 3, 4], [3, 0, 2], [0, 1, 0]] } },
    { name: 'Groups grow and break up', in: { stations: 6, hours: 8, gondolas: [[0, 1, 0, 6], [2, 3, 1, 7], [4, 5, 2, 8], [1, 2, 3, 5], [3, 4, 4, 8]], questions: [[0, 5, 4], [0, 5, 5], [2, 5, 6], [2, 5, 7]] } },
    { name: 'A useless join before a useful one', in: { stations: 4, hours: 4, gondolas: [[0, 1, 0, 4], [1, 2, 0, 4], [2, 0, 0, 2], [2, 3, 0, 1]], questions: [[0, 3, 0], [0, 3, 1], [0, 2, 1], [0, 2, 3]] } },
  ],
  large: [500, 10000],
  random(r, size) {
    const n = size ? Math.max(2, Math.floor(size * 0.4)) : r.int(3, 6), hours = size ?? r.int(3, 8), pair = () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n] }
    return { stations: n, hours, gondolas: r.list(size ?? r.int(2, 6), () => { const x = r.int(0, hours - 1), y = r.int(0, hours - 1); return [...pair(), Math.min(x, y), Math.max(x, y) + 1] }), questions: r.list(size ?? r.int(2, 4), () => [...pair(), r.int(0, hours - 1)]) }
  },
  worst(size) {
    const n = Math.max(3, size), step = [7919, 104729, 1299709].find((p) => (n - 1) % p) ?? 1
    return { stations: n, hours: n, gondolas: range(0, n - 1).map((i) => { const k = (i * step) % (n - 1); return [k, k + 1, 1, n - 1] }), questions: range(0, size).map((q) => [q % (n >> 1), n - 1 - (q % 2), (q * step) % n]) }
  },
  approaches: [{ code: { js: `
function canRide(stations, hours, gondolas, questions) {
  let size = 1;
  while (size < hours) size *= 2;                //@ size
  const parts = Array.from({ length: 2 * size }, () => []);
  for (const [a, b, start, stop] of gondolas) {
    for (let lo = start + size, hi = stop + size; lo < hi; lo >>= 1, hi >>= 1) {
      if (lo % 2 === 1) parts[lo++].push([a, b]);   //@ hang
      if (hi % 2 === 1) parts[--hi].push([a, b]);   //@ hang
    }
  }
  const asked = Array.from({ length: size }, () => []);
  questions.forEach(([a, b, hour], q) => asked[hour].push([q, a, b]));

  const above = Array.from({ length: stations }, (_, i) => i);
  const members = new Array(stations).fill(1), joined = [];
  const answer = new Array(questions.length).fill(false);

  function top(x) {
    while (above[x] !== x) x = above[x];
    return x;
  }

  function walk(p) {
    const before = joined.length;
    for (const [x, y] of parts[p]) {
      let a = top(x), b = top(y);                //@ down
      if (a === b) continue;
      if (members[a] > members[b]) [a, b] = [b, a];
      above[a] = b;                              //@ join
      members[b] += members[a];                  //@ join
      joined.push(a);                            //@ join
    }
    if (p < size) {
      walk(2 * p);
      walk(2 * p + 1);
    } else {
      for (const [q, a, b] of asked[p - size]) answer[q] = top(a) === top(b);   //@ answer
    }
    while (joined.length > before) {
      const a = joined.pop();                    //@ undo
      members[above[a]] -= members[a];           //@ undo
      above[a] = a;                              //@ undo
    }
  }

  walk(1);
  return answer;                                 //@ end
}
` } }],
}
