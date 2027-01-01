// What an order really means: the settings inside their limits, how many rows and columns there are, whether the
// model can do anything with them, and whether the place has the memory and the time. All of it before anybody
// waits in a line.

import { CARD, LIMITS, SERVER } from './config.js';
import { MlError, invalid, unfit } from './errors.js';
import { helper } from './helper.js';
import { core, leastOf, modelOf, pieces, runsIn, samples } from './models.js';
import { paces } from './pace.js';

const PLACES = { server: SERVER, gpu: CARD };
const WHERE = { server: 'on the server', gpu: 'on the graphics card' };
const many = (n) => Math.round(n).toLocaleString('en-US');

/** card: { on, models } of card.js. Does this model train there? */
export const trainsAt = (model, lane, card) => (lane === 'gpu' && card.models ? card.models.includes(model.slug) : runsIn(model, lane));

/** How many rows a model takes at this place. needs.rows is what a browser can carry, and the server takes no more. */
const mostRows = (model, lane) => (lane === 'gpu' ? CARD.rows[model.slug] : model.needs?.rows?.[1]) ?? Infinity;

/** split: splitOf() of core/run.js. Of n rows a fifth is held back for the scores, so the steps are those of the others. The memory is counted for all. */
export function costOf(model, { n, d, params, way, classes, look, split }) {
  const cost = (rows) => model.cost?.({ n: rows, d, params, way, classes, look }) ?? {}, of = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
  return { ops: of(cost(split === 'none' ? n : Math.ceil(n * 0.8)).ops), bytes: of(cost(n).bytes) };
}
/** The steps of a run out of the table, counted with the cost() of today. 0 when its model is gone. */
export async function stepsOf({ model: slug, way, params, rows, columns, classes, look }) {
  const model = await modelOf(slug), { splitOf } = await core();
  return model ? costOf(model, { n: rows, d: columns, params: JSON.parse(params), way, classes, look: !!look, split: splitOf(model) }).ops : 0;
}
/** What is too much for the place: { much } of memory or steps, { long } when it is expected to take `ms`. In the process the numbers are there twice: as a whole, and split into rows to learn from and rows held back. */
function weigh(model, lane, wish) {
  const { n, d } = wish, numbers = PLACES[lane], { ops, bytes } = costOf(model, wish), ms = paces[lane].guess(model.slug, ops);
  const full = lane === 'server' ? bytes + 16 * n * (d + 1) > SERVER.planBytes : 8 * n * (d + 1) > CARD.memoryBytes;
  return { ops, ms, much: full || ops > numbers.ops, long: ms > paces[lane].most(model.slug) };
}
const fits = (...asked) => { const { much, long } = weigh(...asked); return !much && !long; };
/** A number people like, and no run that is refused again because the pace has changed a little: 41,000 and not 41,383. */
const round = (n) => { const unit = 10 ** Math.max(0, Math.floor(Math.log10(n || 1)) - 1); return Math.floor(n / unit) * unit; };
const time = (ms) => (ms < 90_000 ? `${Math.round(ms / 1000)} s` : ms < 5_400_000 ? `${Math.round(ms / 60_000)} min` : ms < 172_800_000 ? `${many(ms / 3_600_000)} hours` : `${many(ms / 86_400_000)} days`);
function assertFits(model, lane, wish, card) {
  const { ops, ms, much, long } = weigh(model, lane, wish);
  if (!much && !long) return ops;
  let low = 0, high = wish.n;
  while (high - low > 1) { const mid = Math.floor((low + high) / 2); if (fits(model, lane, { ...wish, n: mid })) low = mid; else high = mid; }
  const least = model.needs?.rows?.[0] ?? 1, rows = low >= least && !wish.whole ? Math.max(least, round(low)) : 0, { runMs } = PLACES[lane];
  const where = lane === 'server' && card.on && trainsAt(model, 'gpu', card) && fits(model, 'gpu', wish) ? 'gpu' : null;
  const why = !long ? `That is too much ${WHERE[lane]}.` : ms > runMs ? `That would take about ${time(ms)}, and a training ${WHERE[lane]} may take ${time(runMs)}.` : `That would take about ${time(ms)}. Of the ${time(runMs)} a training ${WHERE[lane]} may take, its scores need some too.`;
  const less = model.params?.some((p) => p.id === 'rounds') ? 'rounds' : 'smaller settings', fit = `ith these settings ${many(rows)} rows fit.`;
  throw new MlError(413, 'TOO_BIG', `${why} ${!rows ? 'Smaller settings help.' : long ? `Fewer rows or ${less} help: w${fit}` : `W${fit}`}${where ? ' The graphics card can take it all.' : ''}`, { data: { rows, where } });
}

// ── The data of each kind: { rows, columns, classes, … } of the line ──

