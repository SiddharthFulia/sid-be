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

// ── Transitions ────────────────────────────────────────────────
// A transition runs over the first `duration` seconds of the new clip. Clips stay
// where they are on the timeline: the outgoing clip goes on with source material
// past its out point and holds its last frame when there is none. If no clip on
// the same track ends exactly where this one starts, only the incoming side plays.
// Transitions never change the sound.

const FULL = { dx: 0, dy: 0, scale: 1, opacity: 1, gate: null };
const slide = (dx, dy) => (p) => { const e = 1 - ease('inout', p); return { in: { dx: dx * e, dy: dy * e } }; };
const push = (dx, dy) => (p) => { const e = ease('inout', p); return { in: { dx: dx * (1 - e), dy: dy * (1 - e) }, out: { dx: -dx * e, dy: -dy * e } }; };
const gate = (field) => (p) => ({ in: { gate: { field, p } } });
const dip = (color) => (p) => ({ in: { opacity: p >= 0.5 ? 1 : 0 }, out: { opacity: p < 0.5 ? 1 : 0 }, cover: { color, opacity: p < 0.5 ? p * 2 : 2 - p * 2 } });

export const TRANSITIONS = {
  fade:       { label: 'Crossfade',      at: (p) => ({ in: { opacity: p } }) },
  fadeBlack:  { label: 'Dip to black',   at: dip('#000000') },
  fadeWhite:  { label: 'Dip to white',   at: dip('#ffffff') },
  dissolve:   { label: 'Dissolve',       at: gate('dissolve') },
  slideLeft:  { label: 'Slide left',     at: slide(1, 0) },
  slideRight: { label: 'Slide right',    at: slide(-1, 0) },
  slideUp:    { label: 'Slide up',       at: slide(0, 1) },
  slideDown:  { label: 'Slide down',     at: slide(0, -1) },
  pushLeft:   { label: 'Push left',      at: push(1, 0) },
  pushRight:  { label: 'Push right',     at: push(-1, 0) },
  pushUp:     { label: 'Push up',        at: push(0, 1) },
  pushDown:   { label: 'Push down',      at: push(0, -1) },
  wipeLeft:   { label: 'Wipe left',      at: gate('left') },
  wipeRight:  { label: 'Wipe right',     at: gate('right') },
  wipeUp:     { label: 'Wipe up',        at: gate('up') },
  wipeDown:   { label: 'Wipe down',      at: gate('down') },
  diagonal:   { label: 'Diagonal',       at: gate('diagonal') },
  clock:      { label: 'Clock',          at: gate('clock') },
  circleOpen: { label: 'Circle open',    at: gate('circleOpen') },
  circleClose:{ label: 'Circle close',   at: gate('circleClose') },
  splitH:     { label: 'Doors sideways', at: gate('splitH') },
  splitV:     { label: 'Doors up and down', at: gate('splitV') },
  blinds:     { label: 'Blinds',         at: gate('blinds') },
  zoomIn:     { label: 'Zoom in',        at: (p) => ({ in: { opacity: p }, out: { scale: 1 + 0.5 * ease('in', p) } }) },
  zoomOut:    { label: 'Zoom out',       at: (p) => ({ in: { opacity: p, scale: 1.5 - 0.5 * ease('out', p) } }) },
};
const FADES = new Set(['fade', 'zoomIn', 'zoomOut']);

// A gate reveals the incoming picture: each point of the frame has a number
// 0..1 (the field) and shows once progress has passed it, with a soft edge.
export const GATE_SOFT = 0.04;
export const DISSOLVE_ROWS = 90;

const cellNoise = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295; };

/** The field of a gate at u, v (0..1 from the frame's top left); aspect = W / H. */
export function gateField(field, u, v, aspect) {
  switch (field) {
    case 'left': return 1 - u;
    case 'right': return u;
    case 'up': return 1 - v;
    case 'down': return v;
    case 'diagonal': return (u + v) / 2;
    case 'splitH': return Math.abs(u - 0.5) * 2;
    case 'splitV': return Math.abs(v - 0.5) * 2;
    case 'blinds': { const b = v * 8; return b - Math.floor(b); }
    case 'clock': { const a = Math.atan2((u - 0.5) * aspect, 0.5 - v) / (2 * Math.PI); return a < 0 ? a + 1 : a; }
    case 'dissolve': return cellNoise(Math.floor(u * aspect * DISSOLVE_ROWS), Math.floor(v * DISSOLVE_ROWS));
    default: {
      const d = Math.hypot((u - 0.5) * aspect, v - 0.5) / Math.hypot(0.5 * aspect, 0.5);
      return field === 'circleClose' ? 1 - d : d;
    }
  }
}
/** How much of the incoming picture shows where the field has this value. */
export const gateAlpha = (value, p) => clamp((p * (1 + GATE_SOFT) - value) / GATE_SOFT);

/** A gate field as a w x h Float32Array, sampled at pixel centres. */
export function rasterGate(field, w, h, aspect = w / h) {
  const out = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y += 1) for (let x = 0; x < w; x += 1, i += 1) out[i] = gateField(field, (x + 0.5) / w, (y + 0.5) / h, aspect);
  return out;
}
