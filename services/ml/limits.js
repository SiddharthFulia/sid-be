// How much one person, one address and everybody together may ask for. The counters are those of the whole
// server (services/swarm/rateLimit.js), so a restart doesn't empty them. Time at work is counted when a run
// gives its place back, by the seconds it really had it.

import { byNumber } from '../player/store.js';
import { take, usedNow } from '../swarm/rateLimit.js';
import { CARD, DAY, LIMITS, MB, SERVER } from './config.js';
import { MlError } from './errors.js';
import { paces } from './pace.js';
import { tables } from './schema.js';
import { ease } from './pictures.js';
import { keptBytes, kindOf, roomOf, totalCap, waitingBytes, waitingCap } from './store.js';

const MINUTE = 60_000, HOUR = 60 * MINUTE, MANY = Number.MAX_SAFE_INTEGER;
const words = (ms) => { const n = Math.ceil(ms / MINUTE); return n < 2 ? 'in a minute' : n < 90 ? `in ${n} minutes` : `in ${Math.ceil(n / 60)} hours`; };
const times = (limit) => ({ ms: MINUTE, limit });
const tonight = 'It starts again at midnight UTC.';
const HERE = 'Training in the browser works as always.';

function count(rules) {
  const { ok, rule, retryAfterMs } = take(rules.map((r) => ({ ...r, name: `ml:${r.name}` })));
  if (!ok) throw new MlError(429, rule.code ?? 'RATE_MINUTE', `${rule.say} ${rule.code && rule.code !== 'RATE_MINUTE' ? tonight : `Try again ${words(retryAfterMs)}.`}`, { retryAfterMs });
}
/** So often in a minute, for a person and for all behind the same address. */
const often = (name, limit, say) => ({ owner, ip }) => count([
  { name: `${name}:${owner}`, ...times(LIMITS[limit][kindOf(owner)]), say },
  { name: `${name}:ip:${ip}`, ...times(LIMITS.ip[limit]), say: 'Very many people behind your internet connection are here right now.' },
]);
export const takeCall = often('call', 'callsPerMinute', 'Too many requests.');
/** An order is looked at closely before it counts as a run, and that is work too. */
export const takeTry = often('try', 'triesPerMinute', 'That was a lot of runs at once.');
export const takePieceCall = often('piece', 'piecesPerMinute', 'Too many pieces at once.');
/** New bytes, so that nobody fills the disk by deleting and sending again. */
export const takeBytes = ({ owner, ip }, bytes) => count([
  { name: `bytes:${owner}`, ms: DAY, limit: LIMITS.newBytes[kindOf(owner)], cost: bytes, code: 'RATE_DAY', say: 'You have sent a lot of new data today.' },
  { name: `bytes:ip:${ip}`, ms: DAY, limit: LIMITS.ip.newBytes, cost: bytes, code: 'RATE_DAY', say: 'A lot of new data came from your internet connection today.' },
]);

export const takePieceBytes = (owner, ip, bytes) => {
  const code = 'PIECES_USED', say = `The data of large files that can be sent in a day are used up. A sample of the file still trains, and the whole file trains in the browser.`;
  count([
    { name: `pieces:${owner}`, ms: DAY, limit: LIMITS.pieceBytes[kindOf(owner)], cost: bytes, code, say },
    { name: `pieces:ip:${ip}`, ms: DAY, limit: LIMITS.ip.pieceBytes, cost: bytes, code, say },
    { name: 'pieces:all', ms: DAY, limit: LIMITS.allPieceBytes, cost: bytes, code, say: 'The server took as much data of large files today as it can. The whole file trains in the browser.' },
  ]);
};

// ── Time at work ────────────────────────────────────────────────

const secondsOf = (lane) => (lane === 'server' ? [LIMITS.serverSeconds, LIMITS.allServerSeconds] : [LIMITS.gpuSeconds, LIMITS.allGpuSeconds]);
const used = (name, ms = DAY) => usedNow(`ml:${name}`, ms);
/**
 * When the card was at work in the last hours, longer than any run has its place. Several runs train on it side by side, and the day of everybody is how long
 * the card works, not the sum of their times: so each moment is counted once. Parts of a second wait for the next time.
 */
