// How long a step of arithmetic takes on this computer: models of different kinds, each with a small and a large run,
// one after the other through the whole server. `ms` is what pace.js learns from, `learning` is the training alone.
// No test, it only prints. The first value of `perOp` in pace.js comes from here, measured on a machine like the server.
//
//   node tests/ml/speed.mjs                     all of them
//   node tests/ml/speed.mjs k-means t-sne       only these
//   STEPS=3e8,3e9 node tests/ml/speed.mjs       so many steps are aimed at, by the number of rows
import os from 'node:os';

// The limits of the real server, not the short ones of the tests.
Object.assign(process.env, { ML_GIVES_WAY: 'no', ML_SERVER_RUN_MS: '', ML_SCORE_MS: '' });
const { browser, close, tables } = await import('./stand.mjs');
const { costOf } = await import('../../services/ml/plan.js'), { core, modelOf, setOf, leastOf } = await import('../../services/ml/models.js');

const LIST = [
  ['linear-regression', 'line-large', { way: 'descent' }], ['logistic-regression', 'moons-large'], ['softmax-regression', 'mixture-large'], ['neural-network', 'moons'], ['convolutional-network', 'digits'],
  ['transformer', 'sonnets'], ['lstm', 'noisy-wave'], ['variational-autoencoder', 'digits'], ['random-forest', 'moons'], ['gradient-boosting', 'flats'], ['second-order-boosting', 'moons'],
  ['kernel-svm', 'moons'], ['kernel-ridge', 'flats'], ['k-nearest-neighbours', 'moons'], ['k-means', 'blobs'], ['gaussian-mixture', 'blobs'], ['hidden-markov-model', 'weather'], ['t-sne', 'swiss-roll'],
];
const only = process.argv.slice(2), aims = (process.env.STEPS ?? '5e8,5e9').split(',').map(Number), say = (text) => process.stdout.write(`${text}\n`);
const line = (...cells) => say(cells.map((c, i) => (i ? String(c).padStart([0, 9, 9, 9, 9, 9, 9][i] ?? 9) : String(c).padEnd(26))).join(''));
const middle = (list) => { const s = [...list].sort((a, b) => a - b), at = s.length >> 1; return s.length % 2 ? s[at] : (s[at - 1] + s[at]) / 2; };

/** So many rows of the set that the model says it needs about `aim` steps. */
async function rowsFor(model, set, way, aim) {
  const { cleanParams, splitOf } = await core(), params = cleanParams(model, {}), ops = (n) => costOf(model, { n, d: set.features, params, way, classes: set.classes || 0, look: false, split: splitOf(model) }).ops;
  let low = Math.max(await leastOf(set.id), model.needs.rows[0], 50), high = Math.min(set.rows.server, model.needs.rows[1]);
  if (ops(high) <= aim) return high;
  while (high - low > Math.max(1, low / 100)) { const mid = (low + high) >> 1; if (ops(mid) < aim) low = mid; else high = mid; }
  return low;
}

say(`${process.version} ${process.arch}, ${os.cpus().length} × ${os.cpus()[0]?.model.trim()}`);
line('model', 'rows', 'Mio. ops', 'ms', 'learning', 'ns/step', 'of these');
const found = [], begin = performance.now();
for (const [slug, id, { way = null } = {}] of LIST) {
  if (only.length && !only.includes(slug)) continue;
  const model = await modelOf(slug), set = await setOf(id);
  let before = 0;
  for (const aim of aims) {
    const wish = await rowsFor(model, set, way ?? model.ways?.[0]?.id ?? null, aim), me = browser();
    if (wish === before) continue;                                       // a real set comes with all its rows, whatever is asked for
    try {
      const { id: run } = await me.order({ model: slug, data: { set: id, rows: wish }, look: false, ...(way && { way }) }), end = await me.ends(run, 400_000), { ops, ms, rows } = tables().q.runById.get({ id: run });
      const learning = (await me.get(`/runs/${run}`)).data?.run?.result?.ms ?? NaN;
      line(slug, rows, (ops / 1e6).toFixed(0), ms, Math.round(learning), ((ms * 1e6) / ops).toFixed(2), ((learning * 1e6) / ops).toFixed(2), end.status === 'done' ? '' : `  ${end.status} ${end.code ?? ''}`);
      if (end.status === 'done') found.push({ slug, ops, ms, learning });
      if (rows !== wish) break;
      before = rows;
    } catch (err) { say(`${slug}, ${wish} rows: ${err.message.slice(0, 300)}`); }
  }
}
// Only runs in which arithmetic is most of the work say anything about a step.
const large = found.filter((f) => f.ms > 1500), each = large.map((f) => ((f.ms - 300) * 1e6) / f.ops);
if (each.length) say(`\n${large.length} runs over 1.5 s, without 300 ms for the start: middle ${middle(each).toFixed(2)} ns a step, least ${Math.min(...each).toFixed(2)}, most ${Math.max(...each).toFixed(2)}`);
say(`all in ${Math.round((performance.now() - begin) / 1000)} s`);
await close();
