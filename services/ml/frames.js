// The frames of a training on their way to whoever watches, here and for what the PC sends. Every frame keeps its words
// and its curves. Its pictures are large (the coloured ground of a plane alone has 30 KB), so as many frames have them as
// there is room for, evenly spread, the first and the newest always. What a picture that is left out had changed is in
// the next one that stays.

import { plain } from './thin.js';

const MOST = 400, ALL = 16, WORDS = ['phase', 'step', 'of', 'say', 'eq', 'put', 'values'];
const object = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** Puts the change of the pictures `views` on top of `into` and gives the sum. Neither is changed. */
export function merge(into, views) {
  const all = { ...into };
  for (const key in views) {
    const now = views[key], before = all[key];
    if (!now || !before) { all[key] = now; continue; }
    all[key] = { ...before, ...now };
    if (before.points && now.points && !Array.isArray(now.points)) all[key].points = { ...before.points, ...now.points };
  }
  return all;
}
/** A view that was taken away and comes back can't be said in one step. */
export const undoes = (sum, views) => !!sum && !!views && Object.keys(views).some((key) => views[key] && (sum[key] === null || (sum[key]?.points === null && views[key].points)));

/** About how long this is as JSON, without making it. A list of numbers is judged by some of them. */
const digits = (v) => (Number.isInteger(v) ? (v > -1 && v < 10 ? 2 : 5) : 9);
function weigh(v, key = '') {
  if (typeof v === 'number') return digits(v);
  if (v === null || typeof v !== 'object') return typeof v === 'string' ? v.length + 3 : 5;
  const size = v.length;
  if (size && typeof v[0] === 'number') {
    let sum = 0, n = 0;
    for (let i = 0, step = Math.max(1, Math.floor(size / 50)); i < size; i += step, n++) sum += typeof v[i] === 'number' ? digits(v[i]) : weigh(v[i]);
    return 2 + (sum / n) * size * (key === 'p' ? 0.67 : 1);
  }
  let sum = 2;
  if (Array.isArray(v)) for (const one of v) sum += weigh(one); else for (const name in v) sum += name.length + 4 + weigh(v[name], name);
  return sum;
}
/** The numbers of a ground are colours: a thousandth of their span is finer than anybody sees. */
function coarse(list) {
  let low = Infinity, high = -Infinity;
  for (const v of list) if (Number.isFinite(v)) { if (v < low) low = v; if (v > high) high = v; }
  const places = high > low ? Math.ceil(Math.log10(1000 / (high - low)) - 1e-9) : -1, by = 10 ** places;
  return places < 0 || places > 12 ? plain(list) : Array.from(list, (v) => (Number.isFinite(v) ? Math.round(v * by) / by : null));
}
const listed = (v) => ArrayBuffer.isView(v) || Array.isArray(v);
/** Pictures as JSON takes them. */
export function drawn(views) {
  const all = {};
  for (const key in views) {
    const { field, ...rest } = object(views[key]) ? views[key] : {};
    if (!object(field)) { all[key] = plain(views[key]); continue; }
    const { v, p, ...of } = field;
    all[key] = { ...plain(rest), field: { ...plain(of), ...(v !== undefined && { v: listed(v) ? coarse(v) : plain(v) }), ...(p !== undefined && { p: listed(p) ? coarse(p) : plain(p) }) } };
  }
  return all;
}

export class Frames {
  /** bytes: of one event, 0 when only the newest frame counts. left: of the whole run, so that a long one keeps room for its last pictures. */
  constructor(bytes, left = bytes * ALL) { Object.assign(this, { bytes, left }); this.clear(); }
  clear() { Object.assign(this, { list: [], held: 0, sum: null, short: this.left <= 0 }); }

  add(frame) {
    const words = {}, views = object(frame.views) ? frame.views : null;
    for (const key of WORDS) if (frame[key] !== undefined) words[key] = frame[key];
    this.sum = views ? merge(this.sum, views) : this.sum;
    if (this.list.length >= MOST) this.short = true;
    if (this.short) { this.list = [{ words, views: null, size: 0 }]; return; }
    const size = views ? weigh(views) : 0;
    this.list.push({ words: plain(words), views, size });
    this.held += size;
    if (this.held > 2 * ALL * this.bytes) this.fit(ALL * this.bytes);     // nobody has that much room: it need not lie in memory until then
  }
  undoes(views) { return undoes(this.sum, views); }

  /** Leaves as many pictures as have room together, at least the newest. */
  fit(room) {
    const have = this.list.filter((f) => f.views), most = have.length - 1;
    for (let k = have.length; this.held > room && k > 1;) {
      k = Math.max(1, Math.min(k - 1, Math.floor((k * room) / this.held)));
      const stay = new Set(k === 1 ? [most] : Array.from({ length: k }, (_, i) => Math.round((i * most) / (k - 1))));
      let sum = null; this.held = 0;
      have.forEach((f, i) => {
        sum = sum ? merge(sum, f.was ??= f.views) : f.was ??= f.views;
        f.views = null;
        if (!stay.has(i)) return;
        f.views = sum; f.size = weigh(sum); this.held += f.size; sum = null;
      });
    }
    for (const f of have) delete f.was;
  }

  /**
   * All since the last time, as parts of an event each, in order: { frames, points } with the newest frame as phase, step and of,
   * or one without `frames`, which has the words of the newest and the sum of the pictures. last: nothing comes after this.
   */
  take(last = false) {
    const { list, sum, bytes } = this, newest = list.at(-1);
    if (!newest) return [];
    const words = this.short ? 0 : list.reduce((n, f) => n + JSON.stringify(f.words).length, 0), room = last ? this.left : this.left / 3;
    if (this.short || list.length === 1 || words > room / 2) { this.clear(); return [{ ...plain(newest.words), ...(sum && { views: drawn(sum) }) }]; }
    this.fit(room - words);
    const parts = [];
    let part = null, size = 0;
    for (const { words: said, views } of list) {
      const frame = views ? { ...said, views: drawn(views) } : said, more = JSON.stringify(frame).length;
      if (!part || size + more > bytes) { parts.push(part = { frames: [], points: [] }); size = 0; }
      size += more; this.left -= more;
      part.frames.push(frame);
      Object.assign(part, { phase: frame.phase, step: frame.step, of: frame.of });
      if (object(said.values)) part.points.push({ step: said.step, ...said.values });
    }
    this.clear();
    return parts;
  }
}

/** What the PC sent: the parts of it in order (see take), and how much is left for the whole run. None when it sent no frames. */
export function framesIn(sent, bytes, left) {
  const list = Array.isArray(sent) ? sent.filter(object) : [], all = new Frames(bytes, left), parts = [];
  for (const frame of list) {
    if (all.undoes(frame.views)) parts.push(...all.take());
    all.add(frame);
  }
  return { parts: [...parts, ...all.take()], left: all.left };
}