class AtWork {
  constructor() { Object.assign(this, { spans: [], rest: 0 }); }
  /** How much of this time isn't counted yet, in ms. */
  fresh(from, to) { return this.spans.reduce((left, [a, b]) => left - Math.max(0, Math.min(b, to) - Math.max(a, from)), Math.max(0, to - from)); }
  /** Counts it, and gives the full seconds that are new. */
  add(from, to) {
    const ms = this.fresh(from, to) + this.rest, touch = this.spans.filter(([a, b]) => a <= to && b >= from), seconds = Math.floor(ms / 1000);
    this.rest = ms - seconds * 1000;
    if (to > from) this.spans = [...this.spans.filter((one) => !touch.includes(one) && one[1] > to - 3 * HOUR), [Math.min(from, ...touch.map(([a]) => a)), Math.max(to, ...touch.map(([, b]) => b))]];
    return seconds;
  }
}
const card = new AtWork();
/** A run was at work there from then to then. On the server each has a processor of its own, so there the times are added together. */
export function addWork(owner, ip, lane, from, to) { const seconds = (to - from) / 1000; addTime(owner, ip, lane, seconds, lane === 'gpu' ? card.add(from, to) : undefined); }
/** Is the day of this person over, or that of everybody, with what those at work have used by now? since: when this run began, first: the first of all that are at work there. */
export function isUsedUp(owner, lane, since, first, now) {
  const [mine, all] = secondsOf(lane), seconds = (now - since) / 1000;
  return mine[kindOf(owner)] - used(`time:${lane}:${owner}`) <= seconds || all - used(`time:${lane}:all`) <= (lane === 'gpu' ? card.fresh(first, now) / 1000 : seconds);
}
export function timeLeft(owner, lane, ip = null) {
  const [mine, all] = secondsOf(lane);
  return Math.max(0, Math.min(mine[kindOf(owner)] - used(`time:${lane}:${owner}`), all - used(`time:${lane}:all`), ip ? all * LIMITS.ip.time - used(`time:${lane}:ip:${ip}`) : Infinity));
}
/** all: what it costs of the day of everybody, when that is less. */
export function addTime(owner, ip, lane, seconds, all = Math.max(1, Math.ceil(seconds))) {
  const cost = Math.max(1, Math.ceil(seconds));
  take([owner, 'all', ...(ip ? [`ip:${ip}`] : [])].map((name) => ({ name: `ml:time:${lane}:${name}`, ms: DAY, limit: MANY, cost: name === 'all' ? all : cost })));
}

// ── Room ────────────────────────────────────────────────────────

const tooMany = (mine, what, kind) => what !== null && mine[what] >= LIMITS[what][kind];
/** null when `bytes` more fit, else the code of what is full. what: 'datasets', 'runs' or 'models', or null when something that is there already grows. */
export function roomLeft(owner, what, bytes) {
  const mine = roomOf(owner), kind = kindOf(owner);
  if (tooMany(mine, what, kind) || mine.bytes + bytes > LIMITS.bytes[kind]) return 'FULL';
  // The numbers of a run that waits are gone when it is over, so they have a room of their own. What it leaves behind has to have some too.
  return (what === 'runs' ? waitingBytes() + bytes > waitingCap() || keptBytes() > totalCap() : keptBytes() + bytes > totalCap()) ? 'DISK_FULL' : null;
}
const NAMES = { datasets: 'data sets', runs: 'runs', models: 'models' };
export function assertRoom(owner, what, bytes) {
  const code = roomLeft(owner, what, bytes), kind = kindOf(owner);
  // It can be deleted while 8 MB come in and are written. Nothing of it may begin after that.
  if (kind === 'account' && !byNumber(owner.slice(2))) throw new MlError(404, 'NOT_FOUND', 'This account is gone.');
  if (code === 'DISK_FULL') { ease(); throw new MlError(507, 'DISK_FULL', `The server has no room for ${what === 'runs' ? 'the numbers of another run' : 'anything new'} right now. ${HERE}`); }
  if (code) throw new MlError(507, 'FULL', tooMany(roomOf(owner), what, kind) ? `You have ${LIMITS[what][kind]} ${NAMES[what]}, and that is the most. Delete some to make room.` : `Your ${Math.round(LIMITS.bytes[kind] / MB)} MB are full. Delete data sets, runs or models to make room.`);
}

// ── A new run ───────────────────────────────────────────────────

