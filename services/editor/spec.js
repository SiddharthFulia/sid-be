// What a project means, in one place. The page previews with this file and the
// server renders with it, so both show the same picture and play the same sound.
//
// It lives in sid-be/services/editor/spec.js and is copied unchanged to
// portfolio/src/lib/editor/spec.js. Plain ES module: no imports, no Node or
// browser APIs, no state. Change it here first, then copy it.
//
//   const tl = compile(doc, media)          once per change; media: { [mediaId]: Media }
//   const { layers } = sceneAt(tl, frame, W, H)   what to draw, bottom to top
//   soundsOf(tl), duckCurve(tl, peaks), clipGain(...)   what to play
//
// ORDER OF STEPS for one picture ("picture" = the cropped source, u and v run
// 0..1 from its top left):
//    1 source frame at srcT      2 crop            3 flip
//    4 scale to layer.w x layer.h
//    5 pixelate   6 blur   7 sharpen
//    8 chroma key: alpha from the colour at this point (keyAlpha)
//    9 colour and look, one lookup table (buildLut, trilinear)
//   10 vignette  11 grain
//   12 shape mask (alpha)       13 opacity
//   14 place: centre layer.cx, layer.cy, turned layer.rotation degrees clockwise
//   15 gate: the reveal shape of a transition, in frame space (alpha)
//   16 blend onto everything below:  out = below * (1 - a) + B(below, colour) * a
// All colour maths is on sRGB values as stored, 0..1. Scale and turn with
// premultiplied alpha, or cut-out edges get a dark line.

export const VERSION = 1;

// ── What a project may hold ────────────────────────────────────

export const DOC = {
  bytes: 1024 * 1024, tracks: 20, clips: 500, markers: 200, bin: 300, keysPerProp: 200, overlayFrames: 400,
  minSide: 240, maxSide: 3840, maxAspect: 3, name: 120,
};
export const FPS = [24, 25, 30, 50, 60];
export const HEIGHTS = [480, 720, 1080];                    // of the SHORTER side of the frame
export const FORMATS = ['mp4', 'webm', 'gif', 'mp3'];
export const QUALITIES = ['small', 'good', 'best'];
export const FITS = ['contain', 'cover'];
export const EASES = ['linear', 'in', 'out', 'inout'];
export const BLENDS = ['normal', 'screen', 'multiply', 'overlay', 'lighten', 'darken', 'difference'];
export const OVERLAY_KINDS = ['text', 'shape', 'sticker', 'caption'];
export const MASKS = ['none', 'rounded', 'circle', 'ellipse', 'diamond', 'hexagon', 'star', 'heart'];
export const GIF = { height: 480, fps: 15, seconds: 30 };   // what a GIF export is held to

// [lowest, highest, untouched]
export const RANGE = {
  speed: [0.25, 4, 1], volume: [0, 2, 1], fade: [0, 60, 0], freeze: [0, 600, 0],
  x: [-10, 10, 0], y: [-10, 10, 0], scale: [0.01, 10, 1], rotation: [-3600, 3600, 0], opacity: [0, 1, 1],
  crop: [0, 0.95, 0], lookAmount: [0, 1, 1], similarity: [0, 1, 0.3], keyBlend: [0, 1, 0.1],
  bass: [-24, 24, 0], treble: [-24, 24, 0], pan: [-1, 1, 0],
  radius: [0, 1, 0.2], feather: [0, 1, 0], pixelate: [0, 1, 0], transition: [0.1, 3, 0.5], time: [0, 86400, 0],
};
// Everything in clip.color runs -1..1 with 0 = untouched. These have no opposite,
// so a value below 0 counts as 0.
export const COLOR_FIELDS = ['brightness', 'contrast', 'saturation', 'temperature', 'tint', 'hue', 'gamma', 'sharpen', 'blur', 'vignette', 'grain'];
export const ONE_SIDED = ['sharpen', 'blur', 'grain'];
export const KEY_PROPS = ['x', 'y', 'scale', 'rotation', 'opacity', 'volume'];

export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, [lo, hi, rest]) => (isNum(v) ? clamp(v, lo, hi) : rest);

export const ID = /^[A-Za-z0-9_-]{1,64}$/;
export const HEX = /^#[0-9a-fA-F]{6}$/;
export const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// ── Time ───────────────────────────────────────────────────────

/** How long a clip lasts on the timeline, in seconds. */
export function clipLength(c) {
  if (c.freeze > 0) return c.freeze;
  return Math.max(0, (c.out - c.in) / (c.speed || 1));
}

