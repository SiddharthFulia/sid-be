# Schema — Sentinel

Source: `services/sentinel/store.js` (self-owned tables on the shared
`data/sid.db` connection). Names are contract-locked
(`portfolio/sentinel/CONTRACT.md` §7): `sessions`, `faces`, `recordings`.
Which browser made a session stands in `made_by` (cinema.md), lane `sentinel`.

## `sessions` — one live/upload analysis session

| Column | Type | Purpose |
|---|---|---|
| `id` | TEXT PK | `crypto.randomUUID()` |
| `mode` | TEXT NOT NULL | `upload` \| `live` |
| `preset` | TEXT NOT NULL DEFAULT 'auto' | `auto` \| `fast` \| `balanced` \| `best` |
| `budget_ms` | INTEGER | per-frame latency budget, clamped 1000–5000 |
| `detect` | TEXT | JSON `{people,faces,fire,density}` |
| `vault` | INTEGER NOT NULL DEFAULT 0 | 1 ⇒ created with vault JWT; authority for face-recognition gating |
| `status` | TEXT NOT NULL DEFAULT 'created' | `created` \| `uploading` \| `queued` \| `processing` \| `live` \| `done` \| `error` \| `deleted` |
| `error` | TEXT | worker-reported failure (≤800 chars) |
| `created_at` `started_at` `ended_at` | TEXT | ISO timestamps |

### Indexes

| Name | Columns |
|---|---|
| `idx_sentinel_sessions_created` | `(created_at DESC)` |
| `idx_sentinel_sessions_status_created` | `(status, created_at DESC)` — hourly stuck-session sweep |

## `faces` — vault-enrolled identities

| Column | Type | Purpose |
|---|---|---|
| `id` | TEXT PK | uuid |
| `name` | TEXT NOT NULL | display name |
| `photo_urls` | TEXT NOT NULL | JSON array of absolute URLs (`/api/sentinel/faces/photo/<uuid>.<ext>`) |
| `created_at` | TEXT NOT NULL | |

### Indexes

| Name | Columns |
|---|---|
| `idx_sentinel_faces_created` | `(created_at DESC)` |

## `recordings` — durable Cloudinary artifacts per finished session

Inserted by `PATCH /api/sentinel/worker/sessions/:id` on `status:"done"`.

| Column | Type | Purpose |
|---|---|---|
| `id` | TEXT PK | uuid |
| `session_id` | TEXT NOT NULL | FK-by-convention → `sessions.id` |
| `raw_url` `annotated_url` `events_url` | TEXT | Cloudinary delivery URLs (mp4, mp4, events.jsonl) |
| `raw_public_id` `annotated_public_id` `events_public_id` | TEXT | for `uploader.destroy` on DELETE |
| `duration_s` | REAL | |
| `frames` `peak_people` `alert_count` | INTEGER | worker stats |
| `created_at` | TEXT NOT NULL | |

### Indexes

| Name | Columns | Query |
|---|---|---|
| `idx_sentinel_recordings_created` | `(created_at DESC)` | newest-first list |
| `idx_sentinel_recordings_session` | `(session_id)` | cascade delete with session |
