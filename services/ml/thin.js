// A large result made small, here and on the PC by the same rule (README.md, "A large result is thinned").
// plain() turns what the engine gives, with its typed arrays, into JSON with 6 digits.

const CELLS = 100_000, TRAIN = 20_000;

const TENS = Array.from({ length: 23 }, (_, i) => 10 ** i);
/** 6 digits. By hand, because toPrecision() makes a text and is ten times as slow: a picture has thousands of numbers. */
function short(v) {
  if (Number.isInteger(v)) return v;
  if (!Number.isFinite(v)) return null;
  const places = 5 - Math.floor(Math.log10(Math.abs(v)));
  if (places < 0 || places > 15) return Number(v.toPrecision(6));
  return Math.round(v * TENS[places]) / TENS[places];
}
export function plain(v) {
  if (typeof v === 'number') return short(v);
  if (v === null || typeof v !== 'object') return v === undefined || typeof v === 'function' ? null : v;
  if (ArrayBuffer.isView(v)) return Array.from(v, short);
  if (Array.isArray(v)) return v.map(plain);
  const out = {};
  for (const key in v) if (v[key] !== undefined && typeof v[key] !== 'function') out[key] = plain(v[key]);
  return out;
}
const every = (list, k, width = 1) => {
  if (!list || k === 1) return list;
  const out = [];
  for (let i = 0; i * width < list.length; i += k) for (let j = 0; j < width; j++) out.push(list[i * width + j]);
  return out;
};

/** `y`: the true answers of the rows held back, in the order of rows.test. Null when there are none, or when `held` has them already. */
export function thin(result, y = null) {
  const { state, save, predict, proba, held, seen, data, paused, ...rest } = result, out = { ...rest };
  let { rows } = result;
  // A run in pieces kept some rows of the file for its scores. Here are their numbers in the file, not the rows themselves.
  if (data?.numbers && rows) {
    const numbers = (list) => list && Array.from(list, (i) => data.numbers[i]);
    y ??= data.y && rows.test ? Array.from(rows.test, (i) => data.y[i]) : null;
    rows = { train: null, test: numbers(rows.test) };
  }
  if (rows) out.rows = { train: rows.train && rows.train.length <= TRAIN ? rows.train : null, test: rows.test ?? null };
  if (seen) out.seen = { rows: seen.rows, confusion: seen.confusion ?? null };
  else out.seen = null;
  out.held = null;
  if (held) {
    const classes = held.proba && held.rows ? Math.round(held.proba.length / (held.predictions?.length || held.rows)) : 0;
    const k = Math.max(1, Math.ceil((held.rows * (3 + classes)) / CELLS)), truth = held.y ?? y;
    // Thinned already on the PC: then it says so itself.
    const step = held.every > 1 ? 1 : k;
    out.held = {
      rows: held.rows, every: held.every > 1 ? held.every : k, confusion: held.confusion ?? null,
      predictions: every(held.predictions, step) ?? null, proba: every(held.proba, step, classes) ?? null, y: truth ? every(truth.subarray ? truth.subarray(0, held.rows) : truth.slice(0, held.rows), step) : null,
    };
    if (out.rows?.test) out.rows.test = every(out.rows.test, step);
  }
  return plain(out);
}
/** As JSON, and without what makes it too large. */
export function asJson(result, most) {
  let json = JSON.stringify(result);
  if (Buffer.byteLength(json) > most && result.held?.proba) json = JSON.stringify({ ...result, held: { ...result.held, proba: null } });
  if (Buffer.byteLength(json) > most && result.held) json = JSON.stringify({ ...result, rows: null, held: { ...result.held, proba: null, predictions: null, y: null } });
  return Buffer.byteLength(json) > most ? JSON.stringify({ slug: result.slug, way: result.way, params: result.params, seed: result.seed, stopped: result.stopped, words: typeof result.words === 'string' ? result.words.slice(0, 300) : null, ms: result.ms, steps: result.steps, n: result.n, d: result.d, classes: result.classes, scores: result.scores, rows: null, held: null, seen: null }) : json;
}
