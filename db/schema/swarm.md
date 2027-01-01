# Schema: agent chat

Source: `services/swarm/schema.js`. Chats and messages live in
`chat_conversations` and `chat_messages` (see `chat.md`), which get a
`workspaceId` and a `runId` column here. Chats with no `workspaceId` are from
before workspaces and open only with the vault token.

Times are milliseconds. `workspaceId` is a hash of the key in the browser.

| Table | One row per | Notes |
|---|---|---|
| `swarm_runs` | message being answered | `status` queued, running, done, failed, stopped. `published = 0` waits behind an earlier run in the same chat. `heartbeatAt` older than 45 s means the runner died. `attempt` only goes up, `given` of them were given back. `ipHash` is cleared when the run ends. Deleted with the chat |
| `swarm_events` | step in a run | `(runId, seq)`; what the event stream replays. Kept 30 days |
| `swarm_memories` | remembered fact | `source` agent or person, `pinned` |
| `swarm_documents` | document | current text and `version` |
| `swarm_document_versions` | saved version | newest 30 per document |
| `swarm_lane_usage` | model lane per UTC day | requests, tokens, Cloudflare neurons, what the provider says is left |
| `swarm_rate` | limit window | counters, removed when they expire. The API counts in memory and writes down once a second by how much each has grown (`services/swarm/rateLimit.js`), so a number read here can be a second old. What is over is found by `idx_swarm_rate_expires`. What the chat or the video worker counts too is written at once |
| `swarm_memory_fts`, `swarm_doc_fts` | | FTS5 search, written in the same transaction as their table; `rowid` is the table's `id` |
