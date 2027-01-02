import fs from 'node:fs';
import path from 'node:path';

// PM2 writes our lines into files. When only a part of a line fits on a full disk, PM2 itself ends, and every program
// of the site with it. So while there is hardly any room the lines wait here, and go out as soon as there is some.
const DIR = process.env.pm_err_log_path ? path.dirname(process.env.pm_err_log_path) : process.env.PM2_HOME ? path.join(process.env.PM2_HOME, 'logs') : null;
const ROOM = 16 * 1024 * 1024, MOST = 200, AGAIN_MS = 2000;

const room = () => { if (!DIR) return true; try { const at = fs.statfsSync(DIR); return at.bavail * at.bsize > ROOM; } catch { return true; } };
let held = [], gone = 0, timer = null;

function letOut() {
  timer = null;
  if (!held.length) return;
  if (!room()) { later(); return; }
  const lines = held, lost = gone;
  held = []; gone = 0;
  console.warn(`[${new Date().toISOString()}] WARN: the disk was full, ${lines.length} lines had to wait${lost ? `, ${lost} older ones are gone` : ''}`, '');
  for (const line of lines) console[line.how](line.times > 1 ? `${line.text} (${line.times} times until ${line.until})` : line.text, line.meta);
}
const later = () => { timer ??= setTimeout(letOut, AGAIN_MS).unref(); };

function say(how, word, msg, meta = '') {
  const at = new Date().toISOString(), text = `[${at}] ${word}: ${msg}`;
  if (room()) { letOut(); console[how](text, meta || ''); return; }
  const last = held.at(-1), same = last && last.how === how && last.msg === msg && String(last.meta) === String(meta || '');
  if (same) { last.times += 1; last.until = at; } else held.push({ how, msg, text, meta: meta || '', times: 1, until: at });
  if (held.length > MOST) { held.shift(); gone += 1; }
  later();
}

const logger = {
  info: (msg, meta) => say('log', 'INFO', msg, meta),
  error: (msg, meta) => say('error', 'ERROR', msg, meta),
  warn: (msg, meta) => say('warn', 'WARN', msg, meta),
};

export default logger;
