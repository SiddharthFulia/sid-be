// SQLite store for the /qr studio's Save-to-Library feature. Schema
// lives in services/aiVideo/db.js so the shared migration runner picks
// it up on boot.
//
// Owner model: no accounts. The FE sends a stable browser fingerprint
// hash as `X-QR-Owner: <hex>`; that hash is the row's owner_key. Anyone
// with the same fingerprint can list / edit / delete their rows;
// everyone can read `public=1` rows via /qr/s/:id.

import { db } from '../aiVideo/db.js';
import { looking } from '../database/threads.js';
import { rowToItem } from './list.js';

// ─── nanoid-style slug ───────────────────────────────────────────
// 8 chars from a URL-safe alphabet gives us ~62^8 ≈ 2.18e14 possibilities
// — plenty for a personal portfolio's collision odds. We do check for
// collisions on insert and retry up to 5x, so accidental clashes bail
// out cleanly instead of silently overwriting.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
function makeSlug(len = 8) {
  let s = '';
  for (let i = 0; i < len; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return s;
}

// ─── Prepared statements ─────────────────────────────────────────
const insertStmt = db.prepare(`
  INSERT INTO qr_saves
    (id, owner_key, title, payload, payload_kind, style_config, png_data_url, public, views, created_at, updated_at, source_kind, source_meta)
  VALUES
    (@id, @owner_key, @title, @payload, @payload_kind, @style_config, @png_data_url, @public, 0, @created_at, @updated_at, @source_kind, @source_meta)
`);
const selectByIdStmt = db.prepare('SELECT * FROM qr_saves WHERE id = ?');
const incrementViewsStmt = db.prepare('UPDATE qr_saves SET views = views + 1 WHERE id = ?');
const deleteStmt = db.prepare('DELETE FROM qr_saves WHERE id = ? AND owner_key = ?');
const patchStmt = db.prepare(`
  UPDATE qr_saves
     SET title = COALESCE(@title, title),
         public = COALESCE(@public, public),
         updated_at = @updated_at
   WHERE id = @id AND owner_key = @owner_key
`);

// ─── Public API ──────────────────────────────────────────────────
export function createSave({
  ownerKey, title, payload, payloadKind, styleConfig, pngDataUrl, isPublic = true,
  sourceKind = 'manual', sourceMeta = null,
}) {
  const now = Date.now();
  // Retry a handful of times if we happen to hit a slug collision.
  for (let i = 0; i < 5; i++) {
    const id = makeSlug(8);
    try {
      insertStmt.run({
        id,
        owner_key: ownerKey,
        title: title || null,
        payload,
        payload_kind: payloadKind,
        style_config: typeof styleConfig === 'string' ? styleConfig : JSON.stringify(styleConfig || {}),
        png_data_url: pngDataUrl || null,
        public: isPublic ? 1 : 0,
        created_at: now,
        updated_at: now,
        source_kind: sourceKind || 'manual',
        source_meta: sourceMeta
          ? (typeof sourceMeta === 'string' ? sourceMeta : JSON.stringify(sourceMeta))
          : null,
      });
      return { id, createdAt: now };
    } catch (err) {
      // UNIQUE PK violation → new slug and retry. Anything else re-throws.
      if (!/UNIQUE/i.test(String(err.message))) throw err;
    }
  }
  throw new Error('Failed to generate a unique slug after 5 attempts');
}

export function getById(id, { includePng = true } = {}) {
  return rowToItem(selectByIdStmt.get(id), { includePng });
}

export function getByIdRaw(id) {
  return selectByIdStmt.get(id) || null;
}

export function bumpViews(id) {
  incrementViewsStmt.run(id);
}

/** The rows of one owner as a finished answer. With a picture each, a hundred of them can have 50 MB: a thread makes it. */
export const listByOwner = (what) => looking.run('qrCodes', [what]);

export function deleteSave({ id, ownerKey }) {
  const info = deleteStmt.run(id, ownerKey);
  return info.changes > 0;
}

export function patchSave({ id, ownerKey, title, isPublic }) {
  const params = {
    id,
    owner_key: ownerKey,
    title: typeof title === 'string' ? title : null,
    public: typeof isPublic === 'boolean' ? (isPublic ? 1 : 0) : null,
    updated_at: Date.now(),
  };
  const info = patchStmt.run(params);
  if (info.changes === 0) return null;
  return rowToItem(selectByIdStmt.get(id), { includePng: false });
}
