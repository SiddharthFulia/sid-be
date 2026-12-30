import { GROQ_API_KEY } from '../helpers/constants.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

// Legacy aliases → current Groq catalog. Groq no longer serves the Llama
// models. Map old FE strings onto the OpenAI GPT-OSS family so nothing on
// the site dies with a "model does not exist" error.
const MODELS = {
  'llama-3.1-8b':          'openai/gpt-oss-20b',
  'llama-3.1-8b-instant':  'openai/gpt-oss-20b',
  'llama-3.3-70b':         'openai/gpt-oss-120b',
  'llama-3.3-70b-versatile': 'openai/gpt-oss-120b',
  'gpt-oss-20b':           'openai/gpt-oss-20b',
  'gpt-oss-120b':          'openai/gpt-oss-120b',
  'qwen':                  'qwen/qwen3.8-27b',
};

// Gemini-alias → Groq text model mapping. Lets the Cinema review and
// fix-action accept the `model` strings of native Gemini (`gemini-flash`,
// `gemini-pro`, `gemini-flash-lite`) and quietly route them through Groq.
// Tiered by latency/quality so 'flash' stays fast and 'pro' gets quality.
const GEMINI_ALIAS_TO_GROQ = {
  'gemini-flash':       'openai/gpt-oss-20b',
  'gemini-flash-lite':  'openai/gpt-oss-20b',
  'gemini-pro':         'openai/gpt-oss-120b',
  'gemini-2.5-flash':   'openai/gpt-oss-20b',
  'gemini-2.5-pro':     'openai/gpt-oss-120b',
  'gemini-2.5-flash-lite': 'openai/gpt-oss-20b',
};

// Groq's current vision-capable model. Override via the GROQ_VISION_MODEL
// env var if Groq rotates this in the future.
const GROQ_VISION_MODEL = process.env.GROQ_VISION_MODEL
  || 'qwen/qwen3.8-27b';

/** options: system, maxTokens, temperature, signal, json (the answer has to be one JSON object).
 *  `cut` in the result: the answer ended because max_tokens was reached. */
export async function chatGroq(message, history = [], model = 'openai/gpt-oss-20b', options = {}) {
  if (!GROQ_API_KEY) throw new Error('Groq API key not configured');

  const modelId = MODELS[model] || model;

  const messages = [
    { role: 'system', content: options.system || 'You are a helpful AI assistant. Be concise and direct.' },
    ...history.slice(-6),
    { role: 'user', content: message },
  ];

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: modelId,
      messages,
      max_tokens: options.maxTokens || 500,
      temperature: options.temperature ?? 0.7,
      stream: false,
      // The thinking of GPT-OSS counts against max_tokens: with much of it the JSON is cut off.
      ...(options.json ? { response_format: { type: 'json_object' }, ...(modelId.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}) } : {}),
    }),
    signal: options.signal,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    // JSON mode refuses an answer that is broken or was cut off, and sends it along.
    const broken = options.json && err.error?.failed_generation;
    if (broken && typeof broken === 'string') return { reply: broken, cut: true, model: modelId, provider: 'groq' };
    throw Object.assign(new Error(err.error?.message || `Groq API error: ${res.status}`), { status: res.status });
  }

  const data = await res.json();

  return {
    reply: data.choices?.[0]?.message?.content || '',
    cut: data.choices?.[0]?.finish_reason === 'length',
    model: data.model,
    tokens: data.usage?.completion_tokens,
    totalTokens: data.usage?.total_tokens,
    duration: null,
    provider: 'groq',
  };
}

/**
 * Gemini-compatible text chat that runs on Groq under the hood.
 *
 * §76 follow-up — native Gemini is off to save cost, so the Cinema review
 * and fix-action come here. This helper accepts Gemini's `model` aliases
 * (`gemini-flash`, `gemini-pro`, etc.) and silently rewrites them to a
 * Groq-hosted equivalent. Response envelope mirrors `chatGemini`'s
 * shape — same `reply` / `model` / `tokens` / `totalTokens` fields — but
 * adds `provider: 'gemini-via-groq'` and `originalModel` so the FE can
 * tell the call was rerouted.
 */
export async function chatGroqAsGemini(message, history = [], model = 'gemini-flash', options = {}) {
  if (!GROQ_API_KEY) throw new Error('Groq API key not configured');

  const groqModelId = GEMINI_ALIAS_TO_GROQ[model] || MODELS[model] || 'openai/gpt-oss-20b';

  const messages = [
    { role: 'system', content: options.system || 'You are a helpful AI assistant. Be concise and direct.' },
    ...history.slice(-6),
    { role: 'user', content: message },
  ];

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: groqModelId,
      messages,
      max_tokens: options.maxTokens || 500,
      temperature: options.temperature ?? 0.7,
      stream: false,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Groq API error (via gemini route): ${res.status}`);
  }

  const data = await res.json();

  return {
    reply: data.choices?.[0]?.message?.content || '',
    model: data.model,            // actual Groq model used
    originalModel: model,         // the gemini alias the caller asked for
    tokens: data.usage?.completion_tokens,
    totalTokens: data.usage?.total_tokens,
    duration: null,
    provider: 'gemini-via-groq',
  };
}

/**
 * Gemini-vision-compatible image analysis routed through Groq's vision
 * model (GROQ_VISION_MODEL). Accepts the same `imageBase64` + `prompt` arguments as
 * `analyzeImageGemini` and returns the same envelope shape with
 * `provider: 'gemini-via-groq'`.
 *
 * Note: Groq expects multimodal input in OpenAI's content-parts format
 * (an array of `{ type: 'text' }` and `{ type: 'image_url' }` parts).
 * The image must be either a public URL or a data: URL — Groq accepts
 * both. We pass it as a data URL so the BE doesn't have to upload first.
 */
export async function analyzeImageGroqAsGemini(imageBase64, prompt = 'Describe this image in detail.', model = 'gemini-flash') {
  if (!GROQ_API_KEY) throw new Error('Groq API key not configured');

  // Normalise the image into a data: URL Groq can consume directly.
  let dataUrl = imageBase64;
  if (!imageBase64.startsWith('data:')) {
    dataUrl = `data:image/jpeg;base64,${imageBase64}`;
  }

  const visionModel = GROQ_VISION_MODEL;

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: visionModel,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: dataUrl } },
          ],
        },
      ],
      // Qwen is a reasoning model and its thinking counts against max_tokens.
      // Turn it off and leave room for a full description.
      max_tokens: 2048,
      ...(visionModel.startsWith('qwen/') ? { reasoning_effort: 'none' } : {}),
      temperature: 0.4,
      stream: false,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Groq vision error (via gemini route): ${res.status}`);
  }

  const data = await res.json();
  return {
    reply: data.choices?.[0]?.message?.content || '',
    model: data.model || visionModel,
    originalModel: model,
    tokens: data.usage?.completion_tokens || 0,
    totalTokens: data.usage?.total_tokens || 0,
    provider: 'gemini-via-groq',
  };
}
