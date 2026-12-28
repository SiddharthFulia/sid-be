// The lead's loop and the specialists it sends out.
//
// The lead either answers or calls `delegate` with a batch of tasks. A batch
// runs in parallel; results come back to the lead, which answers or sends out
// another wave. (Tasks travel in one array because GPT-OSS makes only one tool
// call per turn, however many it is asked for.)

import logger from '../../helpers/logger.js';
import { RUN } from './config.js';
import { complete, capacity } from './llm.js';
import { StoppedError, CapacityError } from './errors.js';
import { TOOLS, schemaOf, runTool, clip, parseArgs } from './tools/index.js';
import { allowUrls } from './tools/web.js';
import { SPECIALISTS, specialistPrompt, leadPrompt } from './specialists.js';
import { memoriesFor } from './memory.js';
import { getDocument, listDocuments } from './documents.js';
import { noteTool, annotate, evidenceNote, checkAnswer, normalUrl, urlsIn } from './evidence.js';

// "Remember that…", "and don't forget my…", but not "do you remember…?".
const ASKS_TO_REMEMBER = /(?:^|[.!?,;:\n]\s*|\b(?:and|also|please|then|you|to)\s+)(?:please\s+|also\s+)?(?<!\bdo you )(?:remember(?!\s+(?:when|how|what|why|where|who|the time)\b)|don['’]?t forget|do not forget|keep in mind|make a note|take a note)\b/i;
export const asksToRemember = (text) => ASKS_TO_REMEMBER.test(text);

/**
 * In a message with several requests a model can forget this one. When nothing was
 * saved, ask once more for only that. The answer is already written, so a failure
 * here doesn't touch it.
 */
async function saveForgotten(message, ctx) {
  if (ctx.remembered || !asksToRemember(message)) return;
  try {
    const tools = { save_memory: TOOLS.save_memory };
    const r = await complete({
      role: 'worker', tools: [schemaOf(tools.save_memory)], maxTokens: 400, temperature: 0, signal: ctx.signal, patienceMs: 4_000,
      messages: [
        { role: 'system', content: 'The person asked to have something remembered. Call save_memory once for each fact they want kept, at most 3, using only their own words. Never save passwords or keys. If there is nothing to save, reply "none".' },
        { role: 'user', content: message.slice(0, 4_000) },
      ],
    });
    ctx.spend(r);
    if (r.toolCalls.length) { repairCalls(r); await useTools('lead', { ...r, toolCalls: r.toolCalls.slice(0, 3) }, tools, ctx); }
  } catch (err) { ctx.checkStop(); logger.warn(`[swarm] memory was not saved: ${err.message}`); }
}

const LEAD_TOOLS = ['web_search', 'open_page', 'run_code', 'weather', 'exchange_rate', 'save_memory', 'search_memory', 'find_documents', 'read_document', 'write_document', 'create_image'];

const delegateSchema = (max) => ({
  type: 'function',
  function: {
    name: 'delegate',
    description: `Give tasks to specialists, who work at the same time. ${Object.entries(SPECIALISTS).map(([id, s]) => `${id}: ${s.blurb.toLowerCase()}`).join('; ')}.`,
    parameters: {
      type: 'object',
      properties: {
        tasks: {
          type: 'array', minItems: 1, maxItems: max,
          items: {
            type: 'object',
            properties: {
              specialist: { type: 'string', enum: Object.keys(SPECIALISTS) },
              title: { type: 'string', description: '2 to 6 words shown to the person' },
              goal: { type: 'string', description: 'Complete, self-contained instructions, including what to return' },
              useResults: { type: 'array', items: { type: 'string' }, description: 'Ids of earlier tasks (like "t1") whose results this one needs' },
            },
            required: ['specialist', 'title', 'goal'],
          },
        },
      },
      required: ['tasks'],
    },
  },
});

// Old tool results are the bulk of a long loop. Keep the newest in full.
function trimOldResults(messages, keep = 2) {
  const results = messages.filter((m) => m.role === 'tool');
  for (const m of results.slice(0, -keep)) if (m.content.length > 700) m.content = `${m.content.slice(0, 600)}\n[older result shortened]`;
}

const assistantTurn = (r) => ({
  role: 'assistant', content: r.text || '',
  tool_calls: r.toolCalls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: c.args || '{}' } })),
});

