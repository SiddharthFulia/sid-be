// Saved work: what a visitor made in a tool, as JSON the page understands. The
// server keeps it as text and never looks inside.

import { setImmediate as breathe } from 'node:timers/promises';
import { db } from './schema.js';
import { LIMITS } from './config.js';
import { EditorError, invalid, notFound } from '../editor/errors.js';
import { text } from '../editor/media.js';
import { size } from '../editor/limits.js';
import { takeWork } from './limits.js';

const ID = /^[A-Za-z0-9_-]{12,40}$/;
const TOOL = /^[a-z0-9][a-z0-9-]{0,59}$/;
const DAY = 86_400_000;

const shape = (w) => ({ id: w.workId, tool: w.tool, title: w.title, bytes: w.bytes, createdAt: w.createdAt, updatedAt: w.updatedAt });
const getStmt = db.prepare('SELECT * FROM toolbox_work WHERE ownerId = ? AND workId = ?');
const usedStmt = db.prepare('SELECT COUNT(*) AS items, COALESCE(SUM(bytes), 0) AS bytes FROM toolbox_work WHERE ownerId = ?');
const totalStmt = db.prepare('SELECT COALESCE(SUM(bytes), 0) FROM toolbox_work').pluck();
const listStmt = db.prepare('SELECT workId, tool, title, bytes, createdAt, updatedAt FROM toolbox_work WHERE ownerId = @ownerId AND (@tool IS NULL OR tool = @tool) ORDER BY updatedAt DESC, rowid DESC');
const saveStmt = db.prepare(`INSERT INTO toolbox_work (ownerId, workId, tool, title, bytes, createdAt, updatedAt, data) VALUES (@ownerId, @workId, @tool, @title, @bytes, @now, @now, @data)
  ON CONFLICT (ownerId, workId) DO UPDATE SET tool = @tool, title = @title, bytes = @bytes, updatedAt = @now, data = @data`);

export function listWork({ ownerId }, tool) {
  if (tool !== undefined && !TOOL.test(tool)) throw invalid('tool must be the short name of a tool.');
  return { items: listStmt.all({ ownerId, tool: tool ?? null }).map(shape), usedBytes: usedStmt.get(ownerId).bytes, maxBytes: LIMITS.workBytes, keepDays: LIMITS.workKeepDays };
}

export function readWork({ ownerId }, id) {
  const w = getStmt.get(ownerId, id);
  if (!w) throw notFound('That work');
  return { ...shape(w), data: JSON.parse(w.data) };
}

const saveTx = db.transaction((who, w) => {
  const old = getStmt.get(who.ownerId, w.workId);
  const used = usedStmt.get(who.ownerId);
  if (!old && used.items >= LIMITS.items) throw new EditorError(409, 'WORK_FULL', `You can keep ${LIMITS.items} pieces of work. Delete one first.`);
  const more = w.bytes - (old?.bytes || 0);
  if (more > 0) {
    if (used.bytes + more > LIMITS.workBytes) throw new EditorError(409, 'WORK_FULL', `Your saved work takes ${size(used.bytes)} of ${size(LIMITS.workBytes)}. Delete some of it first.`);
    if (totalStmt.get() + more > LIMITS.workTotalBytes) throw new EditorError(507, 'DISK_FULL', 'The server can not keep more work right now. Please try again later.');
    takeWork(who, more);
  }
  saveStmt.run({ ...w, ownerId: who.ownerId });
});

/** Creates or replaces. Two devices that save the same work: the later one counts. */
export function saveWork(who, workId, body) {
  if (!ID.test(workId)) throw invalid('The id must have 12 to 40 letters, digits, - or _.');
  const { tool, title, data } = body ?? {};
  if (typeof tool !== 'string' || !TOOL.test(tool)) throw invalid('tool must be the short name of a tool.');
  if (data === undefined) throw invalid('data is missing.');
  let json;
  // Thousands of lists inside each other are read by JSON.parse, but not written again.
  try { json = JSON.stringify(data); } catch { throw invalid('This work is nested too deeply to save.'); }
  const bytes = Buffer.byteLength(json);
  if (bytes > LIMITS.itemBytes) throw new EditorError(413, 'TOO_LARGE', `This work is too large to save. The limit is ${LIMITS.itemBytes / 1024} KB.`);
  saveTx.immediate(who, { workId, tool, title: text(title, LIMITS.titleChars) || 'Untitled', bytes, data: json, now: Date.now() });
  return shape(getStmt.get(who.ownerId, workId));
}

export function deleteWork({ ownerId }, id) {
  if (!db.prepare('DELETE FROM toolbox_work WHERE ownerId = ? AND workId = ?').run(ownerId, id).changes) throw notFound('That work');
}
export const deleteAllWork = ({ ownerId }) => db.prepare('DELETE FROM toolbox_work WHERE ownerId = ?').run(ownerId);
/** A few at a time: each can have 256 KB, and everybody waits meanwhile. */
export async function sweepWork(now) {
  const some = db.prepare('DELETE FROM toolbox_work WHERE rowid IN (SELECT rowid FROM toolbox_work WHERE updatedAt < ? LIMIT 20)');
  let n = 0;
  for (let gone = -1; gone; n += gone) { gone = some.run(now - LIMITS.workKeepDays * DAY).changes; if (gone) await breathe(); }
  return n;
}
