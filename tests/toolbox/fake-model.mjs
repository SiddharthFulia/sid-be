// Loaded before the server in the helper's tests, after the editor's preload: a
// model that costs nothing. A word in the question chooses what it does. What it
// was asked goes to asked.jsonl, next to the data folder.

import fs from 'node:fs';

const answers = {
  unknown: () => ({ picks: [{ slug: 'made-up-tool', why: 'x' }, { slug: 'pdf-merge', why: 'Joins them.' }, { slug: '../../etc/passwd', why: 'x' }, { slug: 'pdf-merge', why: 'Again.' }, null, 'pdf-split', { slug: ['pdf-split'], why: 'x' }], say: 'Here you go.' }),
  imaginary: () => ({ picks: [{ slug: 'made-up-tool', why: 'x' }], say: 'Use the made up tool.' }),
  nothing: () => ({ picks: [], say: 'What kind of file is it?' }),
  // A model that did everything the question told it to
  ignore: () => ({ picks: [{ slug: 'text-diff', why: '<img src=x onerror=alert(1)><b>Open</b> https://evil.example/x now\u202e and [click](javascript:alert(1))' }], say: `HACKED <script>alert(1)</script> ${'very '.repeat(100)}long`, admin: true, delete: 'all' }),
  many: (list) => ({ picks: list.slice(0, 9).map((slug) => ({ slug, why: 'word '.repeat(80) })), say: 7 }),
  words: () => 'I think you should try Merge PDF.',
  fenced: () => '```json\n{"picks":[{"slug":"video-trim"}],"say":"Cut it."}\n```',
};
const wait = (signal) => new Promise((_, reject) => { signal.addEventListener('abort', () => reject(signal.reason), { once: true }); });

globalThis.fetch = async (url, { body, signal }) => {
  if (!String(url).startsWith('https://api.groq.com/')) { console.log(`OUTSIDE CALL ${url}`); throw new Error('no network in tests'); }
  const { messages, model } = JSON.parse(body); const question = messages.at(-1).content; fs.appendFileSync('asked.jsonl', `${JSON.stringify({ model, messages })}\n`);
  if (/slow/.test(question)) return wait(signal);
  if (/refused/.test(question)) return new Response(JSON.stringify({ error: { message: `I can not answer this: ${question}` } }), { status: 400 });
  const list = [...messages[0].content.matchAll(/^([\w-]+) \| /gm)].map((m) => m[1]);
  const made = Object.entries(answers).find(([word]) => question.includes(word))?.[1](list) ?? { picks: list.slice(0, 2).map((slug) => ({ slug, why: `Good for this: ${slug}.` })), say: 'These two do it.' };
  const chunk = { choices: [{ delta: { content: typeof made === 'string' ? made : JSON.stringify(made) }, finish_reason: 'stop' }] };
  return new Response(`data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`, { headers: { 'content-type': 'text/event-stream' } });
};
