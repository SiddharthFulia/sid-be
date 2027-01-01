// Room Designer V2.0 — analyze pipeline. Runs synchronously on the
// BE box (no worker queue needed) because every step is either an
// inline child-process spawn (ffmpeg) or a quick HTTP call to a
// service we already operate (Python face service for YOLOv8, Groq
// for the critique). End-to-end takes ~10-15s on a 20-second source
// video at 1280×720.
//
// Steps:
//   1. ffmpeg keyframe extract → 6 frames evenly spaced across the
//      video, written to a temp dir as JPGs (smaller than PNGs and
//      MediaPipe/YOLO doesn't care).
//   2. For each frame: convert to data URL → POST to the existing
//      `/detect-objects` Python service (already wired into face.js,
//      runs YOLOv8-nano ONNX on the 5090 if available, falls back
//      to CPU). Aggregate detections across frames.
//   3. Cluster detections by label, drop low-confidence + duplicate
//      across frames. Compute a coarse `spaceGapPct` from the
//      fraction of frame area not covered by detections.
//   4. Hand the structured detection summary to a language model
//      (roomCritique.js), which returns roomType, toneNotes and
//      missing[{label, why}], or general ideas when it can't.
//   5. Merge worker output with our detections into the final
//      analysis JSON the FE renders.

import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { program } from '../care/work/programs.js';
import { detectObjects } from '../face.js';
import { critiqueRoom } from './roomCritique.js';
import { appendLog as appendJobLog } from './logStore.js';
import { updateProgress } from './roomStore.js';
import logger from '../../helpers/logger.js';

const KEYFRAME_COUNT = 6;
const DETECTION_THRESHOLD = 0.35;

