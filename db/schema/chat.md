# Schema — Chat lane

Source: `services/aiVideo/db.js`.

Threads and messages of the agent chat (`services/swarm`, which adds its own
tables and the `workspaceId` column in `services/swarm/schema.js`).
CASCADE from `chat_conversations` → `chat_messages` wipes threads cleanly.

## `chat_conversations`

| Column | Type | Purpose |
|---|---|---|
| `chatId` | TEXT PK | uuid |
| `title` | TEXT | auto from first user line |
| `model` | TEXT | default model for new turns |
| `provider` | TEXT | `swarm`; older rows keep the lane they used |
| `pinned` | INTEGER | 0/1 — pinned-first sidebar sort |
| `archived` | INTEGER | 0/1 |
| `vault` | INTEGER | 0/1 |
| `temperature` | REAL | per-thread sampler override |
| `maxTokens` | INTEGER | per-thread cap |
| `imageGenEnabled` | INTEGER | 0/1 — draw-mode toggle (older threads) |
| `imageGenModel` | TEXT | e.g. `flux-schnell` (older threads) |
| `createdAt` `updatedAt` | TEXT | ISO |

### Indexes

| Name | Columns | Query |
|---|---|---|
| `idx_chat_conv_updated` | `(archived, updatedAt DESC)` | sidebar list |
| **NEW** `idx_chat_conv_pinned_updated` | `(pinned DESC, archived, updatedAt DESC)` | pinned-first sidebar sort |

## `chat_messages`

Every user + assistant turn. FK CASCADE from `chat_conversations`.

| Column | Type | Purpose |
|---|---|---|
| `messageId` | TEXT PK | uuid |
| `chatId` | TEXT NOT NULL FK | parent thread |
| `role` | TEXT | `user` \| `assistant` \| `system` |
| `content` | TEXT NOT NULL | body |
| `imageUrl` | TEXT | Cloudinary vision input |
| `docName` `docText` | TEXT | attached document |
| `model` `provider` | TEXT | resolved at send time |
| `tokensIn` `tokensOut` `elapsedMs` | INTEGER | telemetry |
| `jobId` | TEXT | unused, kept for older rows |
| `compacted` | INTEGER | 0/1 — older rows replaced by a summary message, hidden from context |
| `createdAt` | TEXT | ISO |

### Indexes

| Name | Columns | Query |
|---|---|---|
| `idx_chat_msgs_chat` | `(chatId, createdAt ASC)` | thread render (ascending on purpose) |

## Legacy: `chat_jobs`

Databases created before the agent chat still contain this table (jobs of the
removed 5090 chat lane). It is no longer created and nothing writes to it.
`deleteConversation()` still removes its rows for a deleted conversation when
the table exists. Never drop it.
