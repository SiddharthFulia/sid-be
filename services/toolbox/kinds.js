// What can be asked for. Every option is a number in a range or a word from a
// list; anything else is refused here, so no text of a visitor gets near ffmpeg.

import { LIMITS } from './config.js';
import { invalid } from '../editor/errors.js';

const among = (...list) => ({ ok: (v) => list.includes(v), says: `one of ${list.join(', ')}` });
const number = (min, max) => ({ ok: (v) => Number.isFinite(v) && v >= min && v <= max, says: `a number from ${min} to ${max}` });
const whole = (min, max) => ({ ok: (v) => Number.isInteger(v) && v >= min && v <= max, says: `a whole number from ${min} to ${max}` });
const yesNo = { ok: (v) => typeof v === 'boolean', says: 'true or false' };

const moment = number(0, LIMITS.maxSeconds);
const side = whole(16, 3840);
const ordered = (o) => (o.from ?? 0) >= (o.to ?? Infinity) && 'to must be later than from.';

export const KINDS = {
  'video-convert': { must: { to: among('mp4', 'webm', 'mov', 'mkv') } },
  'video-compress': {
    may: { level: among('small', 'medium', 'high'), height: among(1080, 720, 480, 360), targetMb: number(1, 190) },
    wrong: (o) => (o.targetMb === undefined ? !o.level : o.level || o.height) && 'Give either level, with or without height, or targetMb alone.',
  },
  'video-trim': { must: { from: moment, to: moment }, wrong: ordered },
  'video-crop': { must: { x: whole(0, 4096), y: whole(0, 4096), w: whole(16, 4096), h: whole(16, 4096) } },
  'video-resize': { may: { width: side, height: side }, wrong: (o) => !o.width && !o.height && 'Give a width, a height or both.' },
  'video-rotate': { must: { turn: among(0, 90, 180, 270) }, may: { flip: among('h', 'v') }, wrong: (o) => !o.turn && !o.flip && 'Give a turn or a flip.' },
  'video-speed': { must: { speed: number(0.25, 4), keepPitch: yesNo } },
  'video-mute': {},
  'video-gif': {
    must: { width: whole(160, 960), fps: whole(5, 30) }, may: { from: moment, to: moment },
    wrong: (o) => ordered(o) || (o.to - (o.from ?? 0) > LIMITS.gifSeconds && `A GIF can be ${LIMITS.gifSeconds} seconds long. Choose a shorter part.`),
  },
  'audio-extract': { must: { to: among('mp3', 'wav', 'm4a', 'ogg') } },
  'audio-convert': { must: { to: among('mp3', 'wav', 'm4a', 'ogg', 'flac') }, may: { kbps: whole(64, 320) } },
  'audio-tempo': { must: { tempo: number(0.5, 2), semitones: number(-12, 12) } },
  'audio-normalize': { must: { lufs: number(-30, -8), to: among('mp3', 'wav', 'm4a', 'ogg', 'flac') } },
};

/** The options of a job as plain values, or a 400 that says what is wrong. */
export function readOptions(kind, json = '{}') {
  if (typeof kind !== 'string' || !Object.hasOwn(KINDS, kind)) throw invalid(`kind must be one of ${Object.keys(KINDS).join(', ')}.`);
  let given = null;
  try { given = JSON.parse(json); } catch { /* the message below */ }
  if (typeof given !== 'object' || given === null || Array.isArray(given)) throw invalid('options must be a JSON object.');
  const { must = {}, may = {}, wrong } = KINDS[kind];
  const rules = { ...must, ...may };
  const unknown = Object.keys(given).find((key) => !Object.hasOwn(rules, key));
  if (unknown !== undefined) throw invalid(`${kind} has no option "${unknown.slice(0, 30)}".`);
  const options = {};
  for (const [key, rule] of Object.entries(rules)) {
    if (given[key] === undefined && !Object.hasOwn(must, key)) continue;
    if (!rule.ok(given[key])) throw invalid(`${key} must be ${rule.says}.`);
    options[key] = given[key];
  }
  const problem = wrong?.(options);
  if (problem) throw invalid(problem);
  return options;
}