// ── ffmpeg keyframe extract ──────────────────────────────────────
// Generates KEYFRAME_COUNT frames evenly spaced from 5% to 95% of
// the video duration so we skip black-frame intros and tail-frames.
async function extractKeyframes(videoPath) {
  const tmp = path.join(os.tmpdir(), `room_${crypto.randomBytes(6).toString('hex')}`);
  fs.mkdirSync(tmp, { recursive: true });
  const made = new Promise((resolve, reject) => {
    // -vf "select='not(mod(n,FRAME_INTERVAL))'" would tie us to a known
    // frame count; better to use fps math: assume worst-case 30 fps and
    // 30s clip = 900 frames → keep every 150th. ffmpeg's `thumbnail`
    // filter is even simpler — it picks visually-representative frames.
    const args = [
      '-y',
      '-i', videoPath,
      '-vf', `thumbnail,scale=1024:-2`,
      '-frames:v', String(KEYFRAME_COUNT),
      path.join(tmp, 'frame_%02d.jpg'),
    ];
    const proc = program('ffmpeg', args, { stdio: 'pipe' });
    let stderr = '';
    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    proc.on('error', (err) => reject(new Error(`ffmpeg spawn failed: ${err.message}`)));
    proc.on('close', (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg exit ${code}: ${stderr.slice(-400)}`));
      // Collect whatever frames landed (thumbnail can produce fewer than
      // requested if the source is shorter than expected).
      const frames = fs.readdirSync(tmp)
        .filter((f) => f.endsWith('.jpg'))
        .sort()
        .map((f) => path.join(tmp, f));
      if (frames.length === 0) return reject(new Error('ffmpeg produced no keyframes'));
      resolve({ tmp, frames });
    });
  });
  return made.catch((err) => { fs.rmSync(tmp, { recursive: true, force: true }); throw err; });
}

// ── YOLOv8 detection on each keyframe ───────────────────────────
async function detectAcrossFrames(framePaths, onFrame = () => {}) {
  const allDetections = [];
  for (let i = 0; i < framePaths.length; i++) {
    onFrame(i + 1, framePaths.length);
    try {
      const buf = await fs.promises.readFile(framePaths[i]);
      const dataUrl = `data:image/jpeg;base64,${buf.toString('base64')}`;
      const res = await detectObjects(dataUrl, DETECTION_THRESHOLD);
      const items = Array.isArray(res?.detections) ? res.detections : (Array.isArray(res?.objects) ? res.objects : []);
      for (const d of items) {
        // Service may return {label, confidence, box:[x1,y1,x2,y2]} or
        // {class, score, bbox}. Normalize both shapes.
        const label = d.label || d.class || d.name;
        const conf  = d.confidence ?? d.score ?? d.conf ?? 0;
        const bbox  = d.box || d.bbox || d.boundingBox;
        if (label && conf >= DETECTION_THRESHOLD) {
          allDetections.push({ label: String(label).toLowerCase(), conf, bbox, frameIdx: i });
        }
      }
    } catch (err) {
      logger.warn(`[room] detect frame ${i} failed: ${err.message}`);
    }
  }
  return allDetections;
}

// ── Cluster + score ─────────────────────────────────────────────
// One row per unique label, taking the max confidence across frames
// + counting how many frames it appeared in (a stable item should
// appear in most frames).
function summarizeDetections(rawDetections, frameCount) {
  const byLabel = new Map();
  for (const d of rawDetections) {
    const prev = byLabel.get(d.label);
    if (!prev) {
      byLabel.set(d.label, { label: d.label, conf: d.conf, frames: 1 });
    } else {
      prev.conf   = Math.max(prev.conf, d.conf);
      prev.frames += 1;
    }
  }
  const detected = Array.from(byLabel.values())
    .sort((a, b) => b.conf - a.conf)
    .slice(0, 12)
    .map((d) => ({
      label: titleCase(d.label),
      conf: +d.conf.toFixed(2),
      stability: +(d.frames / Math.max(1, frameCount)).toFixed(2),
    }));
  return detected;
}

function titleCase(s) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

// Coarse unused-volume estimate. We don't have depth here (that
// lands in a follow-up); approximate with "fraction of pixels not
// inside any detection bbox" averaged across frames. Caps at 80%
// because a real photo of an empty wall will always have SOME
// camera/floor/etc detection from YOLO.
function estimateGap(rawDetections, frameCount) {
  if (frameCount === 0) return 0;
  // bbox coverage per frame ≈ sum of (w·h) but YOLO bboxes can overlap,
  // so this is a high-bound. Use a softer heuristic: more unique
  // labels → less gap.
  const uniqueLabels = new Set(rawDetections.map((d) => d.label)).size;
  // 0 items → 60% gap; 10+ items → ~10% gap. Linear blend.
  const pct = Math.round(Math.max(5, 60 - uniqueLabels * 5));
  return Math.min(80, pct);
}

// Internal helper — writes both to the row's progressMessage AND
// appends a line to the shared job_logs table so the FE log strip
// has a timestamped feed. jobId is optional: when omitted (testing)
// the function is a no-op.
function step(jobId, msg) {
  if (!jobId) return;
  try { updateProgress(jobId, msg); } catch (_) {}
  try { appendJobLog(jobId, 'room', msg); } catch (_) {}
}

// ── Public: full analyze pipeline ───────────────────────────────
// `jobId` is optional but recommended — when provided, the pipeline
// writes a progress line at every meaningful step so the FE log
// strip can show what's happening during the ~10-15s wait.
export async function analyzeRoom(videoPath, { jobId } = {}) {
  const startedAt = Date.now();
  step(jobId, 'Extracting keyframes from the video…');
  const { tmp, frames } = await extractKeyframes(videoPath);
  step(jobId, `Got ${frames.length} keyframes · scaling to 1024px`);
  try {
    step(jobId, `Running object detection across ${frames.length} frames…`);
    const rawDetections = await detectAcrossFrames(frames, (i, n) =>
      step(jobId, `Detecting objects · frame ${i}/${n}`)
    );
    const detected      = summarizeDetections(rawDetections, frames.length);
    const spaceGapPct   = estimateGap(rawDetections, frames.length);
    step(jobId, `Detected ${detected.length} distinct items · ~${spaceGapPct}% unused`);

    step(jobId, 'Asking Groq for a room critique…');
    const critique = await critiqueRoom({ detected, spaceGapPct });

    step(jobId, `Critique complete · ${critique.missing.length} suggestions`);
    const elapsedMs = Date.now() - startedAt;
    return {
      analysis: {
        roomType:    critique.roomType,
        toneNotes:   critique.toneNotes,
        detected:    detected.map((d) => ({
          label: d.label, conf: d.conf, box: d.stability >= 0.5 ? 'stable' : 'partial',
        })),
        missing:     critique.missing,
        spaceGapPct,
      },
      keyframeCount: frames.length,
      elapsedMs,
    };
  } finally {
    // Best-effort cleanup. Even if every frame succeeded we still
    // want the temp dir gone.
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}
  }
}
