// The two providers, answering what a test puts into `answers` (first way, then
// second way). Import after ownFolder.mjs and before the services.

Object.assign(process.env, { GROQ_API_KEY: 'groq-key-for-tests', CF_ACCOUNT_ID: '', CF_API_TOKEN: '' });

export const asked = [];
export const answers = [];
const realFetch = globalThis.fetch;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

globalThis.fetch = async (url, init) => {
  if (String(url).startsWith('http://127.0.0.1')) return realFetch(url, init);
  if (!String(url).startsWith('https://api.groq.com/')) throw new Error(`unexpected request to ${url}`);
  const body = JSON.parse(init.body);
  asked.push(body);
  const answer = answers.shift();
  if (answer === undefined) throw new TypeError('fetch failed');
  if (answer instanceof Response) return answer;
  const { text, finish = 'stop' } = typeof answer === 'string' ? { text: answer } : answer;
  if (!body.stream) return json({ model: body.model, choices: [{ message: { content: text }, finish_reason: finish }], usage: { total_tokens: 100 } });
  return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: text }, finish_reason: finish }] })}\n\ndata: [DONE]\n\n`, { headers: { 'content-type': 'text/event-stream' } });
};

export const webPage = (status = 200) => new Response('<!DOCTYPE html>\n<html><body>502 Bad Gateway</body></html>', { status, headers: { 'content-type': 'text/html' } });
export const refused = (error, status = 400) => json({ error }, status);

/** What a parser, a provider or our own code says to itself, and a visitor must not read. */
export const TECHNICAL = /JSON|position \d|column|token|Unexpected|Expected|undefined|null|fetch|Groq|model `|organization|ffmpeg|Error/;
