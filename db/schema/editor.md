# Schema: video editor

Source: `services/editor/schema.js`. Files are in `data/editor/` (see
`services/editor/storage.js`); the tables hold everything else.

Times are milliseconds, `...Sec` columns are seconds. `workspaceId` is a hash of
the key in the browser, made with another prefix than the agent chat's, so the
two can't be matched. Ids are 24 random hex digits.

| Table | One row per | Notes |
|---|---|---|
| `editor_media` | uploaded file | `status` uploading, processing, ready, failed. `format` is a key of `FORMATS` in `sniff.js`, found by content. `storedBytes` counts the preview files made from it. `info` is JSON for the renderer (stream numbers, colours, rotation, thumbnails). `ipHash` is cleared when the upload is complete |
| `editor_chunks` | chunk that has arrived | removed when the upload is complete |
