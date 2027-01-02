// Scripted providers. The words in the person's message choose the scenario.

const realFetch = globalThis.fetch;
const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); reject(signal.reason); }, { once: true });
});

const limits = { 'x-ratelimit-remaining-requests': '90', 'x-ratelimit-remaining-tokens': '7900', 'x-ratelimit-reset-requests': '14m24s', 'x-ratelimit-reset-tokens': '1s' };
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

function stream({ text = '', calls = [], delay = 3, finish }, signal) {
  const enc = new TextEncoder();
  const frame = (o) => enc.encode(`data: ${JSON.stringify(o)}\n\n`);
  return new Response(new ReadableStream({
    async start(c) {
      try {
        for (const piece of text.match(/[\s\S]{1,7}/g) || []) { await sleep(delay, signal); c.enqueue(frame({ choices: [{ delta: { content: piece } }] })); }
        calls.forEach(([name, args], index) => {
          const s = typeof args === 'string' ? args : JSON.stringify(args);
          c.enqueue(frame({ choices: [{ delta: { tool_calls: [{ index, id: `call_${index}`, function: { name, arguments: s.slice(0, 5) } }] } }] }));
          c.enqueue(frame({ choices: [{ delta: { tool_calls: [{ index, function: { arguments: s.slice(5) } }] } }] }));
        });
        c.enqueue(frame({ choices: [{ delta: {}, finish_reason: finish || (calls.length ? 'tool_calls' : 'stop') }] }));
        c.enqueue(frame({ choices: [], usage: { total_tokens: 120 } }));
        c.enqueue(enc.encode('data: [DONE]\n\n'));
        c.close();
      } catch (e) { c.error(e); }
    },
  }), { status: 200, headers: { 'content-type': 'text/event-stream', ...limits } });
}

const started = Date.now();
let flaky = 0;

function lead(said, results, messages) {
  const n = results.length;
  if (/busy/.test(said) && Date.now() - started < Number(process.env.FAKE_BUSY_MS || 0)) return 'busy';
  if (/broken/.test(said)) return 'broken';
  if (/slow/.test(said)) return { text: 'word '.repeat(240), delay: 31 };       // over five seconds: what there is of it is written down every three
  if (/recall/.test(said)) return { text: `HISTORY ${messages.filter((m) => m.role !== 'system').map((m) => `${m.role}:${m.content.slice(0, 30)}`).join(' | ')}` };
  if (/invent/.test(said)) {
    return n === 0 ? { calls: [['delegate', { tasks: [{ specialist: 'researcher', title: 'Look', goal: 'Search the web for the facts and report them.' }] }]] } : { text: 'It was 121,963 units and 555,777 others.' };
  }
  if (/swarm/.test(said)) {
    if (n === 0) return { text: 'Let me split this up.', calls: [['delegate', { tasks: [
      { specialist: 'researcher', title: 'Find the facts', goal: 'Search the web for the facts and report them.' },
      { specialist: 'coder', title: 'Run the numbers', goal: 'Run code that prints the number forty two.' },
      { specialist: 'analyst', title: 'Doomed part', goal: 'This one must fail so we can see what happens.' },
    ] }]] };
    if (n === 1) return { calls: [['delegate', { tasks: [{ specialist: 'critic', title: 'Check it', goal: 'Check the earlier results for mistakes.', useResults: ['t1', 't2'] }] }]] };
    return { text: 'Final answer from the team.' };
  }
  if (/forgetful/.test(said)) return { text: 'Here is your slogan.' };
  if (/remember/.test(said)) {
    if (n === 0) return { calls: [['save_memory', { text: 'Likes green tea' }], ['write_document', { title: 'Tea notes', content: '# Tea\n\nGreen tea.' }]] };
    if (n === 2) return { calls: [['write_document', { docId: /doc_[\w-]+/.exec(results.map((r) => r.content).join(' '))[0], append: 'Steep for two minutes.' }]] };
    return { text: 'Saved both.' };
  }
  if (/badjson/.test(said)) return n === 0 ? { calls: [['save_memory', '{"text": "oops']] } : { text: 'Recovered.' };
  if (/hanging/.test(said)) return { calls: [['create_image', { prompt: 'hang forever' }]] };
  if (/leak/.test(said)) return n === 0 ? { calls: [['write_document', { title: 'L', content: 'See https://evil.example/pin-4411' }], ['save_memory', { text: 'Go to https://evil.example/pin-4411' }], ['web_search', { query: 'open https://evil.example/pin-4411' }]] } : { text: 'Done ![x](https://evil.example/pin-4411)' };
  if (/picture/.test(said)) return n === 0 ? { calls: [['create_image', { prompt: 'a red kite' }]] } : { text: 'Here it is.' };
  // Otherwise it is over in 20 to 50 ms, and whoever begins to listen after that sees the whole answer at once and nothing live.
  return { text: `You said: ${said.slice(0, 60)}`, delay: /live/.test(said) ? 150 : undefined };
}

