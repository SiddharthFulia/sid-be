// Asks the API for its health all the time, in a process of its own, so that how busy the test is doesn't count.
// 'from' begins a new list, 'so' sends what is in it: { n, middle, late, worst, failed }, in ms.
const [url] = process.argv.slice(2);
let list = [], failed = 0;
process.on('message', (m) => {
  if (m === 'from') { list = []; failed = 0; process.send('begun'); return; }
  const all = [...list].sort((a, b) => a - b), at = (part) => Math.round((all[Math.min(all.length - 1, Math.floor(all.length * part))] ?? 0) * 10) / 10;
  process.send({ n: all.length, middle: at(0.5), late: at(0.99), worst: at(1), failed });
});
process.on('disconnect', () => process.exit());
for (;;) {
  const from = performance.now();
  try { const res = await fetch(url); await res.arrayBuffer(); if (!res.ok) failed += 1; } catch { failed += 1; }
  list.push(performance.now() - from);
  await new Promise((ok) => setTimeout(ok, 15));
}
