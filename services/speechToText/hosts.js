// The two services that write recordings down, both with Whisper large-v3-turbo. Each takes { bytes, type, name } and
// gives { text, chunks }, or throws a HostError.

import { CF_ACCOUNT_ID, CF_API_TOKEN, GROQ_API_KEY } from '../../helpers/constants.js';
import { atMost } from '../../helpers/atMost.js';
import { meaningOf } from '../imageGen/failure.js';

export const MODEL = 'whisper-large-v3-turbo';
const GROQ_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const CF_URL = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/ai/run/@cf/openai/${MODEL}`;
const MOST_BYTES = 10 * 1024 * 1024;             // of an answer. Half an hour with the time of each word is below 1 MB

/** kind: as in services/imageGen/failure.js. retryAfterMs: how long the service wants to be left alone. */
export class HostError extends Error {
  constructor({ kind, detail, retryAfterMs = 0 }) { super(detail); this.name = 'HostError'; Object.assign(this, { kind, retryAfterMs }); }
}

async function send(url, init) {
  const res = await fetch(url, { method: 'POST', ...init });
  if (res.ok) return JSON.parse(Buffer.from(await atMost(res, MOST_BYTES)).toString('utf8'));
  const said = await meaningOf(res), retryAfterMs = res.status === 429 ? Number(res.headers.get('retry-after')) * 1000 || 0 : 0;
  // Groq says with every 429 when it goes on, whichever of its limits it was.
  throw new HostError({ ...said, retryAfterMs, kind: retryAfterMs ? 'allowance' : said.kind });
}

const time = (value) => Number(value) || 0;
/** What both call text and segments, in the shape the pages read. */
function heard({ text, segments } = {}) {
  if (typeof text !== 'string') throw new HostError({ kind: 'unknown', detail: 'an answer without a text' });
  const chunks = (Array.isArray(segments) ? segments : []).map((s) => ({ text: String(s?.text ?? '').trim(), timestamp: [time(s?.start), time(s?.end)] }));
  return { text: text.trim(), chunks: chunks.filter((c) => c.text) };
}

export const groq = {
  configured: () => !!GROQ_API_KEY,
  async listen({ bytes, type, name }, language, signal) {
    const form = new FormData();
    form.append('file', new Blob([bytes], { type }), name);
    form.append('model', MODEL);
    form.append('response_format', 'verbose_json');        // the times come with this one only
    if (language) form.append('language', language);
    return heard(await send(GROQ_URL, { headers: { Authorization: `Bearer ${GROQ_API_KEY}` }, body: form, signal }));
  },
};

export const cloudflare = {
  configured: () => !!(CF_ACCOUNT_ID && CF_API_TOKEN),
  async listen({ bytes }, language, signal) {
    const body = JSON.stringify({ audio: bytes.toString('base64'), ...(language && { language }) });
    return heard((await send(CF_URL, { headers: { Authorization: `Bearer ${CF_API_TOKEN}`, 'Content-Type': 'application/json' }, body, signal }))?.result);
  },
};
