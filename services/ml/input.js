// What visitors send, held against what it may be. Every field that isn't named in here is dropped.

import { LIMITS, MB, PIECES } from './config.js';
import { MlError, invalid } from './errors.js';

// Signs nobody sees, and those that turn the direction of a text around.
const ODD = /[\p{Cc}\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/gu;
/** A name as it is shown: one line, nothing invisible in it. */
export const text = (v, most) => (typeof v === 'string' ? v.slice(0, most * 4).normalize('NFC').replace(ODD, ' ').replace(/\s+/g, ' ').trim().slice(0, most).trim() : '');
const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
const whole = (v, low, high) => Number.isInteger(v) && v >= low && v <= high;
const real = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= LIMITS.largest;
export const ID = /^[A-Za-z0-9_-]{22}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,59}$/;
const HASH = /^[0-9a-f]{64}$/;

export const named = (v, what = 'name') => { const name = text(v, LIMITS.nameChars); if (!name) throw invalid(what, 'Give it a name.'); return name; };

/** The names of classes: texts, all different from each other to somebody who reads them is not asked. */
export function classesIn(list, field = 'classes') {
  if (list === undefined || list === null) return null;
  if (!Array.isArray(list) || list.length > LIMITS.classes) throw invalid(field, `There can be up to ${LIMITS.classes} classes.`);
  return list.map((c) => text(String(c ?? ''), LIMITS.labelChars));
}
export function columnIn(c, i) {
  const from = plain(c) ?? (typeof c === 'string' ? { name: c } : null);
  if (!from) throw invalid('columns', 'A column needs a name and a kind.');
  const kind = from.kind === 'class' ? 'class' : 'number', classes = kind === 'class' ? classesIn(from.classes, 'columns') ?? [] : null;
  return { name: text(from.name, LIMITS.labelChars) || `Column ${i + 1}`, kind, ...(classes && { classes }), ...(whole(from.missing, 1, LIMITS.rows) && { missing: from.missing }) };
}
export function columnsIn(list, d) {
  if (list === undefined || list === null) return Array.from({ length: d }, (_, i) => ({ name: `Column ${i + 1}`, kind: 'number' }));
  if (!Array.isArray(list) || list.length !== d) throw invalid('columns', `There should be ${d} names of columns.`);
  return list.map(columnIn);
}
const targetIn = (v) => (v === undefined || v === null ? null : columnIn(v, 0));

/** JSON of a recipe, 32 KB at most. What it says is up to prepare(). */
export function recipeIn(v) {
  if (v === undefined || v === null) return null;
  if (!plain(v)) throw invalid('recipe', 'The recipe could not be read.');
  const json = JSON.stringify(v);
  if (Buffer.byteLength(json) > LIMITS.recipeBytes) throw new MlError(413, 'TOO_LARGE', 'The recipe is too long.');
  return json;
}

/** The head of a pack that is a data set → what is kept of it. */
export function datasetIn({ head, n, X }) {
  if (!Array.isArray(head.columns) || !head.columns.length) throw invalid('columns', 'The names of the columns are missing.');
  if (head.y) throw invalid('y', 'A data set has all its columns in one table.');
  const columns = columnsIn(head.columns, head.columns.length), d = columns.length;
  // Row by row, as they lie in memory: walking down each column takes several times as long.
  const at = [], most = [];
  columns.forEach((c, j) => { if (c.kind === 'class') { at.push(j); most.push(c.classes.length); } });
  for (let row = 0; at.length && row < X.length; row += d) for (let k = 0; k < at.length; k++) {
    const v = X[row + at[k]];
    if (v === v && !(v >= 0 && v < most[k] && v === Math.trunc(v))) throw invalid('columns', `The classes of the column "${columns[at[k]].name}" do not fit its values.`);
  }
  return { n, d, type: head.type, columns, name: text(head.name, LIMITS.nameChars) || 'My data', source: typeof head.source === 'string' && /^[a-z]{1,20}$/.test(head.source) ? head.source : 'file', recipe: recipeIn(head.recipe) };
}

