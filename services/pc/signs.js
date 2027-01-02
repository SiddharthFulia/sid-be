// Is the owner's PC on, which programs run there, and when did it last speak? One answer for everybody who asks.
//
// Several programs run there, and each of them may be the only one: the window with the trainings alone, for example.
// So each has a sign of life of its own, and the PC is on while any of them has spoken within the last minute. All of
// them speak at least every 30 seconds while they run.
//
//   pictures, sound, downloads, learning   their requests to /gpu-worker (`readSign`). The first three say the same when they
//                                          have nothing to do, and were one program once: then the window knows which of them run
//   sentinel                               its open link, services/sentinel/relay.js
//   window, starter                        /gpu-worker/orders, /state and /logs. What the window says of a program counts for that one
//
// The rented graphics card uses the same addresses. It says so (role "worker") and is not the PC.
// The times are kept in a small file, so that "last seen" is still right after a restart of this server.

import fs from 'node:fs';
import path from 'node:path';
import logger from '../../helpers/logger.js';
import { DOES, LABELS } from './words.js';

const ON_MS = 60_000, WRITE_MS = 30_000;
const NAMES = { ...LABELS, window: 'The window with all programs', starter: 'The small starter' };

export function createSigns({ wall = Date.now, file = path.join(process.cwd(), 'data', 'pc-signs.json') } = {}) {
  let written = 0, signs = null;                        // signs: name -> { at, over }

  function all() {
    if (signs) return signs;
    const read = (name) => { try { return JSON.parse(fs.readFileSync(name, 'utf8')) ?? {}; } catch { return {}; } };
    // Before there was a file of its own, only the program for pictures was written down.
    const first = Date.parse(read(path.join(path.dirname(file), 'gpu-worker-status.json')).workers?.local?.lastSeenAt), kept = read(file);
    signs = first ? { pictures: { at: first, over: false } } : {};
    for (const name of Object.keys(NAMES)) if (Number.isFinite(kept[name]?.at)) signs[name] = { at: kept[name].at, over: kept[name].over === true };
    return signs;
  }
  function write() {
    written = wall();
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(`${file}.part`, JSON.stringify(signs));
      fs.renameSync(`${file}.part`, file);
    } catch (err) { logger.warn(`The times of the PC could not be written down: ${err.code ?? err.message}`); }
  }
  const isOn = (sign) => !!sign && !sign.over && Math.abs(wall() - sign.at) < ON_MS;

  return {
    /** This program spoke just now. */
    heard(name) {
      if (!Object.hasOwn(NAMES, name)) return;
      const was = isOn(all()[name]);
      signs[name] = { at: wall(), over: false };
      if (!was || Math.abs(wall() - written) > WRITE_MS) write();
    },
    /** This program said that it ends, or another one on the PC says that it doesn't run. When it was last there stays. */
    over(name) {
      if (!isOn(all()[name])) return;
      signs[name].over = true;
      write();
    },
    /** { on, lastSeenAt, programs: [{ name, label, on, lastSeenAt }] }, with the programs that were heard of at least once. */
    now() {
      const programs = Object.keys(NAMES).filter((name) => all()[name]).map((name) => ({ name, label: NAMES[name], on: isOn(signs[name]), lastSeenAt: new Date(signs[name].at).toISOString() }));
      return { on: programs.some((p) => p.on), lastSeenAt: programs.map((p) => p.lastSeenAt).sort().at(-1) ?? null, programs };
    },
    runs: (name) => isOn(all()[name]),
    /** For the pages: { on, lastSeenAt, runs: { video, picture, sound, ... } }. The PC may be on without the program that does this kind of work. */
    look() {
      const { on, lastSeenAt } = this.now();
      return { on, lastSeenAt, runs: Object.fromEntries(Object.entries(DOES).map(([kind, name]) => [kind, this.runs(name)])) };
    },
  };
}

export const signs = createSigns();

const OF = { ml: 'learning', yt: 'downloads', download: 'downloads', audio: 'sound', live: 'sentinel' };      // the rest is the program for pictures and videos

/** Is this name the one of a program for live video? A second one that runs at once has a number behind it. */
export const isLive = (name) => /\.live(-\d+)?$/.test(name);
/** A request of the PC to /gpu-worker as a sign of life. The route has looked at its key before. */
export function readSign(req) {
  const says = req.body ?? {}, [first] = req.path.toLowerCase().split('/').filter(Boolean)[0]?.split('-') ?? [];
  // Whoever claims an order of a queue, or gives it back, is the program for that queue.
  const kind = ['claim', 'give'].includes(first) ? String(says.queue ?? first).split(/[_.]/)[0] : first;
  const role = req.get('x-worker-role') ?? says.role ?? req.query.role ?? (['register', 'next'].includes(kind) ? 'worker' : 'local');
  if (!kind || String(role).toLowerCase() === 'worker') return;
  if (kind === 'register' && isLive(says.worker)) return;       // it says only what it holds: its open link is its sign
  const tell = says.off === true || says.bye === true ? signs.over : signs.heard;
  if (['orders', 'state', 'logs'].includes(kind)) tell(req.get('x-role') === 'starter' ? 'starter' : 'window');
  else if (!['register', 'next'].includes(kind)) tell(OF[kind] ?? 'pictures');
  else if (!signs.runs('window')) for (const name of ['pictures', 'sound', 'downloads']) tell(name);
}