// Bad JSON in history makes some providers reject the whole request.
const repairCalls = (r) => { for (const c of r.toolCalls) { try { c.args = JSON.stringify(parseArgs(c.args)); } catch { c.badArgs = c.args; c.args = '{}'; } } };

async function useTools(id, r, tools, ctx, log = { tried: 0, found: 0 }) {
  return Promise.all(r.toolCalls.map(async (call) => {
    const tool = tools[call.name];
    if (!tool) return { role: 'tool', tool_call_id: call.id, content: `There is no tool called ${call.name}. You have: ${Object.keys(tools).join(', ')}.` };
    const callId = ctx.nextCallId();
    let started = false;
    const out = await runTool(tool, call.badArgs ?? call.args, { ...ctx, onToolStart: (label) => { started = true; ctx.emit('agent.tool', { id, callId, tool: tool.name, label, state: 'running' }); } });
    noteTool(tool.name, out.args, out, log, ctx);
    if (started) ctx.emit('agent.tool', { id, callId, tool: tool.name, label: out.label, state: out.ok ? 'done' : 'failed', detail: clip(out.detail ?? (out.ok ? undefined : out.text) ?? '', 3_000) || undefined, links: out.links });
    return { role: 'tool', tool_call_id: call.id, content: out.text || '(empty)' };
  }));
}

// For the closing report the history is folded into one plain message. Small
// models that see their own tool calls tend to make another one instead.
const reportRequest = (task, messages) => {
  const results = messages.filter((m) => m.role === 'tool');
  return `${task.goal}\n\nYour tools returned this, newest last:\n\n${results.map((m, i) => clip(m.content, i >= results.length - 3 ? 3_000 : 900)).join('\n\n---\n\n')}\n\nWrite your report now from this alone. State what is missing.`;
};

async function runSpecialist(task, index, runCtx) {
  const ctx = { ...runCtx, focus: `${task.title} ${task.goal}` };     // steers which part of a long page is shown
  const spec = SPECIALISTS[task.specialist];
  const started = Date.now();
  ctx.emit('agent.started', { id: task.id });
  const tools = Object.fromEntries(spec.tools.map((n) => [n, TOOLS[n]]));
  const schemas = Object.values(tools).map(schemaOf);
  const earlier = task.useResults.map((id) => ctx.results.get(id)).filter(Boolean);
  const messages = [
    { role: 'system', content: `${specialistPrompt(task.specialist)}\nToday is ${new Date().toISOString().slice(0, 10)}.` },
    { role: 'user', content: `${task.goal}${earlier.length ? `\n\nResults you can use:\n${earlier.map((r) => `[${r.id}: ${r.title}]\n${clip(r.output, 2_200)}`).join('\n\n')}` : ''}` },
  ];
  let model = null;
  const log = { tried: 0, found: 0 };
  try {
    for (let step = 0; step < RUN.specialistSteps; step++) {
      ctx.checkStop();
      const last = step === RUN.specialistSteps - 1;
      const r = await complete({ role: 'worker', offset: index, messages: last ? [messages[0], { role: 'user', content: reportRequest(task, messages) }] : messages, tools: last ? undefined : schemas, maxTokens: 1_400, temperature: 0.3, signal: ctx.signal, patienceMs: 25_000 });
      ctx.spend(r);
      model = r.model;
      if (!r.toolCalls.length) {
        const { ok, output } = annotate(r.text.trim(), log, ctx);
        ctx.emit('agent.done', { id: task.id, ok, output: clip(output, 8_000), ms: Date.now() - started, model });
        return { ...task, ok, output };
      }
      repairCalls(r);
      messages.push(assistantTurn(r), ...await useTools(task.id, r, tools, ctx, log));
      trimOldResults(messages);
    }
    throw new Error('it ran out of steps');
  } catch (err) {
    if (ctx.signal.aborted || err instanceof StoppedError) throw err;
    // One specialist failing must not sink the answer: tell the lead what to do.
    // The reason goes to the log only; provider errors can name the account.
    if (!(err instanceof CapacityError)) logger.warn(`[swarm] ${ctx.runId} ${task.id} ${task.specialist}: ${err.message}`);
    const output = err instanceof CapacityError
      ? 'Not done: the models are busy. Answer without this part and say it is missing.'
      : 'Not done: something went wrong. Answer without this part, or try once more with a simpler task.';
    ctx.emit('agent.done', { id: task.id, ok: false, output, ms: Date.now() - started, model });
    return { ...task, ok: false, output };
  }
}

