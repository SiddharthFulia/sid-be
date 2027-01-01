// Why a picture could not be made. Every provider says it in its own way; this
// is the one place that sorts the answers. `detail` holds the provider's words
// for the log, `message` is the sentence a visitor reads.

import { CF_ACCOUNT_ID, CF_API_TOKEN, GROQ_API_KEY, HF_TOKEN } from '../../helpers/constants.js';

//   key        the provider does not accept our key
//   model      the key is fine, but this model is gone or not open to our account
//   allowance  the free amount is used up
//   busy       overloaded, too slow or not reachable: worth another try soon
//   refused    the model declined this description or picture
//   none       no provider is set up
//   unknown    anything else
const STATUS = { key: 503, model: 503, none: 503, allowance: 429, busy: 503, refused: 422, unknown: 502 };

const OFF = {
  make: 'The hosted picture models are out of service right now. “Make one” on the image page takes the same words.',
  edit: 'The hosted photo editor is out of service right now. “Fix a photo” on the image page can make the same edit.',
};
const WORDS = {
  key: OFF, model: OFF, none: OFF,
  allowance: {
    make: 'The free pictures are used up for now. “Make one” on the image page takes the same words.',
    edit: 'The free edits are used up for now. “Fix a photo” on the image page can make the same edit.',
  },
  busy: {
    make: 'The picture model is busy right now. Wait half a minute, then try again.',
    edit: 'The photo editor is busy right now. Wait half a minute, then try again.',
  },
  refused: {
    make: 'The model declined this description. Other words may work.',
    edit: 'The model declined this edit. Other words or another photo may work.',
  },
  unknown: {
    make: 'No picture came back. Try again, or change the words a little.',
    edit: 'No picture came back. Try again, or describe the change in other words.',
  },
};

const SECRETS = [CF_API_TOKEN, CF_ACCOUNT_ID, HF_TOKEN, GROQ_API_KEY].filter((s) => s.length > 7);
const forLog = (text) => SECRETS.reduce((t, s) => t.replaceAll(s, '[hidden]'), String(text ?? '')).replace(/\s+/g, ' ').slice(0, 300);

export class ImageError extends Error {
  constructor(kind, detail, job = 'make') {
    super(WORDS[kind][job]);
    this.name = 'ImageError';
    this.kind = kind;
    this.detail = forLog(detail);
    this.status = STATUS[kind];
  }

  /** The same failure, worded for making or for editing a picture. */
  for(job) { return new ImageError(this.kind, this.detail, job); }
}

const DECLINED = /nsfw|flagged|safety|moderat|content polic|inappropriate/i;
const GONE = /not supported by|no longer supported|deprecated|no such model|model .*(not found|does not exist)/i;

// Cloudflare's own numbers say more than the HTTP status. A 403 is a bad key, a
// blocked account, or only a model this account may not use (5018: that is how
// a model that was taken away answers); a 404 can be a wrong account id (7003).
// developers.cloudflare.com/workers-ai/platform/errors/
const CF_CODES = {
  5007: 'model', 5016: 'model', 5018: 'model', 5028: 'model', 5035: 'model', 3041: 'model', 3042: 'model',
  3023: 'key', 7000: 'key', 7003: 'key', 9109: 'key', 10000: 'key', 3036: 'allowance', 4006: 'allowance', 3040: 'busy', 3007: 'busy', 3008: 'busy', 3030: 'refused',
};

function kindOf(status, code, words) {
  if (CF_CODES[code]) return CF_CODES[code];
  if (status === 401) return 'key';
  if (status === 402) return 'allowance';
  if (status === 429) return /daily|monthly|allocation|allowance|credits/i.test(words) ? 'allowance' : 'busy';
  if (status === 408 || status >= 500) return 'busy';
  if (DECLINED.test(words)) return 'refused';
  if (status === 404 || status === 410 || GONE.test(words)) return 'model';
  if (status === 403) return 'key';
  return 'unknown';
}

/** Reads an answer that is not a success: { kind, detail }. Also for services/speechToText. */
export async function meaningOf(res) {
  const body = await res.text().catch(() => '');
  let code; let words = body;
  try {
    const j = JSON.parse(body);
    const e = j.errors?.[0] ?? j.error ?? j;
    code = Number(e?.code) || undefined;
    words = typeof e === 'string' ? e : e?.message || body;
  } catch { /* not JSON */ }
  return { kind: kindOf(res.status, code, words), detail: forLog(`${res.status}${code ? `/${code}` : ''} ${words}`) };
}
export async function failureOf(res) { const { kind, detail } = await meaningOf(res); return new ImageError(kind, detail); }

/** Turns whatever was thrown on the way into a failure: no answer in time, no connection. */
export function asFailure(err) {
  if (err instanceof ImageError) return err;
  const lost = err?.name === 'TimeoutError' || err?.name === 'AbortError' || err?.message === 'fetch failed' || err?.message === 'terminated';
  return new ImageError(lost ? 'busy' : 'unknown', `${err?.name || 'Error'}: ${err?.message || err}${err?.cause?.code ? ` (${err.cause.code})` : ''}`);
}
