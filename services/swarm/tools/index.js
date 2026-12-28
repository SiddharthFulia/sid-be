// Tool registry. A tool is { name, description, parameters, label(args),
// run(args, ctx), cache?(args) }.
// run() returns a string for the model, or an object: text (for the model),
// detail and links (for the interface), read (pages really opened) and evidence
// (the full text behind `text`, for checking figures). A thrown error is handed to the model as text so
// it can change course; only a stop request ends the run.

import { StoppedError, CapacityError } from '../errors.js';
import web from './web.js';
import live from './live.js';
import code from './code.js';
import image from './image.js';
import workspace from './workspace.js';

export const TOOLS = Object.fromEntries([...web, ...live, ...code, ...image, ...workspace].map((t) => [t.name, t]));

export const schemaOf = (tool) => ({ type: 'function', function: { name: tool.name, description: tool.description, parameters: tool.parameters } });

const MAX_RESULT = 5_000;
export const clip = (s, max = MAX_RESULT) => {
  const t = String(s ?? '');
  return t.length <= max ? t : `${t.slice(0, max)}\n[cut: ${t.length - max} more characters]`;
};

// Models sometimes send numbers as strings, wrap arguments in a string twice, or
// leave a trailing comma. Accept what is clearly meant, reject the rest.
export function parseArgs(raw) {
  if (raw && typeof raw === 'object') return raw;
  let s = String(raw || '').trim();
  if (!s) return {};
  for (let i = 0; i < 2; i++) {
    let v;
    try { v = JSON.parse(s); } catch { try { v = JSON.parse(s.replace(/,\s*([}\]])/g, '$1')); } catch { break; } }
    if (typeof v === 'string') { s = v; continue; }
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
    break;
  }
  throw new Error('The arguments were not valid JSON. Send one JSON object that matches the tool description.');
}

// Not every library underneath takes a signal, so a stop never waits for a tool.
async function untilStopped(work, signal) {
  let stop;
  const stopped = new Promise((_, reject) => { stop = () => reject(signal.reason); });
  if (signal.aborted) stop(); else signal.addEventListener('abort', stop, { once: true });
  try { return await Promise.race([work, stopped]); } finally { signal.removeEventListener('abort', stop); }
}

export async function runTool(tool, rawArgs, ctx) {
  let args;
  try { args = parseArgs(rawArgs); } catch (err) { return { ok: false, text: err.message, label: tool.name, args: {} }; }
  const missing = (tool.parameters.required || []).filter((k) => args[k] === undefined || args[k] === null || args[k] === '');
  let label = tool.name;
  try { label = String(tool.label?.(args) || tool.name).replace(/\s+/g, ' ').slice(0, 120); } catch { /* keep the name */ }
  if (missing.length) return { ok: false, args, label, text: `Missing: ${missing.join(', ')}.` };

  ctx.onToolStart?.(label);
  try {
    // Specialists in one run often look up the same thing. Ask once, share it.
    const key = tool.cache && `${tool.name}:${tool.cache(args)}`;
    const pending = (key && ctx.cache.get(key)) || tool.run(args, ctx);
    if (key) ctx.cache.set(key, pending);
    const out = await untilStopped(pending, ctx.signal);
    const r = typeof out === 'string' ? { text: out } : out;
    if (key && r.ok === false) ctx.cache.delete(key);
    return { ok: r.ok !== false, args, label, text: clip(r.text), detail: r.detail, links: r.links, read: r.read, evidence: r.evidence };
  } catch (err) {
    if (ctx.signal.aborted || err instanceof StoppedError || err instanceof CapacityError) throw err;
    return { ok: false, args, label, text: `This did not work: ${String(err.message || err).slice(0, 300)}` };
  }
}
