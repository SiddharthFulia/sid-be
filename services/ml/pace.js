// How long a run will take here: what every run needs before its first step, and then so much for each step of
// arithmetic its model says it has (cost().ops). Both are learned from the runs that are done. The line tells its waits
// with it, and plan.js refuses what would take longer than a run may have.
//
// A run that hung for minutes, or one that was done early, must not decide about the next one, least of all shut a model
// out. So nothing is added up:
// - what a step of a model takes is the middle one of its last five runs. Where there are fewer than three, the usual
//   pace stands in for those that are missing: one run alone changes nothing, two have to agree
// - a run of less than five seconds can show that a model is quick, but not that it is slow: most of its time is no arithmetic
// - a run that used up all its time has not done all its steps. They take at least so long, and no less than was thought
// - no model counts as slower than `slow` times the usual pace. So whatever its last runs were like, one that needs a
//   fifth of the time at the usual pace is always let in, and sets it right
// - the usual pace is the middle one of all models seen here and of the first value, which counts for three of them
// - a model that was not seen here twice gets the benefit of the doubt (config.js): cost() is an upper bound, and a run
//   that is cut off still gives the model it has by then
import { CARD, SERVER } from './config.js';

const LAST = 5, FEW = 3, AGREE = 2, SHORT_MS = 5000;
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const middle = (list) => { const s = [...list].sort((a, b) => a - b), at = s.length >> 1; return s.length % 2 ? s[at] : (s[at - 1] + s[at]) / 2; };
/** The middle one, with `usual` for those that are missing. */
const settled = (list, usual) => middle(list.length < FEW ? [...list, ...Array(FEW - list.length).fill(usual)] : list);
const add = (list, v, most = LAST) => { list.push(v); if (list.length > most) list.shift(); };

export class Pace {
  /** start: ms before the first step. perOp: ms for one step, until runs say better. wide: how wrong that may be. quick, slow: how far a model may be from the usual pace. place: SERVER or CARD. */
  constructor({ start, perOp, wide, quick, slow, place }) { Object.assign(this, { first: { start, perOp }, wide, quick, slow, place, starts: [], models: new Map() }); }

  get start() { return settled(this.starts, this.first.start); }
  get perOp() {
    const { perOp } = this.first;
    return clamp(middle([perOp, perOp, perOp, ...[...this.models.values()].map(middle)]), perOp / this.wide, perOp * this.wide);
  }
  /** ms for one step of this model. What it says of its work can be off by some factor, and it is the same one each time. */
  of(model) {
    const usual = this.perOp, seen = this.models.get(model);
    return seen ? clamp(settled(seen, usual), usual / this.quick, usual * this.slow) : usual;
  }
  guess(model, ops) { return this.start + ops * this.of(model); }
  knows(model) { return this.models.get(model)?.length >= AGREE; }
  /** ms: a run that is expected to take longer is refused. */
  most(model) { const { trainMs, doubt } = this.place; return trainMs * (this.knows(model) ? doubt.known : doubt.fresh); }

  learn(model, ops, ms) {
    if (!(ops > 0) || !(ms > 0)) return;
    const usual = this.perOp;
    // Next to nothing of its time is arithmetic, so it only teaches the start.
    if (ops * usual < 300) { add(this.starts, ms, 9); return; }
    const one = Math.max(0, ms - this.start) / ops, seen = ms < SHORT_MS ? Math.min(one, usual) : ms >= this.place.trainMs ? Math.max(one, this.of(model)) : one;
    if (!this.models.has(model)) this.models.set(model, []);
    add(this.models.get(model), seen);
  }
  /** For the page, which tells the time and the limit with the same numbers. */
  shown() {
    // Not rounded: with three digits the page offered a number of rows now and then that was refused again.
    const numbers = (model) => ({ stepMs: this.of(model), mostMs: this.most(model) });
    return { startMs: this.start, ...numbers(''), models: Object.fromEntries([...this.models.keys()].filter((model) => this.knows(model)).sort().map((model) => [model, numbers(model)])) };
  }
}
/**
 * How fast the numbers of files came in lately, over whatever lines the visitors had. Until one did it is a guess: a
 * million a second, that is 20 Mbit of a home line. It counts for one second of sending, so the first file corrects it.
 * The guess is good enough to compare two places with, but nobody is told a wait that comes from it (`known`).
 */
export class Arrivals {
  constructor() { Object.assign(this, { numbers: 1e6, ms: 1000, known: false }); }
  learn(numbers, ms) { if (numbers > 0 && ms > 0) Object.assign(this, { known: true, numbers: this.numbers * 0.5 + numbers, ms: this.ms * 0.5 + ms }); }
  /** ms for so many. */
  guess(numbers) { return (numbers * this.ms) / this.numbers; }
}
/**
 * How long it took lately from asking somebody for the first piece of a file until it was here: the middle one of the
 * last nine, for each number in it. Before anybody sent one nobody can say, and nothing is guessed.
 */
export class Firsts {
  constructor() { this.seen = []; }
  learn(numbers, ms) { if (numbers > 0 && ms > 0) add(this.seen, ms / numbers, 9); }
  guess(numbers) { return this.seen.length ? middle(this.seen) * numbers : null; }
}
// The first values. Server: on an ARM machine of GitHub the runs of tests/ml/speed.mjs that took over 1.5 s needed 0.61 to
// 2.54 ns a step, the middle one 0.86 (1 Jan 2027). Ours is likely slower, an older core that has the rest of the API to do
// as well: so 1.7 times the middle. Too slow is the better mistake, a model not seen here yet may have twice the time anyway.
// Card: what the pictures took there.
export const paceOf = {
  server: () => new Pace({ start: 600, perOp: 1.5e-6, wide: 4, quick: 100, slow: 5, place: SERVER }),
  gpu: () => new Pace({ start: 5000, perOp: 7e-8, wide: 30, quick: 30, slow: 30, place: CARD }),
};
/** How fast it goes here, for the lines and for plan.js. */
export const paces = { server: paceOf.server(), gpu: paceOf.gpu() };
