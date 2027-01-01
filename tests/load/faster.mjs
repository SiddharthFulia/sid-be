// Is one way faster than the other? Two lists of results of standstill.mjs (--json), separated by commas:
//
//   node tests/load/faster.mjs a1.json,a2.json b1.json,b2.json
//
// Of each request the shortest time of all its rounds counts. Below the sums stand the requests that differ most.
import fs from 'node:fs';

const [a, b] = process.argv.slice(2, 4).map((files) => {
  const least = new Map();
  for (const file of files.split(',')) for (const [name, l] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')).found)) least.set(name, Math.min(least.get(name) ?? Infinity, l.took));
  return least;
});
const both = [...a].filter(([name]) => b.has(name)).map(([name, ms]) => ({ name, a: ms, b: b.get(name) })), sum = (which, of = both) => of.reduce((n, r) => n + r[which], 0);
const line = (what, of) => console.log(`${what.padEnd(34)} ${String(of.length).padStart(4)} requests  ${sum('a', of).toFixed(0).padStart(7)} ms → ${sum('b', of).toFixed(0).padStart(7)} ms  (${((sum('b', of) / sum('a', of) - 1) * 100).toFixed(1)} %)`);
line('all', both);
line('under 10 ms', both.filter((r) => r.a < 10));
line('10 to 100 ms', both.filter((r) => r.a >= 10 && r.a < 100));
line('over 100 ms', both.filter((r) => r.a >= 100));
console.log('\nthe largest differences');
for (const r of both.sort((x, y) => Math.abs(y.b - y.a) - Math.abs(x.b - x.a)).slice(0, 12)) console.log(`${r.a.toFixed(1).padStart(8)} → ${r.b.toFixed(1).padStart(8)} ms  ${r.name}`);
