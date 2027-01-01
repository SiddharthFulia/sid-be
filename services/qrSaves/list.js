// What a saved QR code looks like outside, and the list of one owner. The list is made in a thread
// (services/database/look.js), so nothing here may write or open the database by itself.

import { listed } from '../../helpers/asBytes.js';
import { readonly } from '../database/readonly.js';

// ─── Serialization ───────────────────────────────────────────────
// Rows go out as objects the FE can consume directly (JSON parsed,
// booleans instead of 0/1, plain field names). Callers should not need
// to know we're storing JSON-as-TEXT.
export function rowToItem(r, { includePng = false } = {}) {
  if (!r) return null;
  let styleConfig = {};
  try { styleConfig = JSON.parse(r.style_config || '{}'); } catch {}
  let sourceMeta = null;
  if (r.source_meta) {
    try { sourceMeta = JSON.parse(r.source_meta); } catch {}
  }
  return {
    id: r.id,
    title: r.title || '',
    payload: r.payload,
    payloadKind: r.payload_kind,
    styleConfig,
    // Full data URL only when a caller opted in (view page, list-with-preview).
    // Omitted from the paginated list body to keep response size sane.
    pngDataUrl: includePng ? (r.png_data_url || null) : null,
    hasPng: !!r.png_data_url,
    public: !!r.public,
    views: r.views || 0,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    // Provenance — where this save originated. 'manual' is the legacy default
    // (added retroactively via column DEFAULT). 'tattoo' rows carry the full
    // Gemini analysis in sourceMeta.
    sourceKind: r.source_kind || 'manual',
    sourceMeta,
  };
}

/** What success() would send for { items, total, limit, offset }. One row after the other, so that they are never all in memory twice. */
export function qrCodes({ ownerKey, limit = 30, offset = 0, sourceKind = null }) {
  const most = Math.min(Math.max(parseInt(limit, 10) || 30, 1), 100), from = Math.max(parseInt(offset, 10) || 0, 0);
  const where = `FROM qr_saves WHERE owner_key = ?${sourceKind ? ' AND source_kind = ?' : ''}`, who = sourceKind ? [ownerKey, sourceKind] : [ownerKey];
  const items = [];
  for (const row of readonly().prepare(`SELECT * ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`).iterate(...who, most, from)) items.push(Buffer.from(JSON.stringify(rowToItem(row, { includePng: true }))));
  const { n: total } = readonly().prepare(`SELECT COUNT(*) AS n ${where}`).get(...who);
  return listed('items', items, { total, limit: most, offset: from });
}
