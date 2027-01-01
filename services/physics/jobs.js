// What the thread of controllers/physics and controllers/chernobyl does (helpers/side.js). A minute in steps of a
// millisecond is a second of calculating for one pendulum, and 64 of them may be asked for at once.

import { Side } from '../../helpers/side.js';
import { asAnswer, asJson } from '../../helpers/asBytes.js';
import { phasePortrait, simulate, stepRK4 } from './doublePendulum.js';
import { simulate as runReactor } from './reactor.js';

/** The one thread for all of it, behind everything else that wants the processor. */
export const sums = new Side('../services/physics/jobs.js', { idle: 30_000, nice: 10 });

/** `times`: { duration, dt }, which are told again in the answer. */
export function pendulum(params, initial, times) {
  const out = simulate(params, initial, times);
  return { ...asAnswer({ ...out, ...times }), points: out.series.length };
}

export const phase = (params, initials, times) => asAnswer({ ...phasePortrait(params, initials, times), ...times });

const MAX_POINTS = 2000;
const apart = (a, b) => Math.hypot(a.t1 - b.t1, a.t2 - b.t2, a.w1 - b.w1, a.w2 - b.w2);

/** Two pendulums whose first angle differs by `epsilon`: how far they come apart. null when they don't differ at all. */
export function lyapunov(params, initial, { duration, dt, epsilon }) {
  let a = { ...initial };
  let b = { ...initial, t1: initial.t1 + epsilon };
  const sep0 = apart(a, b);
  if (!(sep0 > 0)) return null;

  const steps = Math.max(1, Math.floor(duration / dt));
  // Downsample the {t, sep} series to <= 2000 points to match the FE
  // plot budget without dropping the endpoint (needed for λ).
  const stride = Math.max(1, Math.ceil((steps + 1) / MAX_POINTS));

  const series = [{ t: 0, sep: sep0 }];
  let sepEnd = sep0;
  for (let i = 1; i <= steps; i++) {
    a = stepRK4(a, params, dt);
    b = stepRK4(b, params, dt);
    sepEnd = apart(a, b);
    if (i % stride === 0 || i === steps) series.push({ t: Number((i * dt).toFixed(6)), sep: sepEnd });
  }

  // Endpoint estimate. If separations went to zero (numerical underflow)
  // or NaN, report null instead of ±Infinity.
  let found = null;
  if (Number.isFinite(sepEnd) && sepEnd > 0) {
    found = Math.log(sepEnd / sep0) / duration;
    if (!Number.isFinite(found)) found = null;
  }
  return { ...asAnswer({ lyapunov: found, series, duration, dt, epsilon }), lyapunov: found };
}

/** `json`: the whole result. Two routes answer with it, each with its own words around it. */
export function reactor(question) {
  const out = runReactor(question);
  return { json: asJson(out).bytes, points: out.series.length, events: out.events.length, verdict: out.verdict };
}
