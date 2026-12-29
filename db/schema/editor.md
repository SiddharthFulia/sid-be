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
| `editor_projects` | project | `doc` is the document of `spec.js` as JSON, up to 1 MB. `rev` goes up with every save; a save with an old one changes nothing. `touchedAt` is the last time it was opened or saved |
| `editor_project_media` | file used in a project | rebuilt on every save, only for files of the same workspace |
| `editor_overlays` | text or shape drawn by the page | `file` is our own name in the project's folder |
| `editor_renders` | export | `status` queued, running, done, failed, stopped. `doc` and `drawings` are the project as it was when the export was asked for. They and `ipHash` are cleared when it ends |
