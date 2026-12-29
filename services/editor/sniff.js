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
