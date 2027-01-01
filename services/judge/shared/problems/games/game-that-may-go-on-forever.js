// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const spoken = (xs) => (xs.length < 2 ? xs.join() : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
const few = (xs) => (xs.length > 5 ? `${xs.slice(0, 4).join(', ')} and ${xs.length - 4} more` : spoken(xs))
const once = (xs) => [...new Set(xs)]
function* why(n, onward, letter, draw) {
  const rest = upTo(n).filter((x) => letter[x] === '?')
  if (!rest.length) return
  const out = rest.flatMap((x) => onward[x].filter((to) => letter[to] === 'W').map((to) => [x, to]))
  const on = rest.flatMap((x) => onward[x].filter((to) => letter[to] === '?').map((to) => [x, to]))
  const text = rest.length > 1 ? `${few(rest)} have` : `${rest[0]} has`
  yield draw([], out.length
    ? `${text} no letter. There ${out.length > 1 ? 'are ways out' : 'is a way out'}, from ${spoken(once(out.map((q) => q.join(' to '))).slice(0, 2))}. But a W is waiting there for the other one, so nobody goes that way.`
    : `${text} no letter. No track leads from there to a W or an L.`, {}, { kept: rest }, { bad: out })
  yield draw([], `But each station without a letter has a track to one without a letter. So the one who has the turn can always go on, and never has to lose.`, {}, { kept: rest }, { pair: on })
}
export default {
  level: 'hard',
  sections: ['graph-search'],
  call: {
    name: 'whoWinsWhere',
    takes: {
      n: { type: 'int', label: 'Stations', min: 1, max: 20000, most: 8 },
      tracks: { type: 'int[][]', label: 'Tracks (from, to)', min: 0, max: 19999, least: 0, upTo: 40000, most: 12 },
    },
    gives: 'string',
    valid({ n, tracks }) {
      if (tracks.some((track) => track.length !== 2)) return 'Each track needs two stations, such as [0, 3].'
      const far = tracks.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no station ${far}. With ${n} stations the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 7, tracks: [[2, 5], [2, 4], [4, 0], [0, 2], [1, 6], [6, 3], [3, 1], [1, 2], [3, 4]] }, out: 'LEWEWLE', why: 'There are two circles. In that of 2, 4 and 0 somebody wins, because one can leave it for the end of the rails at 5. In that of 1, 6 and 3 nobody does.' },
    { in: { n: 4, tracks: [[0, 1], [1, 0], [1, 2], [2, 3]] }, out: 'EEWL', why: 'At 1 you could leave the circle for 2. But there the other one sends the train to 3, and you are stuck. So you go back to 0, again and again.' },
    { in: { n: 3, tracks: [[0, 1], [1, 0], [0, 2]] }, out: 'WLL', why: 'The train could go to and fro between 0 and 1. But whoever has the turn at 0 takes the track to 2 and wins.' },
    { in: { n: 2, tracks: [[1, 1], [1, 0]] }, out: 'LW', why: 'A track may lead back to its own station. Nobody takes it here, because the one to 0 wins.' },
  ],
  cases: [
    { name: 'One station without a track', in: { n: 1, tracks: [] } },
    { name: 'One station with a track to itself', in: { n: 1, tracks: [[0, 0]] } },
    { name: 'A circle and nothing else', in: { n: 3, tracks: [[0, 1], [1, 2], [2, 0]] } },
    { name: 'A line without circles', in: { n: 5, tracks: [[0, 1], [1, 2], [2, 3], [3, 4]] } },
    { name: 'The way into a circle is endless too', in: { n: 4, tracks: [[3, 0], [0, 1], [1, 2], [2, 1]] } },
    { name: 'A win beats the endless circle', in: { n: 5, tracks: [[0, 1], [1, 0], [0, 2], [2, 3], [3, 4], [1, 3]] } },
    { name: 'The same track twice', in: { n: 4, tracks: [[0, 1], [0, 1], [1, 2], [0, 3], [3, 0]] } },
    { name: 'One bad track and one round the circle', in: { n: 4, tracks: [[0, 1], [1, 2], [0, 3], [3, 0]] } },
    { name: 'A station met again on the way', in: { n: 5, tracks: [[0, 1], [1, 2], [2, 0], [2, 3], [1, 3], [0, 4], [4, 0]] } },
    { name: 'The letter comes from the far end', in: { n: 7, tracks: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [2, 6]] } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(1, 7)) {
    if (n > 8) {
      // Long ways down to a few ends, and tracks back up that close circles
      const order = r.shuffle(upTo(n))
      return { n, tracks: r.list(2 * n, () => { const at = r.int(0, n - 2), back = r.chance(0.12); return [order[at], order[back ? r.int(0, at) : Math.min(n - 1, at + r.int(1, 40))]] }) }
    }
    const many = r.int(0, Math.min(11, 2 * n)), seen = new Map(), tracks = []
    for (let i = 0; i < many; i++) {
      const a = r.int(0, n - 1), b = r.chance(0.06) ? a : r.int(0, n - 1), key = [a, b].sort().join()
      if ((seen.get(key) ?? 0) < 2) { tracks.push([a, b]); seen.set(key, (seen.get(key) ?? 0) + 1) }
    }
    return { n, tracks }
  },
  worst(n) {
    const tracks = []
    for (let i = 0; i + 1 < n; i++) tracks.push([i, i + 1])
    for (let i = n - 2; i > 1 && i > n - 800; i -= 4) tracks.push([i, i - 2])
    return { n, tracks }
  },
  approaches: [{ code: { js: `
function whoWinsWhere(n, tracks) {
  const before = Array.from({ length: n }, () => []);
  const stillOpen = Array(n).fill(0);
  for (const [a, b] of tracks) {
    before[b].push(a);
    stillOpen[a]++;
  }

  const letter = stillOpen.map((count) => (count ? "?" : "L"));   //@ start
  const news = [];
  for (let at = 0; at < n; at++) {
    if (letter[at] === "L") news.push(at);                        //@ start
  }
  for (let head = 0; head < news.length; head++) {
    const ahead = news[head];                                     //@ next
    for (const at of before[ahead]) {
      if (letter[at] !== "?") continue;
      if (letter[ahead] === "L") {
        letter[at] = "W";                                         //@ won
      } else {
        stillOpen[at]--;                                          //@ close
        if (stillOpen[at] > 0) continue;
        letter[at] = "L";                                         //@ lost
      }
      news.push(at);
    }
  }
  return letter.join("").replaceAll("?", "E");                    //@ end
}
` } }],
}
