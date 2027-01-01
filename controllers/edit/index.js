// /api/edit/* — Video editor library (OpenReel exports).
//
// Endpoints
//   POST   /api/edit/upload                multipart 'video' → { id, url, bytes, vault }
//   GET    /api/edit/list                  vault: list of saved edits (empty for everybody else)
//   GET    /api/edit/file/:id.mp4          stream the MP4 with Range support
//   GET    /api/edit/poster/:id.jpg        first-frame thumbnail (ffmpeg-extracted lazily on first request)
//   DELETE /api/edit/:id                   vault-required
//   POST   /api/edit/bulk-delete           vault-required, body { ids: [...] }
//
// Storage: data/edit-library/<id>.mp4 + <id>.json (sidecar metadata).
// Posters are lazy-generated at data/edit-library/<id>.jpg on first
// request to keep upload fast.
//
// Vault model:
//   - Anonymous uploads land with vault=0: whoever has the link can play them.
//   - Vault-token uploads land with vault=1 (private).
//   - GET /list with no vault token is empty: nobody browses what others saved.
//   - DELETE / bulk-delete always require the vault token.

import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import { spawn } from "child_process";
import multer from "multer";
import logger from "../../helpers/logger.js";
import { success, error } from "../../helpers/res_helper.js";
import { halfOf } from "../../helpers/half.js";
import { refuse } from "../../helpers/refuse.js";
import { endingOf, roomStorage, withRoom, wrongKind } from "../../middlewares/uploads.js";
import { NoRoom } from "../../services/diskRoom.js";
import { closing } from "../../services/care/work/atwork.js";
import { cutOff } from "../../services/care/work/requests.js";
import { program } from "../../services/care/work/programs.js";
import { mayReadFile, signFileLink } from "../../services/auth/vault.js";
import { listFor } from "../../services/auth/vaultOnly.js";
import { files } from "../../services/files/thread.js";
import { probeClip } from "../../services/ffmpeg/probe.js";
import { endWhenStuck, inTurn } from "../../services/ffmpeg/turn.js";
import { forgetOrder, place } from "../../services/queues/keys.js";
import { ipHash } from "../../services/swarm/workspace.js";

const ROOT      = process.cwd();
const LIB_DIR   = path.join(ROOT, "data", "edit-library");
fs.mkdirSync(LIB_DIR, { recursive: true });

const VALID_EXTS = new Set([".mp4", ".webm", ".mov", ".mkv"]);
const MAX_BYTES  = 500 * 1024 * 1024;   // 500 MB cap per video — communicated to the user via the editor hint banner

