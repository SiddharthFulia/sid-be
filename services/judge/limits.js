// Who may press how often. Nobody has a limit for the day: what somebody used puts them behind the others in the line
// (order.js), and who is alone may go on. These limits only keep the line short and the server quick. The counters of the
// presses are those of the whole server (services/swarm/rateLimit.js), so a restart doesn't begin them anew. Those of the
// requests stand in the memory of the API: whoever asks without end is told no before anything else is done for them.

import { take } from '../swarm/rateLimit.js';
import { LIMITS } from './config.js';
import { JudgeError } from './errors.js';
import { countAt, countOf } from './store.js';

const MINUTE = 60_000;
const kindOf = (who) => (who.signedIn ? 'account' : 'guest');
const many = (n, one, more = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;

const MANY = 20_000;
/** One thing for each address, for a while. Full, it forgets everybody at once: that costs nobody anything. */
class PerAddress {
  #all = new Map();
  get(ip, now) { const at = this.#all.get(ip); if (at && at.until <= now) { this.#all.delete(ip); return undefined; } return at; }
  set(ip, at) { if (this.#all.size >= MANY && !this.#all.has(ip)) this.#all.clear(); this.#all.set(ip, at); return at; }
}
const minutes = new PerAddress(), noPress = new PerAddress();
const minuteOf = (ip, now) => minutes.get(ip, now) ?? minutes.set(ip, { until: now + MINUTE, calls: 0, told: 0, bytes: 0 });

/** Every request, before anything of it is read. press: it wants to get into the line. bytes: what comes with it. told: it wants to hear what happened with a run. */
export function takeCall(ip, { press = false, bytes = 0, told = false } = {}, now = Date.now()) {
  const at = minuteOf(ip, now), no = press && noPress.get(ip, now);
  if (no) throw new JudgeError(429, 'RATE_MINUTE', no.message, { retryAfterMs: no.until - now });
  const wants = at.calls + 1 > LIMITS.ipCalls || (told && at.told + 1 > LIMITS.ipTold) || ((told || bytes) && at.bytes + bytes > LIMITS.ipBytes);
  if (wants) throw new JudgeError(429, 'RATE_MINUTE', 'Too many requests at once. Give it a moment.', { retryAfterMs: at.until - now });
  at.calls += 1;
  at.told += told ? 1 : 0;
  at.bytes += bytes;
}
/** What a stream has sent, when it is over. It is never ended for this, but the next one may have to wait. */
export const countBytes = (ip, bytes, now = Date.now()) => { minuteOf(ip, now).bytes += bytes; };

/** Everything that is asked before a press gets into the line. Throws the sentence for the page. */
export function takePress(who) {
  const is = kindOf(who), atOnce = LIMITS.atOnce[is];
  if (countOf(who.owner) >= atOnce) throw new JudgeError(429, 'AT_ONCE', `${many(atOnce, 'run')} of yours ${atOnce === 1 ? 'is' : 'are'} still at work or waiting. Let one finish, or stop it.`, { retryAfterMs: 2000 });
  if (countAt(who.ip) >= LIMITS.ipAtOnce) throw new JudgeError(429, 'AT_ONCE', 'Many runs from your network are waiting already. Give it a moment.', { retryAfterMs: 5000 });
  // The agents of the chat press too, in a program of their own: so the table counts (shared).
  const r = take([
    { name: `judge:${who.owner}`, ms: MINUTE, limit: LIMITS.perMinute[is], why: `You can press ${many(LIMITS.perMinute[is], 'time')} in a minute. Give it a moment.` },
    { name: `judge:${who.ip}`,    ms: MINUTE, limit: LIMITS.ipPerMinute,   shared: true, why: 'Very many runs came from your network in this minute. Give it a moment.' },
  ]);
  if (r.ok) return;
  // No press of this address can get in until then, whoever sends it.
  if (r.rule.name === `judge:${who.ip}`) noPress.set(who.ip, { until: Date.now() + r.retryAfterMs, message: r.rule.why });
  throw new JudgeError(429, 'RATE_MINUTE', r.rule.why, { retryAfterMs: r.retryAfterMs });
}

/** For the page: what it may send, and how often this visitor may press. */
export function limitsFor(who) {
  const is = who ? kindOf(who) : 'guest';
  return { codeBytes: LIMITS.codeBytes, ownTests: LIMITS.ownTests, ownBytes: LIMITS.ownBytes, perMinute: LIMITS.perMinute[is], atOnce: LIMITS.atOnce[is] };
}
