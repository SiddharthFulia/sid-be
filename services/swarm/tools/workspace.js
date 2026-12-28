// Memory and documents, as agents see them.

import { addMemory, searchMemories } from '../memory.js';
import { cleanLinks, urlsIn } from '../evidence.js';
import { allowUrls } from './web.js';
import { createDocument, getDocument, listDocuments, saveDocument, searchDocuments } from '../documents.js';

const line = (d) => `- ${d.docId} "${d.title}" (v${d.version}, ${d.chars} characters): ${d.snippet}`;
// What an agent saves stays around, so its links are checked like an answer's.
const checked = (ctx, text, original) => (typeof text === 'string' ? cleanLinks(text, ctx, { original }).text : text);
const announce = (ctx, doc, action) => ctx.emit('document.saved', { docId: doc.docId, title: doc.title, version: doc.version, action });

export default [
  {
    name: 'save_memory',
    description: 'Remember one lasting fact about the person or their work: a preference, a goal, a decision, a name. Not for things that only matter in this chat, and never for passwords or keys.',
    parameters: { type: 'object', properties: { text: { type: 'string', description: 'One short, self-contained sentence' } }, required: ['text'] },
    label: () => 'Saving a memory',
    async run({ text }, ctx) {
      if (ctx.count('memories') > 5) return { ok: false, text: 'That is enough new memories for one message.' };
      const memory = addMemory({ workspaceId: ctx.workspaceId, text: checked(ctx, text), source: 'agent' });
      ctx.remembered = true;
      ctx.emit('memory.saved', { memory });
      return { text: `Saved: ${memory.text}`, detail: memory.text };
    },
  },
  {
    name: 'search_memory',
    description: 'Look through everything this workspace remembers.',
    parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
    label: (a) => `Recalling “${a.query}”`,
    run: async ({ query }, ctx) => searchMemories(ctx.workspaceId, query).map((m) => `- ${m.text}`).join('\n') || 'Nothing remembered about that.',
  },
  {
    name: 'find_documents',
    description: 'List the workspace documents, or search inside them.',
    parameters: { type: 'object', properties: { query: { type: 'string', description: 'Leave empty to list the newest' } } },
    label: (a) => (a.query ? `Searching documents for “${a.query}”` : 'Looking at documents'),
    async run({ query }, ctx) {
      const docs = query ? searchDocuments(ctx.workspaceId, query) : listDocuments(ctx.workspaceId).slice(0, 15);
      return docs.map(line).join('\n') || 'No matching documents.';
    },
  },
  {
    name: 'read_document',
    description: 'Read a workspace document. Long ones come in parts; pass `from` to continue.',
    parameters: { type: 'object', properties: { docId: { type: 'string' }, from: { type: 'integer', description: 'Character to start at' } }, required: ['docId'] },
    label: () => 'Reading a document',
    async run({ docId, from = 0 }, ctx) {
      const doc = getDocument(ctx.workspaceId, String(docId));
      const at = Math.max(0, Number(from) || 0);
      const part = doc.content.slice(at, at + 4_400);
      const rest = doc.content.length - at - part.length;
      ctx.readVersions.set(doc.docId, doc.version);
      allowUrls(ctx, urlsIn(doc.content));
      return { text: `"${doc.title}" version ${doc.version}\n\n${part}${rest > 0 ? `\n\n[${rest} more characters, continue with from=${at + part.length}]` : ''}`, detail: doc.title };
    },
  },
  {
    name: 'write_document',
    description: 'Create a document, or change one. New: give title and content. Change: give docId plus either `append`, or `find` and `replace` for one exact passage, or full `content`. Markdown. Use for anything the person will keep, edit or share.',
    parameters: {
      type: 'object',
      properties: {
        docId: { type: 'string' }, title: { type: 'string' }, content: { type: 'string' }, append: { type: 'string' },
        find: { type: 'string', description: 'Exact text that occurs once' }, replace: { type: 'string' },
      },
    },
    label: (a) => (a.docId ? 'Editing a document' : `Writing “${a.title || 'a document'}”`),
    async run({ docId, title, content, append, find, replace }, ctx) {
      if (ctx.count('documentWrites') > 6) return { ok: false, text: 'That is enough document changes for one message.' };
      if (!docId) {
        if (!title || !content) return { ok: false, text: 'A new document needs a title and content.' };
        const doc = createDocument({ workspaceId: ctx.workspaceId, title, content: checked(ctx, content), by: 'agent' });
        ctx.readVersions.set(doc.docId, doc.version);
        announce(ctx, doc, 'created');
        return { text: `Created ${doc.docId} "${doc.title}". The person can open it in the Documents panel; do not repeat its text in the answer.`, detail: doc.title };
      }
      const doc = getDocument(ctx.workspaceId, String(docId));
      let next = content;
      if (find !== undefined) {
        const parts = doc.content.split(find);
        if (!find || parts.length !== 2) return { ok: false, text: `The text to find occurs ${find ? parts.length - 1 : 0} times. Quote a longer exact passage that occurs once.` };
        next = parts.join(replace ?? '');
      } else if (append !== undefined) next = `${doc.content.trimEnd()}\n\n${append}`;
      else if (content !== undefined && ctx.readVersions.get(doc.docId) !== doc.version) {
        return { ok: false, text: 'Read the current document before replacing all of it, so nobody’s edits are lost.' };
      }
      const saved = saveDocument({ workspaceId: ctx.workspaceId, docId: doc.docId, title, content: checked(ctx, next, doc.content), baseVersion: doc.version, by: 'agent' });
      ctx.readVersions.set(saved.docId, saved.version);
      if (saved.version !== doc.version) announce(ctx, saved, 'updated');
      return { text: `Saved "${saved.title}" as version ${saved.version}.`, detail: saved.title };
    },
  },
];
