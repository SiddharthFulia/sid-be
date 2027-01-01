// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const isPrime = (n) => { for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return n > 1 }
const FRUIT = ['pears', 'figs', 'plums', 'nuts'], ONE = ['pear', 'fig', 'plum', 'nut']
const some = (k, j) => `${k} ${k === 1 ? ONE[j] : FRUIT[j]}`
const sumOf = (line, prices, p) => line.reduce((s, x, j) => (s + x * prices[j]) % p, 0)
const receipts = (amounts, prices, p) => ({ amounts, shown: amounts.map((line) => sumOf(line, prices, p)), p })
function mixed(input, i, a, b, more) {
  const { amounts, shown, p } = input, mix = (x, y) => (x * a + y * b) % p
  const from = amounts.length > 2 ? [i ? 0 : 1, i === 2 ? 1 : 2] : [1 - i, 1 - i]
  return { p, amounts: amounts.map((line, k) => (k === i ? line.map((_, j) => mix(amounts[from[0]][j], amounts[from[1]][j])) : line)), shown: shown.map((x, k) => (k === i ? (mix(shown[from[0]], shown[from[1]]) + more) % p : x)) }
}
export default {
  level: 'medium',
  call: {
    name: 'priceList',
    takes: {
      amounts: { type: 'int[][]', label: 'Fruit on each receipt', min: 0, max: 999982, least: 1, upTo: 100, most: 4 },
      shown: { type: 'int[]', label: 'Shown by the till', min: 0, max: 999982, least: 1, upTo: 100, most: 4 },
      p: { type: 'int', label: 'The till starts again at p', min: 2, max: 999983, most: 13 },
    },
    gives: 'int[]',
    valid({ amounts, shown, p }) {
      const n = amounts.length
      if (!isPrime(p)) return 'p has to be a prime, such as 2, 3, 5, 7, 11 or 13.'
      if (amounts.some((line) => line.length !== n)) return `There are ${n} receipts, so each one needs ${n} numbers, one for each fruit.`
      if (shown.length !== n) return `There are ${n} receipts, so the till showed ${n} numbers.`
      if (amounts.flat().some((x) => x >= p) || shown.some((x) => x >= p)) return `All numbers have to be below p, which is ${p}.`
    },
  },
  examples: [
    { in: { amounts: [[0, 1, 2], [2, 1, 0], [1, 3, 1]], shown: [6, 2, 6], p: 7 }, out: [4, 1, 6], why: 'With pears for 4, figs for 1 and plums for 6 the sums are 13, 9 and 13. The till shows 6, 2 and 6.' },
    { in: { amounts: [[1, 2], [3, 6]], shown: [3, 5], p: 7 }, out: [], why: 'The second receipt is three times the first one. So it would have to show 3 · 3 = 9, that is 2, and not 5.' },
    { in: { amounts: [[1, 2], [3, 6]], shown: [3, 2], p: 7 }, out: [-1], why: 'Now the second receipt fits, but it tells nothing new. Prices of 3 and 0 are possible, 1 and 1 as well.' },
    { in: { amounts: [[3]], shown: [5], p: 7 }, out: [4], why: 'Three pieces for 4 are 12, and 12 shows as 5. No other price from 0 to 6 does that.' },
  ],
  cases: [
    { name: 'A receipt without fruit that shows 0', in: { amounts: [[0]], shown: [0], p: 3 } },
    { name: 'A receipt without fruit that shows 2', in: { amounts: [[0]], shown: [2], p: 3 } },
    { name: 'An open price and a contradiction', in: { amounts: [[1, 1, 0], [2, 2, 0], [0, 0, 1]], shown: [1, 3, 2], p: 5 } },
    { name: 'Nobody bought the second fruit', in: { amounts: [[1, 0, 2], [2, 0, 3], [3, 0, 1]], shown: [2, 3, 1], p: 5 } },
    { name: 'The first receipts lack the first fruits', in: { amounts: [[0, 0, 0, 3], [0, 0, 2, 1], [0, 4, 1, 0], [1, 2, 3, 4]], shown: [1, 3, 2, 0], p: 5 } },
    { name: 'A zero comes up on the way', in: { amounts: [[1, 1, 1], [2, 2, 1], [1, 2, 3]], shown: [6, 9, 3], p: 11 } },
    { name: 'A till with only 0 and 1', in: { amounts: [[1, 1, 0, 0], [0, 1, 1, 0], [0, 0, 1, 1], [1, 1, 1, 0]], shown: [1, 0, 1, 1], p: 2 } },
    { name: 'Nothing new in the fourth receipt', in: { amounts: [[1, 2, 0, 1], [0, 1, 3, 1], [2, 0, 1, 4], [3, 3, 4, 6]], shown: [1, 2, 5, 8], p: 13 } },
    { name: 'The largest till', in: { amounts: [[999981]], shown: [123456], p: 999983 } },
    { name: 'Three receipts with large numbers', in: { amounts: [[100, 57, 3], [99, 100, 64], [31, 2, 98]], shown: [17, 100, 5], p: 101 } },
  ],
  large: [10, 50, 100],
  random(r, n) {
    const p = n ? 999983 : r.pick([2, 3, 5, 7, 7, 11, 13]), size = n || r.int(1, 4)
    const made = receipts(range(0, size).map(() => range(0, size).map(() => r.int(0, p - 1))), range(0, size).map(() => r.int(0, p - 1)), p)
    const kind = r.int(0, 3)
    return size < 2 || kind > 1 ? made : mixed(made, r.int(0, Math.min(2, size - 1)), r.int(1, p - 1), r.int(0, p - 1), kind ? r.int(1, p - 1) : 0)
  },
  worst(n) {
    const p = 999983
    let x = 12345
    const next = () => (x = (x * 48271) % 2147483647) % p
    return receipts(range(0, n).map(() => range(0, n).map(next)), range(0, n).map(next), p)
  },
  approaches: [{ code: { js: `
function priceList(amounts, shown, p) {
  const n = shown.length, rows = amounts.map((line, i) => [...line, shown[i]]);
  let done = 0;
  for (let j = 0; j < n; j++) {
    let i = done;
    while (i < n && rows[i][j] === 0) i++;             //@ find
    if (i === n) continue;
    [rows[i], rows[done]] = [rows[done], rows[i]];     //@ find
    const times = power(rows[done][j], p - 2, p);      //@ one
    rows[done] = rows[done].map((x) => x * times % p); //@ one
    for (let k = 0; k < n; k++) {
      const m = rows[k][j];
      if (k === done || m === 0) continue;
      for (let c = 0; c <= n; c++) {
        rows[k][c] = (rows[k][c] + (p - m) * rows[done][c]) % p;   //@ clear
      }
    }
    done++;
  }
  for (let i = done; i < n; i++) {
    if (rows[i][n] !== 0) return [];                   //@ empty
  }
  if (done < n) return [-1];                           //@ many
  return rows.map((row) => row[n]);                    //@ end
}

function power(x, e, p) {
  let result = 1;
  for (; e > 0; e = Math.floor(e / 2)) {
    if (e % 2 === 1) result = result * x % p;
    x = x * x % p;
  }
  return result;
}
` } }],
}