// ─── multer setup ─────────────────────────────────────────────
const storage = roomStorage({
  destination: (_req, _file, cb) => cb(null, LIB_DIR),
  filename:    (_req, file, cb) => {
    const id  = crypto.randomBytes(8).toString("hex");
    const ext = (path.extname(file.originalname || "") || ".mp4").toLowerCase();
    if (!VALID_EXTS.has(ext)) return cb(wrongKind('That kind of file can not be edited here. MP4, WebM, MOV and MKV can.'));
    cb(null, `${id}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: MAX_BYTES } });
export const editUploadMiddleware = withRoom(upload.single("video"), { maxBytes: MAX_BYTES });

// ─── sidecar JSON metadata ────────────────────────────────────
function sidecarPath(id) { return path.join(LIB_DIR, `${id}.json`); }

async function readSidecar(id) {
  try {
    return JSON.parse(await fs.promises.readFile(sidecarPath(id), "utf8"));
  } catch { return null; }
}

/** Without a wait: it is a few hundred bytes, and written in one step with the key of the order (place). */
function writeSidecar(id, data) {
  try { fs.writeFileSync(sidecarPath(id), JSON.stringify(data)); } catch (e) {
    logger.warn(`[edit] sidecar write failed for ${id}: ${e.message}`);
  }
}

// Links for a row the caller may see. Private rows get a link that expires.
function links(m) {
  const t = m.vault ? `?t=${signFileLink(`edit:${m.id}`)}` : "";
  return { url: `/api/edit/file/${m.id}${m.ext || ".mp4"}${t}`, poster: `/api/edit/poster/${m.id}.jpg${t}` };
}

async function findVideoFile(id) {
  for (const ext of VALID_EXTS) {
    const p = path.join(LIB_DIR, `${id}${ext}`);
    try { return { path: p, ext, size: (await fs.promises.stat(p)).size }; } catch { /* another one, then */ }
  }
  return null;
}
/** The video, and whatever lies beside it. */
async function removeVideo(found, id) {
  await fs.promises.unlink(found.path);
  await Promise.all([sidecarPath(id), path.join(LIB_DIR, `${id}.jpg`)].map((p) => fs.promises.rm(p, { force: true }).catch(() => {})));
}

// Loose ID validator — prevents path traversal.
const ID_RE = /^[a-f0-9]{16}$/i;
const isSafeId = (id) => ID_RE.test(id);

// ─── POST /api/edit/upload ────────────────────────────────────
export const postEditUpload = async (req, res) => {
  if (!req.file) return error(res, "Upload a 'video' field", 400);
  const fullName = req.file.filename;
  const id       = path.parse(fullName).name;
  const ext      = path.extname(fullName);
  const vault    = req.vault ? 1 : 0;

  const meta = {
    id,
    ext,
    title:       (req.body?.title || "").slice(0, 120) || "Untitled edit",
    aspectRatio: (req.body?.aspectRatio || "").slice(0, 16) || null,
    durationSec: parseFloat(req.body?.durationSec) || null,
    bytes:       req.file.size,
    vault,
    createdAt:   new Date().toISOString(),
  };
  place(req, "edit", () => { writeSidecar(id, meta); return meta; });

  logger.info(`[edit/upload] ${id} · ${(req.file.size / (1024 * 1024)).toFixed(1)} MB · vault=${vault}`);
  return success(res, { ...meta, ...links(meta) });
};

// ─── GET /api/edit/list ──────────────────────────────────────
// For the vault. Whoever saved something has its link.
export const getEditList = async (req, res) => {
  const entries = await files.run("library", [LIB_DIR]);

  const items = entries.map((m) => ({ ...m, ...links(m) }));
  return success(res, listFor(req, { items, count: items.length, vaultUnlocked: !!req.vault }));
};

// ─── GET /api/edit/file/:id.<ext> ─────────────────────────────
export const getEditFile = async (req, res) => {
  const raw = String(req.params.name || "");
  if (!/^[a-f0-9]{16}\.[a-z0-9]+$/i.test(raw)) return error(res, "Bad id", 400);
  const id  = path.parse(raw).name;
  const found = await findVideoFile(id);
  if (!found) return error(res, "Not found", 404);
  const meta = await readSidecar(id);

  // Vault rows aren't streamed to anonymous callers.
  if (meta?.vault && !mayReadFile(req, `edit:${id}`)) return error(res, "Vault required", 401);

  const stat = found;
  res.setHeader("Content-Type",  found.ext === ".webm" ? "video/webm" : "video/mp4");
  res.setHeader("Content-Length", stat.size);
  res.setHeader("Cache-Control", meta?.vault ? "private, max-age=300" : "public, max-age=86400");
  res.setHeader("Content-Disposition", `inline; filename="${raw}"`);

  const range = req.headers.range;
  if (range) {
    const m = /bytes=(\d+)-(\d*)/.exec(range);
    if (m) {
      const start = parseInt(m[1], 10);
      const end   = m[2] ? Math.min(parseInt(m[2], 10), stat.size - 1) : stat.size - 1;
      res.status(206);
      res.setHeader("Content-Range",  `bytes ${start}-${end}/${stat.size}`);
      res.setHeader("Accept-Ranges",  "bytes");
      res.setHeader("Content-Length", end - start + 1);
      return fs.createReadStream(found.path, { start, end }).pipe(res);
    }
  }
  fs.createReadStream(found.path).pipe(res);
};

// ─── GET /api/edit/poster/:id.jpg ─────────────────────────────
// Lazy-extracts a thumbnail from the first second on first request.
export const getEditPoster = async (req, res) => {
  const raw = String(req.params.name || "");
  if (!/^[a-f0-9]{16}\.jpg$/i.test(raw)) return error(res, "Bad id", 400);
  const id   = path.parse(raw).name;
  const dest = path.join(LIB_DIR, `${id}.jpg`);
  const meta = await readSidecar(id);
  if (meta?.vault && !mayReadFile(req, `edit:${id}`)) return error(res, "Vault required", 401);

  if (!await fs.promises.access(dest).then(() => true, () => false)) {
    const found = await findVideoFile(id);
    if (!found) return error(res, "Not found", 404);

    try {
      await new Promise((resolve, reject) => {
        const proc = spawn("ffmpeg", [
          "-y",
          "-ss", "00:00:01",
          "-i", found.path,
          "-frames:v", "1",
          "-vf", "scale=480:-2",
          "-q:v", "5",
          dest,
        ], { stdio: ["ignore", "ignore", "pipe"] });
        let err = "";
        proc.stderr.on("data", (d) => { err += d.toString(); });
        proc.on("error", reject);
        proc.on("close", (code) => code === 0 ? resolve() : reject(new Error(err.slice(-200))));
      });
    } catch (e) {
      logger.warn(`[edit/poster] extract failed for ${id}: ${e.message}`);
      return error(res, "Poster extraction failed", 500);
    }
  }

  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader("Cache-Control", meta?.vault ? "private, max-age=300" : "public, max-age=86400");
  fs.createReadStream(dest).pipe(res);
};

// ─── DELETE /api/edit/:id ─────────────────────────────────────
export const deleteEdit = async (req, res) => {
  const id = req.params.id;
  if (!isSafeId(id)) return error(res, "Bad id", 400);
  const found = await findVideoFile(id);
  if (!found) return error(res, "Not found", 404);
  try { await removeVideo(found, id); forgetOrder("edit", id); } catch (e) {
    return error(res, `Could not delete: ${e.message}`, 500);
  }
  logger.info(`[edit/delete] removed ${id}`);
  return success(res, { id, deleted: true });
};

// ─── POST /api/edit/bulk-delete ───────────────────────────────
export const postEditBulkDelete = async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : null;
  if (!ids || ids.length === 0) return error(res, "ids[] required", 400);
  const results = [];
  for (const id of ids) {
    const found = isSafeId(id) ? await findVideoFile(id) : null;
    if (!found) { results.push({ id, ok: false, error: isSafeId(id) ? "not found" : "bad id" }); continue; }
    try { await removeVideo(found, id); forgetOrder("edit", id); results.push({ id, ok: true }); } catch (e) { results.push({ id, ok: false, error: e.message }); }
  }
  const ok = results.filter((r) => r.ok).length;
  logger.info(`[edit/bulk-delete] ${ok}/${results.length} removed`);
  return success(res, { results, ok, total: results.length });
};

// ─── POST /api/edit/process ───────────────────────────────────
// Server-side ffmpeg trim + aspect-crop + optional music mix.
// Multer accepts BOTH 'video' (required) and 'music' (optional)
// — multer.fields() lets us multiplex one POST for the whole edit.
const processStorage = roomStorage({
  // One folder for all files of a request, so one call removes them all.
  destination: (req, _file, cb) => {
    if (!req.workDir) {
      req.workDir = path.join(os.tmpdir(), `edit_${crypto.randomBytes(6).toString("hex")}`);
      req.workDirMade = fs.promises.mkdir(req.workDir, { recursive: true });
    }
    req.workDirMade.then(() => cb(null, req.workDir), cb);
  },
  filename: (_req, file, cb) => {
    const ext = endingOf(file.originalname, file.fieldname === "music" ? ".mp3" : ".mp4");
    cb(null, `${file.fieldname}-${crypto.randomBytes(4).toString("hex")}${ext}`);
  },
});
const processUpload = multer({
  storage: processStorage,
  limits:  { fileSize: MAX_BYTES },
});
const dropWorkDir = async (req) => { if (req.workDir) await fs.promises.rm(req.workDir, { recursive: true, force: true, maxRetries: 3 }); };
const processFiles = processUpload.fields([
  { name: "video",  maxCount: 1  },   // legacy single-clip alias
  { name: "clips",  maxCount: 20 },   // multi-clip path
  { name: "music",  maxCount: 1  },
]);
// The clips and the video made of them are on the disk at the same time.
export const editProcessMiddleware = withRoom((req, res, next) => processFiles(req, res, async (err) => {
  if (err) try { await dropWorkDir(req); } catch (_) {}
  next(err);
}), { copies: 2, message: "The server has no room for new videos right now. Your video was not made." });

const QUALITY_MAP = {
  fast:     { crf: 26, preset: "veryfast" },
  balanced: { crf: 22, preset: "medium"   },
  high:     { crf: 18, preset: "slow"     },
  max:      { crf: 14, preset: "slow"     },
};

// Build the list of (file, in, out) windows that each clip
// contributes to the output. trimMode='remove' splits one clip into
// two windows so the cut-out segment disappears from the concat.
function expandSegments(clips, segments) {
  const out = [];
  clips.forEach((c, i) => {
    const seg = segments?.[i] || {};
    const dur = Math.max(0, parseFloat(seg.duration) || 0);
    const s   = Math.max(0, parseFloat(seg.trimStart) || 0);
    const e   = parseFloat(seg.trimEnd);
    const end = Number.isFinite(e) && e > s ? e : dur;
    const mode = seg.trimMode === "remove" ? "remove" : "keep";
    if (mode === "remove") {
      if (s > 0)         out.push({ clip: c, path: c.path, ss: 0, t: s });
      if (end < dur)     out.push({ clip: c, path: c.path, ss: end, t: dur - end });
    } else {
      out.push({ clip: c, path: c.path, ss: s, t: Math.max(0.05, end - s) });
    }
  });
  return out;
}

// Aspect-ratio crop. ffmpeg `crop=W:H:(in_w-W)/2:(in_h-H)/2` keeps
// the center of the frame. For each preset we compute target W/H
// from the source dimensions so we never upscale, only crop.
//
// Returns the ffmpeg `-vf` filter chain (without the `-vf` flag).
function buildVideoFilter(aspect, custom) {
  if (!aspect || aspect === "source") return null;

  // Custom rectangle crop — coords are fractions 0..1 of the source
  // video, computed live by the FE's drawing overlay. ffmpeg takes
  // exact pixels (or `iw*…` expressions). We use the expression form
  // so we don't need to ffprobe source dims up front, AND we floor
  // every value to an even pixel so H.264's `yuv420p` doesn't choke
  // on odd dimensions.
  if (aspect === "custom" && custom) {
    const { x, y, w, h } = custom;
    return [
      `crop='floor(iw*${w}/2)*2':'floor(ih*${h}/2)*2':`
          + `'floor(iw*${x}/2)*2':'floor(ih*${y}/2)*2'`,
      `scale=trunc(iw/2)*2:trunc(ih/2)*2`,
    ].join(",");
  }

  const [aw, ah] = aspect.split(":").map(Number);
  if (!aw || !ah) return null;
  // Preset crop: keep the center of the frame at the target aspect.
  const arN = `${aw}`, arD = `${ah}`;
  return [
    `crop='if(gt(iw/ih,${arN}/${arD}),floor(ih*${arN}/${arD}/2)*2,iw)':`
        + `'if(gt(iw/ih,${arN}/${arD}),ih,floor(iw*${arD}/${arN}/2)*2)':`
        + `'(in_w-out_w)/2':'(in_h-out_h)/2'`,
    `scale=trunc(iw/2)*2:trunc(ih/2)*2`,
  ].join(",");
}

// The size a clip has after buildVideoFilter, or null when it can't be told.
function croppedSize(info, aspect, custom) {
  if (!info?.width) return null;
  let { width: w, height: h } = info;
  const [aw, ah] = String(aspect).split(":").map(Number);
  if (aspect === "custom" && custom) { w *= custom.w; h *= custom.h; }
  else if (aw && ah) { if (w / h > aw / ah) w = (h * aw) / ah; else h = (w * ah) / aw; }
  const even = (n) => Math.max(2, Math.floor(n / 2) * 2);
  return { w: even(w), h: even(h) };
}

function ffmpegRun(args, label, room) {
  return new Promise((resolve, reject) => {
    const proc = program("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] }), is = endWhenStuck(proc);
    room.watch(proc);
    let err = "";
    proc.stderr.on("data", (d) => { err += d.toString(); });
    proc.on("error", (e) => reject(new Error(`${label} spawn failed: ${e.message}`)));
    proc.on("close", (code) => {
      if (room.low) return reject(room.low);
      if (is.stuck) return reject(is.stuck);
      if (code !== 0) return reject(new Error(`${label} exit ${code}: ${err.slice(-400)}`));
      resolve();
    });
  });
}

export const postEditProcess = async (req, res) => {
  try { return await renderEdit(req, res); } finally { try { await dropWorkDir(req); } catch (_) {} }
};

async function renderEdit(req, res) {
  // Accept both legacy single 'video' and multi 'clips' uploads.
  const clipsIn = (req.files?.clips || []).map((f) => ({ path: f.path, name: f.originalname }));
  const legacyOne = (req.files?.video || [])[0];
  if (legacyOne) clipsIn.push({ path: legacyOne.path, name: legacyOne.originalname });
  const musicIn = (req.files?.music || [])[0]?.path || null;
  if (clipsIn.length === 0) return error(res, "Upload at least one 'clips' (or 'video') file", 400);

  const id     = crypto.randomBytes(8).toString("hex");
  const whole  = path.join(LIB_DIR, `${id}.mp4`), out = halfOf(whole);

  const aspect      = String(req.body?.aspectRatio || "source");
  const qualityKey  = String(req.body?.quality || "balanced");
  const quality     = QUALITY_MAP[qualityKey] || QUALITY_MAP.balanced;
  const fpsKey      = String(req.body?.fps || "source");
  const mv          = parseFloat(req.body?.musicVolume);
  const musicVolume = Number.isFinite(mv) ? Math.max(0, Math.min(1, mv)) : 0.7;
  const title       = (req.body?.title || "Untitled edit").slice(0, 120);
  const vault       = req.vault ? 1 : 0;

  let segments = [];
  try { segments = JSON.parse(req.body?.segments || "[]"); } catch (_) {}
  if (segments.length === 0) {
    // Legacy single-file path used trimStart/trimEnd/durationSec fields.
    const dur = parseFloat(req.body?.durationSec) || 0;
    segments = [{
      trimStart: parseFloat(req.body?.trimStart) || 0,
      trimEnd:   parseFloat(req.body?.trimEnd)   || dur,
      duration:  dur,
      trimMode:  "keep",
    }];
  }

  const windows = expandSegments(clipsIn, segments);
  if (windows.length === 0) return error(res, "Nothing to render — every segment was empty", 400);

  const custom = (aspect === "custom") ? {
    x: Math.max(0, Math.min(0.99, parseFloat(req.body?.cropX) || 0)),
    y: Math.max(0, Math.min(0.99, parseFloat(req.body?.cropY) || 0)),
    w: Math.max(0.02, Math.min(1, parseFloat(req.body?.cropW) || 1)),
    h: Math.max(0.02, Math.min(1, parseFloat(req.body?.cropH) || 1)),
  } : null;
  const vf       = buildVideoFilter(aspect, custom);
  const fps      = parseFloat(fpsKey);
  const fpsFilter = fps >= 1 && fps <= 120 ? `fps=${fps}` : null;

  try {
    // Each input window becomes one -ss / -t pair pointing at the
    // matching local file. Then a single filter_complex concats every
    // window into one stream pair, applies crop + fps + music mix.
    // -ss and -t belong before the -i they cut.
    const args = ["-y"];
    windows.forEach((w) => args.push("-ss", w.ss.toFixed(2), "-t", w.t.toFixed(2), "-i", w.path));

    // Clips may differ in size, and some have no sound. The joined video takes
    // the first clip's shape; others are fitted inside it with black bars.
    await Promise.all(clipsIn.map(async (c) => { c.info = await probeClip(c.path); }));
    const sizes = windows.map((w) => croppedSize(w.clip.info, aspect, custom));
    const [first] = sizes;
    const mixed = sizes.every(Boolean) && sizes.some((z) => z.w !== first.w || z.h !== first.h);
    const fit = mixed ? `,scale=${first.w}:${first.h}:force_original_aspect_ratio=decrease,pad=${first.w}:${first.h}:(ow-iw)/2:(oh-ih)/2` : "";
    const musicInputIdx = windows.length;
    if (musicIn) args.push("-i", musicIn);

    // Build the per-window pre-processing chain (force size + fps
    // so concat doesn't choke on heterogeneous inputs), then concat.
    const wantsFps = fpsFilter ? `,${fpsFilter}` : "";
    const prepChain = vf ? `${vf}${wantsFps}` : (wantsFps ? wantsFps.slice(1) : null);

    const labels = windows.map((_, i) => `[v${i}]`);
    const audioLabels = windows.map((_, i) => `[a${i}]`);
    const filterParts = [];
    windows.forEach((w, i) => {
      const pre = prepChain ? `,${prepChain}` : "";
      filterParts.push(`[${i}:v]format=yuv420p${pre}${fit},setsar=1[v${i}]`);
      filterParts.push(w.clip.info?.hasAudio === false
        ? `anullsrc=channel_layout=stereo:sample_rate=48000,atrim=duration=${w.t.toFixed(2)}[a${i}]`
        : `[${i}:a]aresample=async=1[a${i}]`);
    });
    const concatInputs = windows.map((_, i) => `${labels[i]}${audioLabels[i]}`).join("");
    filterParts.push(
      `${concatInputs}concat=n=${windows.length}:v=1:a=1[outv][outa]`
    );

    let videoMap = "[outv]";
    let audioMap = "[outa]";
    if (musicIn) {
      const mIdx = musicInputIdx;
      filterParts.push(
        `[outa]volume=${(1 - musicVolume * 0.6).toFixed(2)}[aSrc]`,
        `[${mIdx}:a]volume=${musicVolume.toFixed(2)}[aMus]`,
        `[aSrc][aMus]amix=inputs=2:duration=first:dropout_transition=0[outaMix]`
      );
      audioMap = "[outaMix]";
    }

    args.push("-filter_complex", filterParts.join(";"));
    args.push("-map", videoMap, "-map", audioMap);
    args.push(
      "-c:v", "libx264",
      "-preset", quality.preset,
      "-crf", String(quality.crf),
      "-pix_fmt", "yuv420p",
      "-movflags", "+faststart",
      "-c:a", "aac",
      "-b:a", "192k",
      out
    );

    logger.info(`[edit/process] ${id} · ${title} · clips=${clipsIn.length} windows=${windows.length} aspect=${aspect} fps=${fpsKey} q=${qualityKey} music=${!!musicIn}`);
    // It computes as much as a film that is made anew, so it shares their places.
    await inTurn(ipHash(req), () => ffmpegRun(args, "edit-process", req.room));

    await fs.promises.rename(out, whole);
    const stat = await fs.promises.stat(whole);
    const totalSec = windows.reduce((acc, w) => acc + w.t, 0);
    const meta = {
      id,
      ext:         ".mp4",
      title,
      aspectRatio: aspect === "source" ? null : aspect,
      durationSec: totalSec || parseFloat(req.body?.durationSec) || null,
      bytes:       stat.size,
      vault,
      createdAt:   new Date().toISOString(),
    };
    place(req, "edit", () => { writeSidecar(id, meta); return meta; });

    return success(res, { ...meta, ...links(meta) });
  } catch (e) {
    logger.error(`[edit/process] failed: ${e.message}`);
    await fs.promises.unlink(out).catch(() => {});
    if (e instanceof NoRoom) return refuse(res, e.status, e.code, e.message);
    if (closing()) return cutOff(res);
    return error(res, "The video could not be rendered. Try again, or with other clips.", 500);
  }
}
