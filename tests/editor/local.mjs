// The media and render code without HTTP: files go in, exports come out, all in
// a folder of its own. Used by the tests that look at pixels and sound.

let count = 0;
export const clip = (mediaId, more = {}) => ({ id: `c${++count}`, type: 'media', mediaId, start: 0, in: 0, out: 1, ...more });
export const drawing = (key, more = {}) => ({ id: `c${++count}`, type: 'overlay', start: 0, in: 0, out: 1, overlay: { kind: 'text', key, box: { w: 0.5, h: 0.25 } }, ...more });
export const project = (tracks, more = {}) => ({ v: 1, width: 1280, height: 720, fps: 30, background: { type: 'color', color: '#101828' }, tracks: tracks.map((t, i) => (Array.isArray(t) ? { id: `t${i}`, kind: 'visual', clips: t } : { id: `t${i}`, ...t })), ...more });
