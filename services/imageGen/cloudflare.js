// Pictures from Cloudflare Workers AI. Free: 10,000 neurons a day, shared with
// the agent chat. A picture from FLUX.1 costs about 60, one from FLUX.2 about 125.

import { CF_ACCOUNT_ID, CF_API_TOKEN } from '../../helpers/constants.js';
import { ImageError, failureOf } from './failure.js';

export const FLUX1 = '@cf/black-forest-labs/flux-1-schnell';
export const FLUX2 = '@cf/black-forest-labs/flux-2-klein-4b';   // also edits a photo

const API = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/ai`;
const headers = { Authorization: `Bearer ${CF_API_TOKEN}` };

export const configured = () => !!(CF_ACCOUNT_ID && CF_API_TOKEN);

async function run(model, init, signal) {
  const res = await fetch(`${API}/run/${model}`, { method: 'POST', signal, ...init });
  if (!res.ok) throw await failureOf(res);
  const image = (await res.json())?.result?.image;
  if (!image) throw new ImageError('unknown', 'an answer without a picture');
  return `data:image/jpeg;base64,${image}`;
}

export const flux1 = ({ prompt }, signal) =>
  run(FLUX1, { headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, steps: 4 }) }, signal);

/** Takes a form instead of JSON. The photo may be no larger than 512 px. */
export function flux2({ prompt, photo, width = 1024, height = 1024 }, signal) {
  const form = new FormData();
  form.append('prompt', prompt);
  form.append('width', String(width));
  form.append('height', String(height));
  if (photo) form.append('input_image_0', new Blob([photo.bytes], { type: photo.type }), `photo.${photo.type.split('/')[1]}`);
  return run(FLUX2, { headers, body: form }, signal);
}

/**
 * A free question before anybody asks for a picture: is the key accepted, and
 * is the model still offered? Null when nothing speaks against it.
 */
export async function trouble(model, signal) {
  const res = await fetch(`${API}/models/schema?model=${encodeURIComponent(model)}`, { headers, signal });
  if (res.ok || res.status === 403) return null;       // 403: a key that may not read the list can still draw
  const failure = await failureOf(res);
  return ['key', 'model'].includes(failure.kind) ? failure : null;
}
