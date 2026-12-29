// Pictures from Hugging Face's own servers ("hf-inference"). Free monthly
// credits per account.

import { HF_TOKEN } from '../../helpers/constants.js';
import { ImageError, failureOf } from './failure.js';

export const SCHNELL = 'black-forest-labs/FLUX.1-schnell';

export const configured = () => !!HF_TOKEN;

export async function draw({ prompt }, signal) {
  const res = await fetch(`https://router.huggingface.co/hf-inference/models/${SCHNELL}`, {
    method: 'POST',
    signal,
    headers: { Authorization: `Bearer ${HF_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ inputs: prompt, parameters: { seed: Math.floor(Math.random() * 2147483647), num_inference_steps: 4 } }),
  });
  if (!res.ok) throw await failureOf(res);
  const type = res.headers.get('content-type') || '';
  if (!type.startsWith('image/')) throw new ImageError('unknown', `an answer without a picture (${type})`);
  return `data:${type.split(';')[0]};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`;
}

/** Hugging Face lists in public who serves a model; no key is sent. */
export async function trouble(model, signal) {
  const res = await fetch(`https://huggingface.co/api/models/${model}?expand[]=inferenceProviderMapping`, { signal });
  if (!res.ok) return null;
  const served = (await res.json())?.inferenceProviderMapping;
  return served && served['hf-inference']?.status !== 'live' ? new ImageError('model', `hf-inference does not serve ${model}`) : null;
}
