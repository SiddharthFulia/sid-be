// The values of a training over its steps, for both places. However long it was, at most 1,000 points are kept:
// when there are more, every second one goes, and from then on only every second new one comes in.

import { LIMITS } from './config.js';

const number = (v) => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toPrecision(6)) : null);
const NAME = /^[\w .:%/()-]{1,40}$/;
const MOST_LINES = 24;

export class Curves {
  constructor() { Object.assign(this, { step: [], lines: new Map(), every: 1, seen: 0, last: null }); }
  add(points) {
    for (const point of Array.isArray(points) ? points : []) {
      const step = number(point?.step);
      if (step === null) continue;
      this.last = point;
      if (this.seen++ % this.every) continue;
      this.put(step, point);
      if (this.step.length > LIMITS.curvePoints - 1) this.halve();
    }
  }
  put(step, point) {
    const at = this.step.push(step) - 1;
    for (const key in point) if (key !== 'step' && !this.lines.has(key) && NAME.test(key) && this.lines.size < MOST_LINES) this.lines.set(key, new Array(at).fill(null));
    for (const [key, line] of this.lines) line.push(number(point[key]));
  }
  halve() {
    const half = (list) => list.filter((_, i) => i % 2 === 0);
    this.step = half(this.step);
    for (const [key, line] of this.lines) this.lines.set(key, half(line));
    this.every *= 2;
  }
  /** { step: […], loss: […], … }, always with the last point. */
  shown() {
    if (!this.step.length) return null;
    const end = number(this.last.step);
    if (end !== this.step.at(-1)) this.put(end, this.last);
    return { step: this.step, ...Object.fromEntries(this.lines) };
  }
}