function readTasks(args, ctx, max) {
  const list = Array.isArray(args.tasks) ? args.tasks : typeof args.tasks === 'string' ? JSON.parse(args.tasks) : [];
  const tasks = list.filter((t) => t && SPECIALISTS[t.specialist] && String(t.goal || '').trim().length >= 15).slice(0, max);
  return tasks.map((t) => ({
    id: `t${++ctx.taskCount}`, specialist: t.specialist, name: SPECIALISTS[t.specialist].name,
    title: String(t.title || SPECIALISTS[t.specialist].name).replace(/\s+/g, ' ').slice(0, 80),
    goal: String(t.goal).slice(0, 4_000),
    useResults: (Array.isArray(t.useResults) ? t.useResults : []).map(String),
  }));
}

// Recent turns, newest kept longest, within a fixed size so a long chat never
// outgrows a model's per-minute budget.
function recentTurns(history) {
  const turns = [];
  let room = 6_000;
  for (const m of [...history].reverse()) {
    if (turns.length >= 10 || room < 200) break;
    const text = m.content.length > 1_800 ? `${m.content.slice(0, 1_200)}\n[…]\n${m.content.slice(-400)}` : m.content;
    turns.unshift({ role: m.role, content: text.slice(0, room) });
    room -= Math.min(text.length, room);
  }
  while (turns.length && turns[0].role !== 'user') turns.shift();
  return turns;
}

