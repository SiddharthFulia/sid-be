// Who may press how often. The counters of the presses are those of the whole server (services/swarm/rateLimit.js), so a
// restart doesn't begin them anew. Those of a single minute stand in the memory of the API: whoever asks without end is told
// no before anything else is done for them. What costs is the time of the processor, and that is known when a press is over, so it is counted then
// and looked at before the next one.

import { take, usedNow } from '../swarm/rateLimit.js';
import { DAY, LIMITS } from './config.js';
import { JudgeError } from './errors.js';
import { countAt, countOf } from './store.js';

const MINUTE = 60_000;
const atMidnight = (now = Date.now()) => DAY - (now % DAY);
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
  if (no) throw new JudgeError(429, no.code, no.message, { retryAfterMs: no.until - now });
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
  const spent = (name, limit) => usedNow(name, DAY) >= limit;
  if (spent(`judge:s:${who.owner}`, LIMITS.seconds[is])) throw new JudgeError(429, 'RATE_DAY', `Your programs used all of today's ${many(LIMITS.seconds[is] / 60, 'minute')} on our server. It starts again at midnight UTC.`, { retryAfterMs: atMidnight() });
  if (spent(`judge:s:${who.ip}`, LIMITS.ipSeconds)) throw new JudgeError(429, 'RATE_DAY', 'Your network used all of its time on our server today. It starts again at midnight UTC.', { retryAfterMs: atMidnight() });
  if (spent('judge:s:all', LIMITS.allSeconds)) throw new JudgeError(503, 'FULL_DAY', 'Our server has run as much code today as it can. It starts again at midnight UTC.', { retryAfterMs: atMidnight() });
  const r = take([
    { name: `judge:${who.owner}`, ms: MINUTE, limit: LIMITS.perMinute[is], why: `You can press ${many(LIMITS.perMinute[is], 'time')} in a minute. Give it a moment.` },
    { name: `judge:${who.ip}`,    ms: MINUTE, limit: LIMITS.ipPerMinute,   why: 'Very many runs came from your network in this minute. Give it a moment.' },
    { name: `judge:${who.owner}`, ms: DAY,    limit: LIMITS.perDay[is],    why: `You have used today's ${many(LIMITS.perDay[is], 'run')}. They start again at midnight UTC.` },
    { name: `judge:${who.ip}`,    ms: DAY,    limit: LIMITS.ipPerDay,      why: 'Your network has used its runs for today. They start again at midnight UTC.' },
  ]);
  if (r.ok) return;
  const code = r.rule.ms === DAY ? 'RATE_DAY' : 'RATE_MINUTE';
  // No press of this address can get in until then, whoever sends it.
  if (r.rule.name === `judge:${who.ip}`) noPress.set(who.ip, { until: Date.now() + r.retryAfterMs, code, message: r.rule.why });
  throw new JudgeError(429, code, r.rule.why, { retryAfterMs: r.retryAfterMs });
}

/** A press is over. What it needed counts for its visitor, for the address and for everybody. */
export function countTime({ owner, ip, cpuMs }) {
  const cost = Math.ceil(cpuMs / 1000);
  if (cost > 0) take([owner, ip, 'all'].map((name) => ({ name: `judge:s:${name}`, ms: DAY, limit: Infinity, cost })));
}

/** For the page: what it may send, and what is left for this visitor. */
export function limitsFor(who) {
  const is = who ? kindOf(who) : 'guest';
  return {
    codeBytes: LIMITS.codeBytes, ownTests: LIMITS.ownTests, ownBytes: LIMITS.ownBytes, perMinute: LIMITS.perMinute[is], perDay: LIMITS.perDay[is], secondsPerDay: LIMITS.seconds[is], atOnce: LIMITS.atOnce[is],
    ...(who && { left: { runs: Math.max(0, LIMITS.perDay[is] - usedNow(`judge:${who.owner}`, DAY)), seconds: Math.max(0, LIMITS.seconds[is] - usedNow(`judge:s:${who.owner}`, DAY)) } }),
  };
}
