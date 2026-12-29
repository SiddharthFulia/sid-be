// Clips the owner took off the public pages. They stay in Cloudinary and stay
// listed while the vault is open, so they can still be watched or deleted there.
const HIDDEN = new Set([
  'vid_1781073341367_e3c2b8da', // dancing cat test clip
]);

export const isHidden = (videoId) => HIDDEN.has(videoId);

export const publicOnly = (videos) => videos.filter((v) => !isHidden(v.videoId));