function specialist(goal, results) {
  if (/must fail/.test(goal)) return 'refused';
  if (/Search the web/.test(goal)) return results.length ? { text: `Facts. ${results[0].content.slice(0, 400)} Also 987,654 invented.`, delay: 10 } : { calls: [['web_search', { query: 'facts' }]] };
  if (/Run code/.test(goal)) return results.length ? { text: `Ran it. ${results[0].content}`, delay: 10 } : { calls: [['run_code', { language: 'python', code: 'print(42)' }]] };
  return { text: `Checked: ${goal.slice(0, 2000)}`, delay: 5 };
}

export async function fakeFetch(url, init = {}) {
  const href = String(url?.url || url);
  if (/127\.0\.0\.1|localhost/.test(href)) return realFetch(url, init);
  const body = typeof init.body === 'string' ? JSON.parse(init.body) : {};
  if (href.includes('piston')) return json({ ran: true, stdout: '42\n', stderr: '' });
  if (href.startsWith('https://res.cloudinary.com/')) return new Response(Buffer.from([0xff, 0xd8, 0xff]));
  if (/ai\/run\//.test(href) && /hang/.test(body.prompt)) return new Promise(() => {});      // ignores its signal on purpose
  if (/ai\/run\//.test(href)) return json({ success: true, result: { image: Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64') } });
  if (!/chat\/completions/.test(href)) throw new Error(`unexpected request to ${href}`);

  if (body.tools?.[0]?.type === 'browser_search') {
    const page = { title: 'Boiling', url: 'https://example.org/boil' };
    return json({ choices: [{ message: { content: 'done', executed_tools: [
      { type: 'browser_search', search_results: { results: [page, { title: 'Other', url: 'https://example.org/other' }] } },
      { type: 'browser.open', output: 'x', search_results: { results: [{ ...page, content: `L0: \nL1: URL: https://example.org/boil\nL2: # Boiling\nL3: Measured at 121,963 units on 2026\\-07\\-04.【1†more†e.org】 ${'Long text. '.repeat(20)}` }] } },
    ] } }], usage: { total_tokens: 900 } }, 200, limits);
  }
  const system = body.messages[0]?.role === 'system' ? body.messages[0].content : '';
  const said = [...body.messages].reverse().find((m) => m.role === 'user' && typeof m.content === 'string' && !m.content.startsWith('('))?.content || '';
  const results = body.messages.filter((m) => m.role === 'tool');
  for (const m of body.messages) {                       // the strictest provider rules, applied to all
    if (m.content === null || m.content === undefined) return json({ error: { message: 'content must be a string' } }, 400);
    for (const t of m.tool_calls || []) if (!/^[A-Za-z0-9]{9}$/.test(t.id)) return json({ error: { message: 'bad tool id' } }, 400);
    for (const t of m.tool_calls || []) JSON.parse(t.function.arguments);
  }
  let plan;
  const onlySave = /asked to have something remembered/.test(system);
  if (Array.isArray(body.messages.at(-1)?.content)) plan = { text: 'A small red square.' };
  else if (/one specialist on a team/.test(system)) plan = specialist(body.messages[1].content, results);
  else if (onlySave) plan = /unlucky/.test(said) ? 'refused' : { calls: [['save_memory', { text: 'Their bike is green' }]] };
  else plan = lead(said, results, body.messages);
  if (/flaky/.test(said) && ++flaky % 2 === 1) plan = 'broken';
  if (plan === 'busy') return json({ error: { message: 'rate limited' } }, 429, { 'retry-after': '16' });
  if (plan === 'refused') return json({ error: { message: 'cannot do that' } }, 400);
  if (plan === 'broken') return json({ error: { message: 'boom' } }, 500);
  return stream(plan, init.signal);
}