async function lookAtImage(url, question, ctx) {
  const callId = ctx.nextCallId();
  ctx.emit('agent.tool', { id: 'lead', callId, tool: 'look', label: 'Looking at your image', state: 'running' });
  try {
    // Ask our own image host for a small JPEG, then send the bytes inline: not
    // every provider fetches remote images.
    const small = url.replace('/upload/', '/upload/w_1024,h_1024,c_limit,q_auto,f_jpg/');
    const res = await fetch(small, { signal: AbortSignal.any([ctx.signal, AbortSignal.timeout(15_000)]) });
    if (!res.ok) throw new Error(`image host answered with ${res.status}`);
    const data = Buffer.from(await res.arrayBuffer()).toString('base64');
    const r = await complete({
      role: 'vision', maxTokens: 900, temperature: 0.2, signal: ctx.signal,
      // Base64 would wreck the token estimate; both providers count an image as roughly a thousand tokens.
      messages: [{ role: 'user', content: [
        { type: 'text', text: `Describe this image precisely for someone who cannot see it and must answer: "${question.slice(0, 600)}". Include all readable text, numbers, layout and details that matter.` },
        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${data}` } },
      ] }],
      costHint: 2_500,
    });
    ctx.spend(r);
    ctx.emit('agent.tool', { id: 'lead', callId, tool: 'look', label: 'Looked at your image', state: 'done', detail: clip(r.text, 2_000) });
    return `\n\n[The person attached an image. What it shows, from a vision model: ${clip(r.text, 3_000)}]`;
  } catch (err) {
    if (ctx.signal.aborted || err instanceof CapacityError) throw err;
    ctx.emit('agent.tool', { id: 'lead', callId, tool: 'look', label: 'Could not read the image', state: 'failed' });
    logger.warn(`[swarm] ${ctx.runId} image: ${err.message}`);
    return '\n\n[The person attached an image, but it could not be read. Say so.]';
  }
}

/** Runs one message to completion. Returns the final answer text. */
export async function orchestrate({ workspaceId, message, history, imageUrl, docIds, ctx }) {
  const lean = capacity() !== 'full';
  const maxTasks = lean ? 2 : RUN.tasksPerWave;
  const attached = docIds.flatMap((id) => { try { return [getDocument(workspaceId, id)]; } catch { return []; } });
  for (const d of attached) ctx.readVersions.set(d.docId, d.version);

  // Links the person gave, plus those in their files, notes and earlier answers.
  const memories = memoriesFor(workspaceId, message);
  const given = [message, ...history.filter((m) => m.role === 'user').map((m) => m.content)].flatMap(urlsIn);
  allowUrls(ctx, [...given, ...[...history, ...attached].map((x) => x.content).concat(memories.map((m) => m.text)).flatMap(urlsIn)]);
  ctx.givenUrls = new Set(given.flatMap((u) => { try { return [u, normalUrl(u)]; } catch { return []; } }));

  const seen = imageUrl ? await lookAtImage(imageUrl, message, ctx) : '';
  // The person's own words and files can back up a figure too.
  ctx.research.text.push(message, seen, ...history.map((m) => m.content), ...attached.map((d) => d.content));
  const messages = [
    { role: 'system', content: leadPrompt({
      memories, documents: listDocuments(workspaceId).slice(0, 10), attached, lean,
      now: new Date().toISOString().slice(0, 16).replace('T', ' '),
    }) },
    ...recentTurns(history),
    { role: 'user', content: message + seen },
  ];
  const tools = Object.fromEntries(LEAD_TOOLS.map((n) => [n, TOOLS[n]]));
  let waves = 0;

  for (let step = 0; step < RUN.leadSteps; step++) {
    ctx.checkStop();
    const last = step === RUN.leadSteps - 1;
    const schemas = [...(waves < RUN.maxWaves ? [delegateSchema(maxTasks)] : []), ...Object.values(tools).map(schemaOf)];
    if (last) messages.push({ role: 'user', content: '(Write the final answer now from what you have.)' });

    const r = await complete({ role: 'lead', messages, tools: schemas, toolChoice: last ? 'none' : 'auto', maxTokens: 2_000, temperature: 0.35, signal: ctx.signal, onText: ctx.onAnswer });
    ctx.spend(r);
    if (!r.toolCalls.length || (last && r.text.trim())) {
      await saveForgotten(message, ctx);
      const answer = checkAnswer(r.text.trim(), ctx);
      if (r.finish === 'length') return `${answer}…\n\n*The answer hit the length limit. Say “continue” for the rest.*`;
      return answer;
    }

    // Anything said before a tool call was thinking out loud, not the answer.
    if (r.text) ctx.onAnswer('');
    repairCalls(r);
    messages.push(assistantTurn(r));

    const others = { ...r, toolCalls: r.toolCalls.filter((c) => c.name !== 'delegate') };
    const [done, ...waveResults] = await Promise.all([
      useTools('lead', others, tools, ctx),
      ...r.toolCalls.filter((c) => c.name === 'delegate').map(async (call) => {
        const reply = (content) => ({ role: 'tool', tool_call_id: call.id, content });
        if (waves >= RUN.maxWaves) return reply('No more waves for this message. Answer with what you have.');
        let tasks;
        try { tasks = readTasks(parseArgs(call.badArgs ?? call.args), ctx, maxTasks); } catch { tasks = []; }
        if (!tasks.length) return reply(`No usable tasks. Each needs a specialist (${Object.keys(SPECIALISTS).join(', ')}), a title and a complete goal.`);
        const wave = ++waves;
        ctx.emit('wave.started', { wave, tasks: tasks.map(({ id, specialist, name, title, goal }) => ({ id, specialist, name, title, goal })) });
        const results = await Promise.all(tasks.map((t, i) => runSpecialist(t, i, ctx)));
        for (const x of results) ctx.results.set(x.id, x);
        return reply(results.map((x) => `[${x.id}] ${x.name}, "${x.title}"${x.ok ? '' : ' (FAILED)'}\n${clip(x.output, results.length > 2 ? 2_400 : 3_400)}`).join('\n\n') + evidenceNote(ctx));
      }),
    ]);
    messages.push(...done, ...waveResults);
    trimOldResults(messages, 3);
  }
  throw new Error('The agents could not finish this one.');
}