/** The part of an order that says what to train and where, whatever the data are. */
function orderIn(body) {
  const from = plain(body);
  if (!from) throw invalid('body', 'The order could not be read.');
  if (typeof from.model !== 'string' || !SLUG.test(from.model)) throw invalid('model', 'Which model should be trained?');
  if (from.where !== 'server' && from.where !== 'gpu') throw invalid('where', 'Where should it be trained: on the server or on the graphics card?');
  if (from.seed !== undefined && from.seed !== null && !whole(from.seed, 0, 4294967295)) throw invalid('seed', 'The seed is a whole number from 0 to 4,294,967,295.');
  if (from.params !== undefined && from.params !== null && !plain(from.params)) throw invalid('params', 'The settings could not be read.');
  if (from.passes !== undefined && from.passes !== null && !whole(from.passes, 1, PIECES.passes)) throw invalid('passes', `A file can be gone through 1 to ${PIECES.passes} times.`);
  if (from.request !== undefined && from.request !== null && !(typeof from.request === 'string' && ID.test(from.request))) throw invalid('request', 'The number of this request could not be read.');
  return {
    model: from.model, where: from.where, seed: from.seed ?? 1, params: { ...from.params }, request: from.request ?? null, passes: from.passes ?? null, look: from.look === true,
    way: typeof from.way === 'string' ? from.way.slice(0, 60) : null, name: text(from.name, LIMITS.nameChars) || null,
  };
}

const list = (v, d, what) => { if (!Array.isArray(v) || v.length !== d || !v.every(real)) throw invalid('stats', `There should be ${d} numbers for "${what}".`); return v; };
/** What is known of a large file from the first look at it, which the browser did. */
function fileIn(file, stats) {
  const print = plain(file.print), sum = print?.sum ?? print?.check, { rows, parts, d } = file;
  if (!print || !whole(print.size, 0, Number.MAX_SAFE_INTEGER) || !(typeof print.modified === 'number' && Number.isFinite(print.modified)) || typeof sum !== 'string' || !HASH.test(sum)) throw invalid('print', 'The mark of the file is missing.');
  if (!whole(rows, 1, PIECES.fileRows)) throw invalid('rows', 'How many rows does the file have?');
  if (!whole(d, 1, LIMITS.columns)) throw invalid('d', `A table can have up to ${LIMITS.columns.toLocaleString('en-US')} columns.`);
  const least = Math.ceil(rows / PIECES.rows);
  if (!whole(parts, least, Math.min(rows, PIECES.parts))) throw invalid('parts', `A piece can have up to ${PIECES.rows.toLocaleString('en-US')} rows.`);
  const size = file.size ?? PIECES.rows;
  if (!whole(size, Math.ceil(rows / parts), PIECES.rows)) throw invalid('size', 'The size of the pieces does not fit the file.');
  const s = plain(stats);
  if (!s) throw invalid('stats', 'The first look at the file is missing.');
  const classes = classesIn(file.classes), target = targetIn(file.target), y = plain(s.target);
  const counts = !classes ? null : s.classes === undefined || s.classes === null ? classes.map(() => rows / classes.length) : list(s.classes, classes.length, 'classes');
  // What the numbers to predict look like: a model begins with their mean and their width.
  if (target && !classes && !(y && ['mean', 'scale', 'min', 'max'].every((k) => real(y[k])) && y.scale > 0)) throw invalid('stats', 'The first look at the column to predict is missing.');
  return {
    kind: 'file', rows, parts, size, d, classes, columns: columnsIn(file.columns, d), target, bytes: whole(file.bytes, 0, Number.MAX_SAFE_INTEGER) ? file.bytes : null,
    print: { size: print.size, modified: print.modified, sum },
    stats: { n: whole(s.n, 1, PIECES.fileRows) ? s.n : rows, ...Object.fromEntries(['mean', 'scale', 'min', 'max'].map((k) => [k, list(s[k], d, k)])), ...(counts && { classes: counts }), ...(target && !classes && { target: { mean: y.mean, scale: y.scale, min: y.min, max: y.max } }) },
  };
}

/** Own numbers that came with the order, as a pack or inside the JSON. */
function ownIn({ head, n, d, X, y }) {
  const classes = classesIn(head.classes);
  if (y && classes) for (let i = 0; i < n; i++) if (!(Number.isInteger(y[i]) && y[i] >= 0 && y[i] < classes.length)) throw invalid('y', 'The answers do not fit the classes.');
  const from = head.from ?? null;
  if (from !== null && !whole(from, n, Number.MAX_SAFE_INTEGER)) throw invalid('from', 'This cannot be a sample of fewer rows than it has.');
  return { kind: 'own', rows: n, d, X, y, classes, columns: columnsIn(head.columns, d), target: targetIn(head.target), from };
}

