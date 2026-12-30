// Asks a language model for data. Two tries on different ways, because what one
// model breaks or cuts off the next one often gets right:
//   1. GPT-OSS 120B on Groq in JSON mode
//   2. the model router of the agent chat, which takes the first lane with room
// Whatever comes back is read tolerantly (helpers/looseJson.js) and checked by
// the caller, so nobody sees the words of a JSON parser.

import logger from '../helpers/logger.js';
import { readJson } from '../helpers/looseJson.js';
import { chatGroq } from './groq.js';
import { complete } from './swarm/llm.js';

const TRY_MS = 25_000;        // both together stay below the minute a proxy waits

/** `kind`: 'unreadable' (answers came, none could be used), 'busy' or 'down'. */
export class NoAnswer extends Error {
  constructor(kind, detail) { super(detail); this.name = 'NoAnswer'; this.kind = kind; }
}

/**
 * name    for the log
 * check   (object) => the clean data, or null when it can't be used
 * enough  (data) => whether an answer that was cut off is still worth showing
 */
export async function askJson({ name, system, user, maxTokens = 1500, temperature = 0.5, check, enough = () => true }) {
  const ways = [
    async () => {
      const { reply, cut, model } = await chatGroq(user, [], 'openai/gpt-oss-120b', { system, maxTokens, temperature, json: true, signal: AbortSignal.timeout(TRY_MS) });
      return { text: reply, cut, model };
    },
    async () => {
      const { text, finish, model } = await complete({
        role: 'helper', messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        maxTokens, temperature, patienceMs: 4_000, signal: AbortSignal.timeout(TRY_MS), discreet: true,
      });
      return { text, cut: finish === 'length', model };
    },
  ];

  let spare = null;           // cut off early, but better than nothing
  const failures = [];
  for (const ask of ways) {
    try {
      const { text, cut, model } = await ask();
      const read = readJson(text);
      const data = read && check(read.value);
      if (data && ((read.whole && !cut) || enough(data))) return { data, model };
      if (data) spare ??= { data, model };
      failures.push('unreadable');
      logger.warn(`[${name}] ${model}: ${data ? 'cut off early' : 'not usable'}, ${text.length} characters`);
    } catch (err) {
      failures.push(err.status === 429 || err.name === 'CapacityError' ? 'busy' : 'down');
      logger.warn(`[${name}] no answer: ${err.message}`);
    }
  }
  if (spare) return spare;
  throw new NoAnswer(failures.includes('unreadable') ? 'unreadable' : failures[0], failures.join(', '));
}