export const frameCount = (seconds, fps) => Math.round(seconds * fps);
/** The frame that is on screen at a time. */
export const frameAt = (seconds, fps) => Math.floor(seconds * fps + 1e-4);

/**
 * The moment in the source shown by a clip, `n` frames after its start. The
 * frame on screen is the newest source frame at or before this time (plus 1 ms,
 * because containers round their times). n may run past the end: that is how the
 * outgoing side of a transition goes on.
 */
export function sourceTime(clip, n, fps, mediaSeconds = Infinity) {
  const last = Math.max(0, mediaSeconds - 0.001);
  if (clip.freeze > 0) return clamp(clip.in, 0, last);
  const t = clip.reverse ? clip.out - ((n + 1) * clip.speed) / fps : clip.in + (n * clip.speed) / fps;
  return clamp(t, 0, last);
}

export function ease(name, p) {
  if (name === 'in') return p * p;
  if (name === 'out') return 1 - (1 - p) * (1 - p);
  if (name === 'inout') return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
  return p;
}

/**
 * The value of x, y, scale, rotation, opacity or volume, t seconds after the
 * clip's start. Keys replace the fixed value. A key's ease shapes the way from
 * that key to the next one. Before the first and after the last key the value holds.
 */
export function valueAt(clip, prop, t) {
  const keys = clip.keys?.[prop];
  if (!keys?.length) return clip[prop];
  if (t <= keys[0].t) return keys[0].v;
  for (let i = 1; i < keys.length; i += 1) {
    const a = keys[i - 1]; const b = keys[i];
    if (t < b.t) return b.t - a.t < 1e-9 ? b.v : mix(a.v, b.v, ease(a.ease, (t - a.t) / (b.t - a.t)));
  }
  return keys[keys.length - 1].v;
}

/** fadeIn and fadeOut, straight lines. They apply to the picture and to the sound. */
export function fadeAt(clip, t, length) {
  let f = 1;
  if (clip.fadeIn > 0) f = Math.min(f, clamp(t / clip.fadeIn));
  if (clip.fadeOut > 0) f = Math.min(f, clamp((length - t) / clip.fadeOut));
  return f;
}

// ── Place ──────────────────────────────────────────────────────

/** Output size for a chosen height (the shorter side), always even. */
export function outputSize(doc, height) {
  const k = height / Math.min(doc.width, doc.height);
  const even = (v) => Math.max(2, Math.round((v * k) / 2) * 2);
  return { width: even(doc.width), height: even(doc.height) };
}

/** The size of a picture on screen at scale 1. Crop is taken off before fitting. */
export function baseSize(clip, mediaW, mediaH, W, H) {
  if (clip.overlay) return { w: clip.overlay.box.w * W, h: clip.overlay.box.h * H };
  const w = Math.max(1, mediaW * (1 - clip.crop.l - clip.crop.r));
  const h = Math.max(1, mediaH * (1 - clip.crop.t - clip.crop.b));
  const k = clip.fit === 'cover' ? Math.max(W / w, H / h) : Math.min(W / w, H / h);
  return { w: w * k, h: h * k };
}

/**
 * Where a clip is, in output pixels, t seconds after its start. x and y are the
 * way from the middle of the frame to the middle of the clip, as fractions of
 * the frame's width and height. rotation is clockwise degrees.
 */
export function placeClip(clip, mediaW, mediaH, W, H, t) {
  const base = baseSize(clip, mediaW, mediaH, W, H);
  const s = valueAt(clip, 'scale', t);
  return {
    w: base.w * s, h: base.h * s,
    cx: W * (0.5 + valueAt(clip, 'x', t)), cy: H * (0.5 + valueAt(clip, 'y', t)),
    rotation: valueAt(clip, 'rotation', t), opacity: valueAt(clip, 'opacity', t),
  };
}

/** The four corners of a layer: top left, top right, bottom left, bottom right. */
export function cornersOf({ w, h, cx, cy, rotation }) {
  const a = (rotation * Math.PI) / 180; const c = Math.cos(a); const s = Math.sin(a);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
}

const holds = (layer, points) => {
  const a = (-layer.rotation * Math.PI) / 180; const c = Math.cos(a); const s = Math.sin(a);
  return points.every(([x, y]) => {
    const dx = x - layer.cx; const dy = y - layer.cy;
    return Math.abs(dx * c - dy * s) <= layer.w / 2 + 0.51 && Math.abs(dx * s + dy * c) <= layer.h / 2 + 0.51;
  });
};
/** True when nothing of the frame shows around the layer (its alpha is not looked at). */
export const fillsFrame = (layer, W, H) => holds(layer, [[0, 0], [W, 0], [0, H], [W, H]]);
