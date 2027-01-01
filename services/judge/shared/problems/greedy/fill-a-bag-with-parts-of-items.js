// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'fillBag',
    takes: {
      sacks: { type: 'int[][]', label: 'Sacks as [weight, value]', min: 0, max: 10000, least: 0, upTo: 100000, most: 6 },
      limit: { type: 'int', label: 'The bag carries (kg)', min: 0, max: 100000000, most: 99 },
    },
    gives: 'double',
    valid({ sacks }) {
      const odd = sacks.find((s) => s.length !== 2 || s[0] < 1 || s[0] > 1000)
      if (odd) return `[${odd.join(', ')}] is no sack. Write its weight, 1 to 1000, and then its value.`
    },
  },
  examples: [
    { in: { sacks: [[8, 40], [4, 28], [5, 30], [2, 4], [3, 9]], limit: 10 }, out: 63, why: 'All of the 4 kg and all of the 5 kg are worth 58. The last kilo comes from the first sack and adds 5.' },
    { in: { sacks: [[4, 10]], limit: 3 }, out: 7.5, why: 'Three of the four kilos fit, so three quarters of the value.' },
    { in: { sacks: [[2, 6], [1, 5]], limit: 5 }, out: 11, why: 'Everything fits, and two kilos of room are left over.' },
  ],
  cases: [
    { name: 'No sack', in: { sacks: [], limit: 10 } },
    { name: 'The bag carries nothing', in: { sacks: [[3, 9], [2, 8]], limit: 0 } },
    { name: 'More room than goods', in: { sacks: [[1000, 10000], [1, 1]], limit: 100000000 } },
    { name: 'The same price per kilo', in: { sacks: [[2, 6], [4, 12], [1, 3], [6, 18]], limit: 7 } },
    { name: 'A valuable but heavy sack', in: { sacks: [[10, 60], [2, 20], [3, 27]], limit: 6 } },
    { name: 'A light one that is worth little', in: { sacks: [[1, 1], [5, 40], [6, 42]], limit: 8 } },
    { name: 'Prices that differ only after the point', in: { sacks: [[2, 7], [3, 11], [4, 15]], limit: 5 } },
    { name: 'Exactly full with whole sacks', in: { sacks: [[3, 12], [4, 20], [5, 5]], limit: 7 } },
    { name: 'A worthless one', in: { sacks: [[4, 0], [3, 7]], limit: 6 } },
    { name: 'Thirds', in: { sacks: [[3, 10], [7, 5]], limit: 2 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 6)) => ({ sacks: r.list(n, () => (n > 6 ? [r.int(1, 1000), r.int(0, 10000)] : [r.int(1, 8), r.int(0, 30)])), limit: n > 6 ? r.int(1, 500 * n) : r.int(0, 20) }),
  worst(n) {
    const sacks = range(0, n).map((i) => [1 + ((i * 7919) % 1000), 1 + ((i * 6007) % 9973)])
    return { sacks, limit: sacks.reduce((sum, s) => sum + s[0], 0) - 1 }
  },
  approaches: [{ code: { js: `
function fillBag(sacks, limit) {
  const sum = (list, k) => list.reduce((s, sack) => s + sack[k], 0);
  let rest = sacks, room = limit, total = 0;
  while (rest.length > 0 && room > 0) {
    const [weight, value] = rest[rest.length >> 1];         //@ split
    const price = value / weight;                           //@ split
    const better = rest.filter((s) => s[1] / s[0] > price);     //@ split
    const same = rest.filter((s) => s[1] / s[0] === price);     //@ split
    const worse = rest.filter((s) => s[1] / s[0] < price);      //@ split
    if (sum(better, 0) >= room) {                           //@ dearer
      rest = better;                                        //@ dearer
      continue;
    }
    total += sum(better, 1);                                //@ found cheaper
    room -= sum(better, 0);                                 //@ found cheaper
    if (sum(same, 0) >= room) return total + room * price;  //@ found
    total += sum(same, 1);                                  //@ cheaper
    room -= sum(same, 0);                                   //@ cheaper
    rest = worse;                                           //@ cheaper
  }
  return total;                                             //@ end
}
` } }],
}
