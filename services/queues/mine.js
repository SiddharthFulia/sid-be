// Whose order is it? The same key as with the order itself, of which only a hash is kept (services/auth/madeBy.js and the
// keys of the agent chat, the editor and the tools).

import { ownerHash } from '../auth/clientKey.js';
import { isMine } from '../auth/madeBy.js';
import { workspaceIdFor as editorOf } from '../editor/workspace.js';
import { KEY_RE, workspaceIdFor as chatsOf } from '../swarm/workspace.js';
import { ownerIdFor } from '../toolbox/key.js';
import { ask } from '../care/work/kinds.js';

const noted = (lane) => (req, key) => isMine(req, lane, key);
/** `of(header)`: what the table holds for it, or null. */
const inRow = (sql, header, of) => (req, key) => { const sent = req.get(header), mine = typeof sent === 'string' ? of(sent) : null; return !!mine && ask(sql, { key })[0]?.mine === mine; };
const workspace = (of) => (sent) => (KEY_RE.test(sent) ? of(sent) : null);
const MINE = {
  ...Object.fromEntries(['video', 'image', 'lipsync', 'audio', 'mesh', 'room'].map((lane) => [lane, noted(lane)])),
  live: noted('sentinel'),
  download: inRow('SELECT ownerHash AS mine FROM yt_jobs WHERE id = @key', 'x-client-key', (sent) => ownerHash('ytdl', sent)),
  agents: inRow('SELECT workspaceId AS mine FROM swarm_runs WHERE runId = @key', 'x-workspace-key', workspace(chatsOf)),
  export: inRow('SELECT workspaceId AS mine FROM editor_renders WHERE renderId = @key', 'x-workspace-key', workspace(editorOf)),
  tool: inRow('SELECT ownerId AS mine FROM toolbox_jobs WHERE jobId = @key', 'x-toolbox-key', (sent) => ownerIdFor(sent.replaceAll('-', '').toUpperCase())),
};
/** The owner sees every order. Deepfakes are made in the vault, so nobody else has any. */
export const mayRead = (req, queue, key) => !!req.vault || !!(Object.hasOwn(MINE, queue) && MINE[queue](req, key));
