// The frames of a training that go out in one event. Whoever watches gets every one of them while they are small, so
// that a quick run can be looked at step by step; when they get large, or the run a long one, the newest words and the
// sum of the pictures.

import { plain } from './thin.js';

const MOST = 200, ALL = 16, KEYS = ['phase', 'step', 'of', 'say', 'eq', 'put', 'values', 'views'];
const object = (v) => v && typeof v === 'object' && !Array.isArray(v);

export class Frames {
  /** bytes: of one event. left: of the whole run, so that a long one keeps room for its last pictures. */
  constructor(bytes, left = bytes * ALL) { Object.assign(this, { bytes, left, list: left > 0 ? [] : null, size: 0 }); }
  add(frame) {
    if (!this.list) return;
    const one = plain(Object.fromEntries(KEYS.filter((key) => frame[key] !== undefined).map((key) => [key, frame[key]])));
    this.size += JSON.stringify(one).length;
    if (this.size > Math.min(this.bytes, this.left) || this.list.length >= MOST) this.list = null; else this.list.push(one);
  }
  /** All since the last time, or null when they were too many or too large. A single one is better said the short way. */
  take() {
    const list = this.list?.length > 1 ? this.list : null;
    if (list) this.left -= this.size;
    Object.assign(this, { list: this.left > 0 ? [] : null, size: 0 });
    return list;
  }
}

/** Puts the change of the pictures `views` on top of `into` and gives it. */
export function merge(into, views) {
  const all = into ?? {};
  for (const key in views) {
    const now = views[key], before = all[key];
    if (!now || !before) { all[key] = now; continue; }
    all[key] = { ...before, ...now };
    if (before.points && now.points && !Array.isArray(now.points)) all[key].points = { ...before.points, ...now.points };
  }
  return all;
}

/** What the PC sent: { frames } when they are fine, else { frame, views } that say the same in short, or nothing. */
export function framesIn(sent, bytes, left) {
  const list = Array.isArray(sent) ? sent.filter(object) : [];
  if (!list.length) return {};
  const all = new Frames(bytes, left);
  for (const frame of list) all.add(frame);
  const frames = all.take();
  if (frames) return { frames, left: all.left };
  const views = list.reduce((sum, frame) => (object(frame.views) ? merge(sum, frame.views) : sum), null);
  return { frame: list.at(-1), ...(views && { views }) };
}
