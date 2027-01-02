// The program of a chat counts for whoever wrote the message: the tool hears the address and the chats of that person.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fakeFetch } from './fake-models.mjs';

process.env.DOTENV_CONFIG_PATH = 'none.env';
process.env.GROQ_API_KEY = 'made-up';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swarm-code-'));
process.chdir(dir);
globalThis.fetch = fakeFetch;
const S = new URL('../../services/swarm/', import.meta.url);
const [tool] = (await import(new URL('tools/code.js', S))).default;
const runs = await import(new URL('runs.js', S));
const { db } = await import(new URL('schema.js', S));
const { executeRun } = await import(new URL('executor.js', S));
test.after(() => { process.chdir(os.tmpdir()); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('a program of a chat is run for the person of the chat', { timeout: 30_000 }, async () => {
  const seen = [], run = tool.run;
  tool.run = (args, ctx) => { seen.push({ code: args.code, ip: ctx.ip, workspaceId: ctx.workspaceId }); return run(args, ctx); };
  const who = { workspaceId: 'w'.repeat(40), ipHash: 'the address' }, { runId } = runs.createRun({ who, chatId: null, text: 'a swarm, please', imageUrl: null, docs: [] }).run;
  await executeRun(runId, { send: () => {} });
  assert.deepEqual(seen, [{ code: 'print(42)', ip: 'the address', workspaceId: who.workspaceId }]);
});
