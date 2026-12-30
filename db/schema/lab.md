# Schema — Lab

Source: `services/lab/copies.js`.

## `lab_copies` — which code gets copied

One number per day, demo and framework. Nothing about the visitor.

| Column | Type | Purpose |
|---|---|---|
| `day` | TEXT NOT NULL | `YYYY-MM-DD`, UTC |
| `demo` | TEXT NOT NULL | id of a Lab demo, `marquee` |
| `framework` | TEXT NOT NULL | `react` \| `tailwind` \| `next` \| `vue` \| ... \| `cpp` |
| `count` | INTEGER NOT NULL DEFAULT 0 | copies that day |

Primary key `(day, demo, framework)`, which also serves the weekly sums.

### Indexes

| Name | Columns |
|---|---|
| `idx_lab_copies_demo` | `(demo, framework, day)` |
