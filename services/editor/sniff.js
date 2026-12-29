// What a file is, from its first bytes. The name and the type the browser sends
// are ignored. Only what is listed here is ever handed to ffmpeg, and always with
// the demuxer named, so ffmpeg never guesses: a playlist, a concat script or an
// SVG has no entry and is refused.

const at = (b, i, text) => b.length >= i + text.length && b.toString('latin1', i, i + text.length) === text;

// demuxer: for ffmpeg -f. mime: what the source is served as.
export const FORMATS = {
  mp4:  { demuxer: 'mov',      mime: 'video/mp4',        ext: 'mp4',  audioMime: 'audio/mp4' },
  mkv:  { demuxer: 'matroska', mime: 'video/webm',       ext: 'webm', audioMime: 'audio/webm' },
  avi:  { demuxer: 'avi',      mime: 'video/x-msvideo',  ext: 'avi' },
  ts:   { demuxer: 'mpegts',   mime: 'video/mp2t',       ext: 'ts' },
  mpg:  { demuxer: 'mpeg',     mime: 'video/mpeg',       ext: 'mpg' },
  ogg:  { demuxer: 'ogg',      mime: 'application/ogg',  ext: 'ogg',  audioMime: 'audio/ogg' },
  wav:  { demuxer: 'wav',      mime: 'audio/wav',        ext: 'wav' },
  mp3:  { demuxer: 'mp3',      mime: 'audio/mpeg',       ext: 'mp3' },
  aac:  { demuxer: 'aac',      mime: 'audio/aac',        ext: 'aac' },
  flac: { demuxer: 'flac',     mime: 'audio/flac',       ext: 'flac' },
  png:  { demuxer: 'png_pipe',  mime: 'image/png',  ext: 'png',  image: true },
  jpg:  { demuxer: 'jpeg_pipe', mime: 'image/jpeg', ext: 'jpg',  image: true },
  webp: { demuxer: 'webp_pipe', mime: 'image/webp', ext: 'webp', image: true },
  gif:  { demuxer: 'gif',       mime: 'image/gif',  ext: 'gif',  image: true },
};

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The FORMATS key for the first bytes of a file (4 KB is plenty), or null. */
export function sniff(b) {
  if (b.length < 16) return null;
  if (b.subarray(0, 8).equals(PNG)) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (at(b, 0, 'GIF87a') || at(b, 0, 'GIF89a')) return 'gif';
  if (at(b, 0, 'RIFF')) return at(b, 8, 'WEBP') ? 'webp' : at(b, 8, 'WAVE') ? 'wav' : at(b, 8, 'AVI ') ? 'avi' : null;
  if (at(b, 4, 'ftyp')) return /^(avif|avis|heic|heix|heif|mif1|msf1)$/.test(b.toString('latin1', 8, 12)) ? null : 'mp4';
  if (['moov', 'mdat', 'wide', 'free', 'skip'].some((t) => at(b, 4, t))) return 'mp4';
  if (b.readUInt32BE(0) === 0x1a45dfa3) return 'mkv';
  if (at(b, 0, 'OggS')) return 'ogg';
  if (at(b, 0, 'fLaC')) return 'flac';
  if (b.readUInt32BE(0) === 0x000001ba) return 'mpg';
  if (at(b, 0, 'ID3')) return 'mp3';
  if (b.length > 580 && [0, 4].some((o) => [0, 1, 2].every((k) => b[o + k * (188 + o)] === 0x47))) return 'ts';
  if (b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return 'aac';
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x18) !== 0x08 && (b[1] & 0x06) !== 0 && (b[2] & 0xf0) !== 0xf0 && (b[2] & 0x0c) !== 0x0c) return 'mp3';
  return null;
}

/**
 * Size of a picture from its header, without decoding anything.
 * { width, height, orientation 1..8, animated, alpha } or null when the header makes no sense.
 */
export function pictureInfo(format, b) {
  try {
    if (format === 'png') {
      if (!at(b, 12, 'IHDR')) return null;
      const type = b[25];
      const head = b.toString('latin1', 33, Math.min(b.length, 65536));
      return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), orientation: 1, animated: /acTL/.test(head.split('IDAT')[0]), alpha: type === 4 || type === 6 || /tRNS/.test(head.split('IDAT')[0]) };
    }
    if (format === 'gif') return { width: b.readUInt16LE(6), height: b.readUInt16LE(8), orientation: 1, animated: true, alpha: false };
    if (format === 'webp') {
      const kind = b.toString('latin1', 12, 16);
      if (kind === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3), orientation: 1, animated: !!(b[20] & 2), alpha: !!(b[20] & 16) };
      if (kind === 'VP8L') { const n = b.readUInt32LE(21); return { width: 1 + (n & 0x3fff), height: 1 + ((n >> 14) & 0x3fff), orientation: 1, animated: false, alpha: !!((n >> 28) & 1) }; }
      if (kind === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff, orientation: 1, animated: false, alpha: false };
      return null;
    }
    // JPEG: walk the segments up to the frame header, picking up the EXIF turn on the way.
    let orientation = 1;
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i += 1; continue; }
      const marker = b[i + 1];
      if (marker === 0xff) { i += 1; continue; }
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) { i += 2; continue; }
      const size = b.readUInt16BE(i + 2);
      if (marker === 0xe1 && at(b, i + 4, 'Exif\0\0')) orientation = exifTurn(b.subarray(i + 10, i + 2 + size)) || orientation;
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5), orientation, animated: false, alpha: false };
      if (size < 2 || marker === 0xda) return null;
      i += 2 + size;
    }
  } catch { /* cut short */ }
  return null;
}

function exifTurn(t) {
  try {
    const little = at(t, 0, 'II');
    const u16 = (o) => (little ? t.readUInt16LE(o) : t.readUInt16BE(o)); const u32 = (o) => (little ? t.readUInt32LE(o) : t.readUInt32BE(o));
    const dir = u32(4);
    for (let k = 0, n = Math.min(u16(dir), 200); k < n; k += 1) if (u16(dir + 2 + k * 12) === 0x0112) { const v = u16(dir + 10 + k * 12); return v >= 1 && v <= 8 ? v : 1; }
  } catch { /* no usable EXIF */ }
  return 1;
}

/** Checks a PNG drawn by the page from front to back. Gives its size, or null. */
export function checkPng(b, maxSide) {
  if (b.length < 57 || !b.subarray(0, 8).equals(PNG) || b.readUInt32BE(8) !== 13 || !at(b, 12, 'IHDR')) return null;
  const width = b.readUInt32BE(16); const height = b.readUInt32BE(20);
  if (!width || !height || width > maxSide || height > maxSide || b[24] !== 8 || ![2, 3, 6].includes(b[25]) || b[26] || b[27] || b[28] > 1) return null;
  let data = false;
  for (let i = 33; i + 12 <= b.length;) {
    const size = b.readUInt32BE(i); const type = b.toString('latin1', i + 4, i + 8);
    if (!/^[A-Za-z]{4}$/.test(type) || type === 'acTL' || i + 12 + size > b.length) return null;
    if (type === 'IDAT') data = true;
    if (type === 'IEND') return data && i + 12 === b.length ? { width, height } : null;
    i += 12 + size;
  }
  return null;
}