const WHERE = { server: 'on the server', gpu: 'on the graphics card' };
/** Everything that costs nothing to refuse, before anything is worked out. */
export function assertMayRun({ owner, ip }, lane, soonMs = 120_000) {
  const { q } = tables(), kind = kindOf(owner), numbers = lane === 'server' ? SERVER : CARD;
  const active = q.countActive.pluck().get({ owner }), from = q.activeFrom.pluck().get({ ipHash: ip });
  if (active >= LIMITS.atOnce[kind]) throw new MlError(429, 'TOO_MANY', `${active === 1 ? 'One run of yours is' : `${active} runs of yours are`} waiting or training already. Wait until one is done, or stop it.`, { retryAfterMs: 30_000 });
  if (from >= LIMITS.ip.atOnce) throw new MlError(429, 'TOO_MANY', `${from} runs from this internet connection are waiting or training already. Try again when one of them is done. ${HERE}`, { retryAfterMs: 30_000 });
  if (q.countWaiting.pluck().get({ lane }) >= numbers.queue) throw new MlError(503, 'QUEUE_FULL', `The line ${WHERE[lane]} is full right now. Try again ${words(soonMs)}. ${HERE}`, { retryAfterMs: soonMs });
  if (q.countPaused.pluck().get({ owner }) >= LIMITS.paused[kind]) throw new MlError(429, 'TOO_MANY', 'Runs of yours are paused. Go on with them or stop them first.', { retryAfterMs: 30_000 });
  if (timeLeft(owner, lane, ip) <= 0) throw new MlError(429, 'TIME_USED', `The training time ${WHERE[lane]} for today is used up. ${tonight} ${HERE}`, { retryAfterMs: DAY - (Date.now() % DAY) });
}
export function takeRun({ owner, ip }) {
  const kind = kindOf(owner), day = 'RATE_DAY', often = 'That was a lot of runs at once.', all = 'Very many people are training right now.';
  count([
    { name: `run:${owner}`, ms: MINUTE, limit: LIMITS.runsPerMinute[kind], say: often },
    { name: `run:ip:${ip}`, ms: MINUTE, limit: LIMITS.ip.runsPerMinute, say: often },
    { name: 'run:all', ms: MINUTE, limit: LIMITS.allPerMinute, say: all },
    { name: `run:${owner}`, ms: DAY, limit: LIMITS.runsPerDay[kind], code: day, say: 'You have used the runs of today.' },
    { name: `run:ip:${ip}`, ms: DAY, limit: LIMITS.ip.runsPerDay, code: day, say: 'The runs of today are used up here.' },
    { name: 'run:all', ms: DAY, limit: LIMITS.allPerDay, code: day, say: 'The server has trained as many models as it can today.' },
  ]);
}

/** What somebody has left, for GET /status. */
export function allowance({ owner, ip }) {
  const kind = kindOf(owner), mine = roomOf(owner);
  return {
    runsLeft: Math.max(0, Math.min(LIMITS.runsPerDay[kind] - used(`run:${owner}`), LIMITS.ip.runsPerDay - used(`run:ip:${ip}`), LIMITS.allPerDay - used('run:all'))),
    secondsLeft: { server: Math.floor(timeLeft(owner, 'server', ip)), gpu: Math.floor(timeLeft(owner, 'gpu', ip)) },
    bytesLeft: Math.max(0, Math.min(LIMITS.newBytes[kind] - used(`bytes:${owner}`), LIMITS.ip.newBytes - used(`bytes:ip:${ip}`))), pieceBytesLeft: Math.max(0, Math.min(LIMITS.pieceBytes[kind] - used(`pieces:${owner}`), LIMITS.ip.pieceBytes - used(`pieces:ip:${ip}`), LIMITS.allPieceBytes - used('pieces:all'))),
    waiting: tables().q.countActive.pluck().get({ owner }), bytes: mine.bytes, maxBytes: LIMITS.bytes[kind], datasets: mine.datasets, runs: mine.runs, models: mine.models,
  };
}
export function shownLimits(kind) {
  const { runsPerMinute, runsPerDay, serverSeconds, gpuSeconds, pieceBytes, atOnce, paused, bytes, datasets, runs, models, keepDays, packBytes, rows, columns, classes, nameChars, compare, lookCells, stateBytes } = LIMITS;
  const own = Object.fromEntries(Object.entries({ runsPerMinute, runsPerDay, serverSeconds, gpuSeconds, pieceBytes, atOnce, paused, bytes, datasets, runs, models, keepDays }).map(([k, v]) => [k, v[kind]]));
  // ops: as many steps as a model may have that was not seen here yet. What decides is the time of the model itself (`pace` of the place, plan.js).
  const place = ({ runMs, streamMs, sliceMs, ops, cells, queue }, pace) => ({ runMs, streamMs, sliceMs, ops: Math.min(ops, Math.max(0, Math.floor((pace.most('') - pace.start) / pace.perOp))), cells, queue });
  return { ...own, packBytes, rows, columns, classes, nameChars, compare, lookCells, stateBytes, server: { ...place(SERVER, paces.server), memory: SERVER.memoryBytes, plan: SERVER.planBytes }, gpu: { ...place(CARD, paces.gpu), memory: CARD.memoryBytes, temperature: CARD.temperature } };
}