async function ofSet(model, { set: id, rows: asked, seed, noise }, lane) {
  const { SETS, makeSet } = await samples(), set = SETS.find((s) => s.id === id);
  if (!set) throw invalid('set', 'There is no such sample set here.');
  const most = set.rows[lane], rows = asked ?? Math.min(set.usual, most);
  if (!most) throw new MlError(413, 'TOO_BIG', `"${set.title}" is not there ${WHERE[lane]}.`, { data: { rows: 0, where: set.only ?? null } });
  if (rows > most) throw new MlError(413, 'TOO_BIG', `"${set.title}" can have up to ${many(most)} rows ${WHERE[lane]}.`, { data: { rows: most, where: lane === 'server' && set.rows.gpu >= rows ? 'gpu' : null } });
  if (noise !== null && noise > 1000) throw invalid('noise', 'The noise must be a number from 0 to 1,000.');
  // A few rows of it tell the same as all. Real sets have as many as they have, and come whole.
  let n = rows;
  if (!set.only) {
    const wish = Math.min(rows, Math.max(300, await leastOf(id), model.needs?.rows?.[0] ?? 1)), few = friendly(() => makeSet(id, { rows: wish, seed: seed ?? undefined, options: noise === null ? {} : { noise } }));
    if (few.n !== wish) n = few.n;
    const { problemWith } = await core(), problem = problemWith(model, few);
    if (problem) throw unfit(problem);
  }
  return { kind: 'set', setId: id, options: JSON.stringify({ rows: n, seed: seed ?? 1, noise: noise ?? null }), rows: n, columns: set.features, classes: set.classes || 0, whole: !set.only && set.usual === most };
}
const friendly = (work) => { try { return work(); } catch (err) { if (err.friendly || err.code === 'input') throw unfit(err.message); throw err; } };

async function ofOwn(model, { X, y, rows, d, classes, columns, target, from }) {
  const { problemWith } = await core(), problem = problemWith(model, { X, y, n: rows, d, classes, columns, target });
  if (problem) throw unfit(problem);
  return { kind: 'own', rows, columns: d, classes: classes?.length ?? 0, fromRows: from };
}
/** Rows of a saved data set go through their recipe first. That is work, so a helper process does it. */
async function ofDataset(model, { row, read, columns, recipe }) {
  const answer = await helper(async () => ({ type: 'plan', slug: model.slug, data: { kind: 'dataset', pack: await read(), columns, recipe: JSON.parse(recipe ?? 'null') } }));
  if (answer.problem) throw unfit(answer.problem);
  return { kind: 'dataset', datasetId: row.id, rows: answer.n, columns: answer.d, classes: answer.classes };
}
async function ofFile(model, file, { params, way, passes }) {
  if (!model.stream) throw unfit('This model needs all rows at once, so it cannot learn from a file in pieces. A sample of the file works.');
  const { planOf, problemOf } = await pieces(), { rows, parts, d, classes, target, stats } = file, k = classes?.length ?? 0;
  const problem = problemOf(model, { rows, d, k, y: target, stats });
  if (problem) throw unfit(problem);
  return { kind: 'file', rows, columns: d, classes: k, parts, passes: planOf(model, params, way, passes).passes };
}

/**
 * order: of input.js. data: order.data, for a data set { kind, row, read(): its pack, columns, recipe }, or { kind: 'known', what } for a run that
 * only changes its place. Gives the fields of the line that
 * say what is trained, or throws the sentence for the visitor.
 */
export async function planFor(order, data, card) {
  const lane = order.where, model = await modelOf(order.model);
  if (!model) throw new MlError(404, 'NO_MODEL', 'This model does not exist here.', { data: { where: [] } });
  if (lane === 'gpu' && !card.on) throw new MlError(503, 'GPU_OFF', 'The graphics card is off right now.', { data: { server: runsIn(model, 'server') } });
  if (!trainsAt(model, lane, card)) throw new MlError(404, 'NO_MODEL', `This model does not train ${WHERE[lane]}.`, { data: { where: ['server', 'gpu'].filter((l) => l !== lane && (l === 'server' || card.on) && trainsAt(model, l, card)) } });
  const { cleanParams, splitOf } = await core(), params = cleanParams(model, order.params), ways = model.ways ?? [], way = ways.find((w) => w.id === order.way)?.id ?? ways[0]?.id ?? null;
  if (!model.needs !== (data.kind === 'none')) throw unfit(model.needs ? 'This model needs data.' : 'This model makes its own world and takes no data.');
  const { whole = false, ...what } = { kind: 'none', rows: 0, columns: 0, classes: 0, setId: null, options: null, datasetId: null, fromRows: null, print: null, parts: 0, passes: 0,
    ...(data.kind === 'set' ? await ofSet(model, data, lane) : data.kind === 'own' ? await ofOwn(model, data) : data.kind === 'dataset' ? await ofDataset(model, data) : data.kind === 'file' ? await ofFile(model, data, { params, way, passes: order.passes }) : data.what ?? {}) };
  // Of a file only a piece is ever there, so it may have any number of rows.
  const most = mostRows(model, lane);
  if (data.kind !== 'file' && what.rows > most) throw unfit(`This model takes at most ${many(most)} rows ${WHERE[lane]}, here are ${many(what.rows)}.`);
  const cells = what.rows * what.columns, wish = { d: what.columns, params, way, classes: what.classes, look: false, split: splitOf(model) };
  // The pictures for watching are work too. They never cost anybody the run: where only they make it too long or too large, it trains without them.
  const look = order.look && data.kind !== 'file' && cells <= LIMITS.lookCells && fits(model, lane, { ...wish, n: what.rows, look: true });
  let ops = 0;
  if (data.kind === 'file') {
    // Only a piece of it is ever there. How long all of them take shows itself (line.js).
    const n = Math.ceil(what.rows / what.parts), { bytes } = costOf(model, { ...wish, n });
    if (lane === 'server' && bytes > SERVER.planBytes) throw new MlError(413, 'TOO_BIG', 'These settings need more memory than a run may take. Smaller ones will fit.', { data: { rows: 0, where: null } });
    ops = cells * what.passes * 8;
  } else ops = assertFits(model, lane, { ...wish, n: what.rows, look, whole }, card);
  return { model: model.slug, way, params: JSON.stringify(params), lane, look: look ? 1 : 0, ops, ...what };
}