/** An order as JSON → { model, where, …, data }. `data.kind` says which of the five it is. */
export function runIn(body) {
  const order = orderIn(body), data = plain(body.data);
  if (!data) return { ...order, data: { kind: 'none', rows: 0, d: 0, classes: null } };
  if (data.set !== undefined) {
    if (typeof data.set !== 'string' || !SLUG.test(data.set)) throw invalid('set', 'Which sample set?');
    if (data.rows !== undefined && data.rows !== null && !whole(data.rows, 1, 1e9)) throw invalid('rows', 'The number of rows must be a whole number.');
    if (data.seed !== undefined && data.seed !== null && !whole(data.seed, 0, 4294967295)) throw invalid('seed', 'The seed is a whole number from 0 to 4,294,967,295.');
    if (data.noise !== undefined && data.noise !== null && !(real(data.noise) && data.noise >= 0)) throw invalid('noise', 'The noise must be a number that is not negative.');
    return { ...order, data: { kind: 'set', set: data.set, rows: data.rows ?? null, seed: data.seed ?? null, noise: data.noise ?? null } };
  }
  if (data.dataset !== undefined) {
    if (typeof data.dataset !== 'string' || !ID.test(data.dataset)) throw new MlError(404, 'NOT_FOUND', 'This data set was not found. It may have been deleted.');
    return { ...order, data: { kind: 'dataset', dataset: data.dataset, recipe: recipeIn(data.recipe) } };
  }
  if (plain(data.file)) return { ...order, data: fileIn(data.file, data.stats) };
  const { d, x, y } = data;
  if (!whole(d, 1, LIMITS.columns)) throw invalid('d', `A table can have up to ${LIMITS.columns.toLocaleString('en-US')} columns.`);
  if (!Array.isArray(x) || !x.length || x.length % d || !x.every(real)) throw invalid('x', 'The numbers of the table could not be read.');
  const n = x.length / d;
  if (y !== undefined && y !== null && (!Array.isArray(y) || y.length !== n || !y.every(real))) throw invalid('y', `There should be ${n} answers, one for each row.`);
  return { ...order, data: ownIn({ head: data, n, d, X: Float64Array.from(x), y: y ? Float64Array.from(y) : null }) };
}
/** The same from a pack: its head has the order in `run`. */
export const runInPack = (pack) => ({ ...orderIn(pack.head.run), data: ownIn(pack) });

/** The head of a piece, held against its run. */
export function pieceIn({ head, n, d, y, X }, run, pass, part, answer) {
  const wrong = (why) => invalid('piece', `This piece does not fit the run: ${why}.`);
  if (head.pass !== pass || head.part !== part || head.of !== run.parts) throw wrong('it has another number');
  if (d !== run.columns) throw wrong(`it has ${d} columns`);
  if (answer !== 'none' && !y) throw wrong('the answers are missing');
  // Its rows lie behind each other in the file, or in up to 64 places of it.
  const spans = head.spans ?? [[head.from, n]];
  if (!Array.isArray(spans) || !spans.length || spans.length > 64 || !spans.every((s) => Array.isArray(s) && whole(s[1], 1, n) && whole(s[0], 0, run.rows - s[1])) || spans.reduce((sum, s) => sum + s[1], 0) !== n) throw wrong('its rows are beyond the end of the file');
  if (X.byteLength > PIECES.bytes) throw new MlError(413, 'TOO_LARGE', `A piece can have ${PIECES.bytes / MB} MB of numbers.`);
  if (y && run.classes) for (let i = 0; i < n; i++) if (!(Number.isInteger(y[i]) && y[i] >= 0 && y[i] < run.classes)) throw wrong('an answer is no class');
}

const number = (v, low, high, usual) => { const n = Number(v); return v !== undefined && Number.isInteger(n) && n >= low && n <= high ? n : usual; };
/** ?after=&limit= of a list. `after` is the time and id of the last line that was seen. */
export function pageIn(query) {
  const limit = number(query.limit, 1, LIMITS.pageMost, LIMITS.page), [, at, before] = /^(\d{1,15})\.([A-Za-z0-9_-]{22})$/.exec(typeof query.after === 'string' ? query.after : '') ?? [];
  return { limit, at: at ? Number(at) : Number.MAX_SAFE_INTEGER, before: before ?? '' };
}
export const nextOf = (rows, limit) => (rows.length > limit ? `${rows[limit - 1].createdAt}.${rows[limit - 1].id}` : null);
export const slugIn = (v) => (typeof v === 'string' && SLUG.test(v) ? v : null);
export const idIn = (v, what) => { if (typeof v !== 'string' || !ID.test(v)) throw new MlError(404, 'NOT_FOUND', `${what} was not found. It may have been deleted.`); return v; };
