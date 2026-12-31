// The agent chat of /ai/chat. Everything about it: services/swarm/README.md.
import { entry } from './entry.js';
import { LIMITS } from '../swarm/config.js';

const n = (x) => x.toLocaleString('en-US');
const CHAT = '/ai/chat';
const calls = `${LIMITS.ipApiPerMinute} calls a minute for one address`;
const text = `${calls}, ${LIMITS.ipBytesPerDay / 1024 / 1024} MB of text a day`;
const more = { kind: 'swarm/chat', page: CHAT, header: ['X-Workspace-Key!'], limit: calls };

export default [
  { at: 'GET /api/swarm/status', what: 'Says how many messages to the agents are left today, how long the queue is and which specialists there are.' },
  { at: 'POST /api/swarm/messages', service: 'Groq and Cloudflare Workers AI', body: ['text!', 'chatId', 'imageDataUrl', 'docs:json'],
    limit: `${LIMITS.perMinute} a minute and ${LIMITS.perDay} a day for one browser, ${LIMITS.ipPerMinute} and ${LIMITS.ipPerDay} for one address, ${LIMITS.maxQueued} waiting at once, ${n(LIMITS.messageChars)} letters`,
    what: 'Takes a message to the agents, with a picture or documents if there are any, and puts it in the queue. The lead agent answers and calls in specialists when it is worth it.' },

  { at: 'GET /api/swarm/chats', what: 'Lists the chats that this browser has had with the agents.' },
  { at: 'GET /api/swarm/chats/:chatId', what: 'Gives one chat with the agents, with all its messages and the answers that are still being written.' },
  { at: 'PATCH /api/swarm/chats/:chatId', body: ['title', 'pinned:boolean'], what: 'Gives a chat with the agents another name or pins it to the top.' },
  { at: 'DELETE /api/swarm/chats/:chatId', what: 'Deletes a chat with the agents.' },

  { at: 'GET /api/swarm/runs/:runId/events', kind: 'swarm/run', limit: `${LIMITS.streamsPerIp} open at once for one address`, query: ['after:number'],
    what: 'Stays open while the agents write an answer, and sends every step and every piece of text as it comes.' },
  { at: 'GET /api/swarm/runs/:runId/trace', kind: 'swarm/run', what: 'Gives all steps of a finished answer of the agents: who did what, with which tools.' },
  { at: 'POST /api/swarm/runs/:runId/stop', kind: 'swarm/run', what: 'Stops an answer of the agents. What was written so far stays.' },

  { at: 'GET /api/swarm/memory', kind: 'swarm/memory', what: 'Lists what the agents have remembered for this browser.' },
  { at: 'POST /api/swarm/memory', kind: 'swarm/memory', limit: `${calls}, ${LIMITS.memoriesPerWorkspace} notes of ${LIMITS.memoryChars} letters`, body: ['text!', 'pinned:boolean'], what: 'Adds a note that the agents will remember.' },
  { at: 'PATCH /api/swarm/memory/:memoryId', kind: 'swarm/memory', body: ['text', 'pinned:boolean'], what: 'Changes or pins a note that the agents remember.' },
  { at: 'DELETE /api/swarm/memory/:memoryId', kind: 'swarm/memory', what: 'Deletes a note that the agents remember.' },

  { at: 'GET /api/swarm/documents', kind: 'swarm/documents', query: ['q'], what: 'Lists or searches the documents that agents and people write together.' },
  { at: 'POST /api/swarm/documents', kind: 'swarm/documents', limit: `${text}, ${LIMITS.docsPerWorkspace} documents of ${n(LIMITS.docChars)} letters`, body: ['title!', 'content!'], what: 'Makes a new document in the agent chat.' },
  { at: 'GET /api/swarm/documents/:docId', kind: 'swarm/documents', what: 'Gives one document of the agent chat.' },
  { at: 'PUT /api/swarm/documents/:docId', kind: 'swarm/documents', limit: text, body: ['title', 'content', 'baseVersion!:number'], what: 'Saves a document of the agent chat. If it was saved from somewhere else in the meantime, the server refuses and gives the newer one.' },
  { at: 'DELETE /api/swarm/documents/:docId', kind: 'swarm/documents', what: 'Deletes a document of the agent chat.' },
  { at: 'GET /api/swarm/documents/:docId/versions', kind: 'swarm/documents', what: 'Lists the older versions of a document of the agent chat, 30 at most.' },
  { at: 'POST /api/swarm/documents/:docId/restore', kind: 'swarm/documents', limit: text, body: ['version!:number'], what: 'Brings back an older version of a document of the agent chat.' },
].map((e) => entry('chat')({ ...more, ...e }));
