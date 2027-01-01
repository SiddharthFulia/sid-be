// How long a run will take here: what every run needs before its first step, and then so much for each step of
// arithmetic its model says it has (cost().ops). Both are learned from the runs that are done. Small ones only teach the
// first, because next to nothing of their time is arithmetic; of the others a large one counts more than a small one.

const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const FADES = 0.95;                                     // of what was seen before, with each run

export class Pace {
  /** start: ms before the first step. perOp: ms for one step, until runs say better. trust: so many steps the first value counts for. wide: how wrong it may be. */
  constructor({ start, perOp, trust, wide }) { Object.assign(this, { start, first: { start, perOp }, trust, wide, all: { ops: 0, ms: 0 }, models: new Map() }); }

  get perOp() { const { perOp } = this.first; return clamp((this.all.ms + this.trust * perOp) / (this.all.ops + this.trust), perOp / this.wide, perOp * this.wide); }
  /** What a model says of its work can be off by some factor, and it is the same one each time. */
  of(model) {
    const seen = this.models.get(model), usual = this.perOp, trust = this.trust / 4;
    return seen ? clamp((seen.ms + trust * usual) / (seen.ops + trust), usual / 20, usual * 20) : usual;
  }
  guess(model, ops) { return this.start + ops * this.of(model); }

  learn(model, ops, ms) {
    if (!(ops > 0) || !(ms > 0)) return;
    if (ops * this.perOp < 300) { this.start = clamp(0.8 * this.start + 0.2 * ms, this.first.start / 4, this.first.start * 6); return; }
    const work = Math.max(0, ms - this.start), add = (to) => { to.ops = to.ops * FADES + ops; to.ms = to.ms * FADES + work; return to; };
    add(this.all);
    this.models.set(model, add(this.models.get(model) ?? { ops: 0, ms: 0 }));
  }
}
/** How fast the numbers of files came in lately, over whatever lines the visitors had. Nothing is said before one did. */
export class Arrivals {
  constructor() { Object.assign(this, { numbers: 0, ms: 0 }); }
  learn(numbers, ms) { if (numbers > 0 && ms > 0) Object.assign(this, { numbers: this.numbers * 0.5 + numbers, ms: this.ms * 0.5 + ms }); }
  /** ms for so many, or null. */
  guess(numbers) { return this.numbers ? (numbers * this.ms) / this.numbers : null; }
}
export const paceOf = { server: () => new Pace({ start: 300, perOp: 3e-6, trust: 1e9, wide: 8 }), gpu: () => new Pace({ start: 2500, perOp: 2e-7, trust: 1e10, wide: 30 }) };
